// THROW-AWAY PROTOTYPE: 2D Ori Algebra Canvas 2D engine (60 FPS fixed-timestep)

import { oriAudio } from './audio';
import { SKILLS, WEAPONS } from './catalog';
import { buildLevel, LevelData } from './levels';
import {
  Enemy,
  FloatingText,
  HealWisp,
  Interactable,
  Particle,
  Platform,
  PlayerProgress,
  Projectile,
  Rect,
  SkillId,
  ZoneId,
} from './types';

export interface GameCallbacks {
  onStateChange: () => void;
  onOpenInteractable: (kind: Interactable['kind']) => void;
  onVictory: () => void;
}

interface SlashEffect {
  x: number;
  y: number;
  facing: 1 | -1;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'slash' | 'burst' | 'smash';
}

interface Afterimage {
  x: number;
  y: number;
  w: number;
  h: number;
  life: number;
}

const GRAVITY = 1580;
const MOVE_SPEED = 320;
const JUMP_VEL = -575;
const DOUBLE_JUMP_VEL = -525;
const WALL_SLIDE_SPEED = 115;
const DASH_SPEED = 740;
const DASH_DURATION = 0.16;

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class OriGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  public progress: PlayerProgress;
  private callbacks: GameCallbacks;

  public zone: ZoneId = 'hub';
  public level: LevelData;
  public paused = false;

  // Player physics & combat state
  public player = {
    x: 200,
    y: 480,
    w: 28,
    h: 38,
    vx: 0,
    vy: 0,
    facing: 1 as 1 | -1,
    grounded: false,
    onWall: 0 as -1 | 0 | 1,
    jumpsLeft: 2,
    coyoteTimer: 0,
    dashTimer: 0,
    dashCooldownTimer: 0,
    invulnTimer: 0,
    attackCooldown: 0,
    comboStep: 0,
    skillCooldowns: [0, 0] as [number, number],
    standingPlatform: null as Platform | null,
    squashX: 1,
    squashY: 1,
    lean: 0,
    slashAnimTimer: 0,
    skillAnimTimer: 0,
    skillAnimColor: '#34d399',
  };

  private keys = new Set<string>();
  private jumpQueued = false;
  private dashQueued = false;
  private attackQueued = false;
  private skillQueued: [boolean, boolean] = [false, false];

  private projectiles: Projectile[] = [];
  private healWisps: HealWisp[] = [];
  private particles: Particle[] = [];
  private slashes: SlashEffect[] = [];
  private afterimages: Afterimage[] = [];
  private floatingTexts: FloatingText[] = [];

  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitStopTimer = 0;
  private time = 0;

  private rafId = 0;
  private lastTimestamp = 0;
  private accumulator = 0;
  private ambientMotes: { x: number; y: number; r: number; s: number; p: number }[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    progress: PlayerProgress,
    callbacks: GameCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not get 2D context');
    this.ctx = context;
    this.progress = progress;
    this.callbacks = callbacks;

    this.level = buildLevel('hub', progress.stage1Cleared);
    this.resetPlayerToSpawn();

    for (let i = 0; i < 45; i++) {
      this.ambientMotes.push({
        x: Math.random() * 2000,
        y: Math.random() * 720,
        r: 1.2 + Math.random() * 2.4,
        s: 10 + Math.random() * 22,
        p: Math.random() * Math.PI * 2,
      });
    }

    this.bindInput();
  }

  private bindInput(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
  }

  private onMouseDown = (e: MouseEvent): void => {
    oriAudio.unlock();
    if (this.paused || e.button !== 0) return;
    this.attackQueued = true;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    oriAudio.unlock();
    const code = e.code;

    if (this.paused) return;

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (!this.keys.has(code)) {
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        this.jumpQueued = true;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
        this.dashQueued = true;
      }
      if (code === 'KeyJ' || code === 'KeyZ') {
        this.attackQueued = true;
      }
      if (code === 'KeyQ') {
        this.skillQueued[0] = true;
      }
      if (code === 'KeyR') {
        this.skillQueued[1] = true;
      }
      if (code === 'KeyE' || code === 'KeyF') {
        const nearby = this.getNearbyInteractable();
        if (nearby) {
          this.handleInteract(nearby);
        }
      }
    }

    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public clearInputs(): void {
    this.keys.clear();
    this.jumpQueued = false;
    this.dashQueued = false;
    this.attackQueued = false;
    this.skillQueued = [false, false];
  }

  public start(): void {
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;

      if (!this.paused) {
        const fixedDt = 1 / 60;
        this.accumulator += dt;
        while (this.accumulator >= fixedDt) {
          this.step(fixedDt);
          this.accumulator -= fixedDt;
        }
      }

      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public enterZone(zone: ZoneId): void {
    this.zone = zone;
    this.level = buildLevel(zone, this.progress.stage1Cleared);
    this.projectiles = [];
    this.healWisps = [];
    this.particles = [];
    this.slashes = [];
    this.afterimages = [];
    this.floatingTexts = [];
    if (zone === 'hub') {
      this.progress.hp = this.progress.maxHp;
    }
    this.resetPlayerToSpawn();
    this.callbacks.onStateChange();
  }

  private resetPlayerToSpawn(): void {
    this.player.x = this.level.spawnX;
    this.player.y = this.level.spawnY;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.grounded = false;
    this.player.onWall = 0;
    this.player.jumpsLeft = 2;
    this.player.dashTimer = 0;
    this.player.invulnTimer = 0.4;
    this.player.standingPlatform = null;
  }

  public getNearbyInteractable(): Interactable | null {
    const pRect: Rect = {
      x: this.player.x - 16,
      y: this.player.y - 12,
      w: this.player.w + 32,
      h: this.player.h + 24,
    };
    for (const item of this.level.interactables) {
      if (rectsOverlap(pRect, item)) {
        return item;
      }
    }
    return null;
  }

  private handleInteract(item: Interactable): void {
    if (item.kind === 'portal_stage1') {
      oriAudio.playSkill();
      this.enterZone('stage1');
      return;
    }
    if (item.kind === 'portal_stage2') {
      if (!this.progress.stage1Cleared) {
        oriAudio.playWrongAnswer();
        this.addFloatingText(item.x + 36, item.y - 12, 'Clear Stage 1 first!', '#f87171');
        return;
      }
      oriAudio.playSkill();
      this.enterZone('stage2');
      return;
    }
    if (item.kind === 'portal_hub') {
      oriAudio.playSkill();
      this.enterZone('hub');
      return;
    }
    if (item.kind === 'goal_gate') {
      this.progress.stage1Cleared = true;
      oriAudio.playVictory();
      this.addFloatingText(this.player.x + 14, this.player.y - 20, 'Stage 1 Cleared!', '#34d399');
      this.enterZone('hub');
      return;
    }
    this.clearInputs();
    this.callbacks.onOpenInteractable(item.kind);
  }

  public triggerSkillSlot(slot: 0 | 1): void {
    if (this.paused) return;
    this.skillQueued[slot] = true;
  }

  private step(dt: number): void {
    this.time += dt;

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      return;
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
    }

    this.updateMovingPlatforms(dt);
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateHealWisps(dt);
    this.updateEffects(dt);
    this.updateCamera();
  }

  private updateMovingPlatforms(dt: number): void {
    for (const p of this.level.platforms) {
      if (!p.moving) continue;
      const prevX = p.x;
      const prevY = p.y;
      const offset = Math.sin(this.time * p.moving.speed + p.moving.phase) * p.moving.range;
      if (p.moving.axis === 'x') {
        p.x = p.moving.originX + offset;
      } else {
        p.y = p.moving.originY + offset;
      }
      p.moving.dx = p.x - prevX;
      p.moving.dy = p.y - prevY;
      void dt;
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;

    // Carry player with moving platform
    if (p.grounded && p.standingPlatform?.moving) {
      p.x += p.standingPlatform.moving.dx;
      p.y += p.standingPlatform.moving.dy;
    }

    // Timers
    if (p.coyoteTimer > 0) p.coyoteTimer -= dt;
    if (p.dashCooldownTimer > 0) p.dashCooldownTimer -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.attackCooldown > 0) p.attackCooldown -= dt;
    if (p.slashAnimTimer > 0) p.slashAnimTimer = Math.max(0, p.slashAnimTimer - dt);
    if (p.skillAnimTimer > 0) p.skillAnimTimer = Math.max(0, p.skillAnimTimer - dt);
    for (let i = 0; i < 2; i++) {
      if (p.skillCooldowns[i] > 0) p.skillCooldowns[i] = Math.max(0, p.skillCooldowns[i] - dt);
    }

    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const moveDir = (right ? 1 : 0) - (left ? 1 : 0);

    if (moveDir !== 0 && p.dashTimer <= 0) {
      p.facing = moveDir as 1 | -1;
    }

    // Dash
    if (this.dashQueued) {
      this.dashQueued = false;
      if (p.dashCooldownTimer <= 0 && p.dashTimer <= 0) {
        p.dashTimer = DASH_DURATION;
        p.dashCooldownTimer = this.progress.dashCooldown;
        p.invulnTimer = Math.max(p.invulnTimer, DASH_DURATION + 0.08);
        p.vx = p.facing * DASH_SPEED;
        p.vy = 0;
        p.squashX = 1.38;
        p.squashY = 0.72;
        this.triggerShake(0.12, 4);
        oriAudio.playDash();
        this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#bae6fd', 12);

        if (this.progress.equippedSkills.includes('dash_shockwave')) {
          this.castSkill('dash_shockwave');
        }
      }
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.facing * DASH_SPEED;
      p.vy = 0;
      this.afterimages.push({ x: p.x, y: p.y, w: p.w, h: p.h, life: 0.22 });
    } else {
      // Horizontal movement
      const targetVx = moveDir * MOVE_SPEED;
      const accel = p.grounded ? 2600 : 1800;
      if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
      else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);
      if (Math.abs(p.vx) > 90) {
        this.afterimages.push({ x: p.x, y: p.y, w: p.w, h: p.h, life: 0.22 });
      }

      // Gravity & wall-slide
      p.vy += GRAVITY * dt;
      if (p.onWall !== 0 && !p.grounded && p.vy > WALL_SLIDE_SPEED && moveDir === p.onWall) {
        p.vy = WALL_SLIDE_SPEED;
        if (Math.random() < 0.35) {
          this.particles.push({
            x: p.onWall === 1 ? p.x + p.w : p.x,
            y: p.y + p.h * 0.5,
            vx: -p.onWall * 30,
            vy: -20,
            size: 2.5,
            color: '#bae6fd',
            life: 0.25,
            maxLife: 0.25,
          });
        }
      }
      if (p.vy > 980) p.vy = 980;
    }

    // Jump / Double Jump / Wall Jump
    if (this.jumpQueued) {
      this.jumpQueued = false;
      if (p.grounded || p.coyoteTimer > 0) {
        p.vy = JUMP_VEL;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.jumpsLeft = 1;
        p.squashX = 0.76;
        p.squashY = 1.32;
        oriAudio.playJump(false);
        this.spawnBurst(p.x + p.w / 2, p.y + p.h, '#e0f2fe', 7);
      } else if (p.onWall !== 0) {
        p.vy = JUMP_VEL * 0.94;
        p.vx = -p.onWall * 380;
        p.facing = (-p.onWall) as 1 | -1;
        p.jumpsLeft = 1;
        p.squashX = 0.78;
        p.squashY = 1.28;
        oriAudio.playJump(false);
        this.spawnBurst(p.onWall === 1 ? p.x + p.w : p.x, p.y + p.h / 2, '#bae6fd', 8);
      } else if (p.jumpsLeft > 0) {
        p.vy = DOUBLE_JUMP_VEL;
        p.jumpsLeft -= 1;
        p.squashX = 0.76;
        p.squashY = 1.32;
        oriAudio.playJump(true);
        this.spawnBurst(p.x + p.w / 2, p.y + p.h, '#7dd3fc', 10);
      }
    }

    // Move & collide X
    p.x += p.vx * dt;
    p.onWall = 0;
    for (const plat of this.level.platforms) {
      if (rectsOverlap(p, plat)) {
        if (p.vx > 0) {
          p.x = plat.x - p.w;
          p.vx = 0;
          p.onWall = 1;
        } else if (p.vx < 0) {
          p.x = plat.x + plat.w;
          p.vx = 0;
          p.onWall = -1;
        }
      }
    }

    // Also detect wall touch when pressing into wall
    if (p.onWall === 0 && !p.grounded) {
      const probeRight: Rect = { x: p.x + p.w, y: p.y + 4, w: 3, h: p.h - 8 };
      const probeLeft: Rect = { x: p.x - 3, y: p.y + 4, w: 3, h: p.h - 8 };
      for (const plat of this.level.platforms) {
        if (rectsOverlap(probeRight, plat)) p.onWall = 1;
        else if (rectsOverlap(probeLeft, plat)) p.onWall = -1;
      }
    }

    // Move & collide Y
    const wasGrounded = p.grounded;
    p.y += p.vy * dt;
    p.grounded = false;
    p.standingPlatform = null;

    for (const plat of this.level.platforms) {
      if (rectsOverlap(p, plat)) {
        if (p.vy > 0) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.jumpsLeft = 2;
          p.coyoteTimer = 0.1;
          p.standingPlatform = plat;
        } else if (p.vy < 0) {
          p.y = plat.y + plat.h;
          p.vy = 0;
        }
      }
    }

    if (wasGrounded && !p.grounded && p.vy >= 0) {
      p.coyoteTimer = 0.1;
    }
    if (!wasGrounded && p.grounded) {
      p.squashX = 1.34;
      p.squashY = 0.72;
      this.spawnBurst(p.x + p.w / 2, p.y + p.h, '#cbd5e1', 6);
    }
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 9);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 9);
    p.lean = p.vx * 0.00055;

    // Fall out of bounds safety
    if (p.y > this.level.height + 80) {
      this.damagePlayer(20, 0, -450);
      this.resetPlayerToSpawn();
    }

    // Hazards
    for (const haz of this.level.hazards) {
      if (rectsOverlap(p, haz)) {
        this.damagePlayer(haz.damage, -p.facing * 260, -420);
      }
    }

    // Primary Attack
    if (this.attackQueued) {
      this.attackQueued = false;
      this.performWeaponAttack();
    }

    // Active Skills
    for (let slot = 0; slot < 2; slot++) {
      if (this.skillQueued[slot]) {
        this.skillQueued[slot] = false;
        const skillId = this.progress.equippedSkills[slot];
        if (skillId && p.skillCooldowns[slot] <= 0) {
          const def = SKILLS[skillId];
          p.skillCooldowns[slot] = def.cooldown;
          this.castSkill(skillId);
        }
      }
    }
  }

  private performWeaponAttack(): void {
    const p = this.player;
    if (p.attackCooldown > 0) return;

    const weapon = WEAPONS[this.progress.equippedWeapon];
    p.attackCooldown = weapon.cooldown;
    const damage = weapon.baseDamage + this.progress.attackBonus;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;

    if (weapon.id === 'spirit_edge') {
      oriAudio.playSlash();
      p.comboStep = (p.comboStep + 1) % 3;
      p.slashAnimTimer = 0.2;
      p.squashX = 1.22;
      p.squashY = 0.84;
      p.vx += p.facing * 110;
      const reach = 74;
      const hitBox: Rect = {
        x: p.facing === 1 ? cx - 6 : cx - reach,
        y: p.y - 10,
        w: reach + 6,
        h: p.h + 20,
      };
      this.slashes.push({
        x: cx + p.facing * 26,
        y: cy,
        facing: p.facing,
        radius: 52,
        color: weapon.color,
        life: 0.16,
        maxLife: 0.16,
        kind: 'slash',
      });
      this.damageEnemiesInRect(hitBox, damage, p.facing * 180);
    } else if (weapon.id === 'spirit_arc') {
      oriAudio.playBow();
      this.projectiles.push({
        x: cx + p.facing * 16,
        y: cy - 2,
        vx: p.facing * 680,
        vy: 0,
        radius: 6,
        damage,
        fromPlayer: true,
        color: weapon.color,
        life: 1.2,
        maxLife: 1.2,
        pierce: false,
      });
    } else if (weapon.id === 'spirit_smash') {
      oriAudio.playSmash();
      if (!p.grounded) p.vy = Math.max(p.vy, 520);
      const radius = 92;
      const hitBox: Rect = {
        x: cx - radius,
        y: cy - radius * 0.7,
        w: radius * 2,
        h: radius * 1.4,
      };
      this.slashes.push({
        x: cx,
        y: p.y + p.h - 4,
        facing: p.facing,
        radius,
        color: weapon.color,
        life: 0.24,
        maxLife: 0.24,
        kind: 'smash',
      });
      this.triggerShake(0.14, 5);
      this.damageEnemiesInRect(hitBox, damage, p.facing * 240);
    }
  }

  private castSkill(skillId: SkillId): void {
    const p = this.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const lvl = this.progress.skillLevels[skillId] || 1;
    oriAudio.playSkill();
    p.skillAnimTimer = 0.36;
    p.skillAnimColor = SKILLS[skillId].color;
    p.squashX = 0.8;
    p.squashY = 1.28;

    if (skillId === 'light_burst') {
      const radius = 125 + lvl * 12;
      const damage = 28 + lvl * 10 + this.progress.attackBonus;
      this.slashes.push({
        x: cx,
        y: cy,
        facing: p.facing,
        radius,
        color: SKILLS.light_burst.color,
        life: 0.28,
        maxLife: 0.28,
        kind: 'burst',
      });
      this.spawnBurst(cx, cy, SKILLS.light_burst.color, 18);
      this.damageEnemiesInRect(
        { x: cx - radius, y: cy - radius, w: radius * 2, h: radius * 2 },
        damage,
        0
      );
      this.triggerShake(0.15, 6);
    } else if (skillId === 'regenerate') {
      const heal = 24 + lvl * 10;
      this.progress.hp = Math.min(this.progress.maxHp, this.progress.hp + heal);
      this.spawnBurst(cx, cy, SKILLS.regenerate.color, 16);
      this.addFloatingText(cx, p.y - 10, `+${heal} HP`, '#86efac');
      this.callbacks.onStateChange();
    } else if (skillId === 'spirit_star') {
      const damage = 20 + lvl * 8 + this.progress.attackBonus;
      this.projectiles.push({
        x: cx + p.facing * 18,
        y: cy,
        vx: p.facing * 520,
        vy: 0,
        radius: 13,
        damage,
        fromPlayer: true,
        color: SKILLS.spirit_star.color,
        life: 1.5,
        maxLife: 1.5,
        pierce: true,
        boomerang: true,
        hitIds: new Set(),
      });
    } else if (skillId === 'dash_shockwave') {
      const radius = 85 + lvl * 10;
      const damage = 18 + lvl * 7 + this.progress.attackBonus;
      this.slashes.push({
        x: cx,
        y: cy,
        facing: p.facing,
        radius,
        color: SKILLS.dash_shockwave.color,
        life: 0.22,
        maxLife: 0.22,
        kind: 'burst',
      });
      this.damageEnemiesInRect(
        { x: cx - radius, y: cy - radius, w: radius * 2, h: radius * 2 },
        damage,
        p.facing * 150
      );
    }
  }

  private damageEnemiesInRect(rect: Rect, damage: number, knockX: number): void {
    let hitAny = false;
    for (const enemy of this.level.enemies) {
      if (enemy.hp <= 0) continue;
      if (rectsOverlap(rect, enemy)) {
        this.damageEnemy(enemy, damage, knockX);
        hitAny = true;
      }
    }
    if (hitAny) {
      this.hitStopTimer = 0.035;
      this.triggerShake(0.08, 3);
    }
  }

  private damageEnemy(enemy: Enemy, damage: number, knockX: number): void {
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.hurtFlash = 0.14;
    if (enemy.kind !== 'boss') {
      enemy.x += Math.sign(knockX) * 10;
    }
    oriAudio.playHit();
    this.spawnBurst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, '#fde68a', 8);
    this.addFloatingText(enemy.x + enemy.w / 2, enemy.y - 8, `-${damage}`, '#fef08a');

    if (enemy.hp <= 0) {
      this.spawnBurst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, '#c084fc', 22);
      if (enemy.kind === 'boss') {
        this.progress.stage2Cleared = true;
        oriAudio.playVictory();
        this.callbacks.onStateChange();
        this.callbacks.onVictory();
      } else {
        this.healWisps.push({
          x: enemy.x + enemy.w / 2,
          y: enemy.y + enemy.h / 2,
          vy: -140,
          heal: 14,
          life: 8,
        });
      }
    }
  }

  private damagePlayer(amount: number, knockVx: number, knockVy: number): void {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    this.progress.hp = Math.max(0, this.progress.hp - amount);
    p.invulnTimer = 0.9;
    p.vx = knockVx;
    p.vy = knockVy;
    oriAudio.playPlayerHurt();
    this.triggerShake(0.2, 7);
    this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#f87171', 12);
    this.addFloatingText(p.x + p.w / 2, p.y - 10, `-${amount}`, '#f87171');
    this.callbacks.onStateChange();

    if (this.progress.hp <= 0) {
      this.addFloatingText(p.x, p.y - 24, 'Defeated! Returning to Hub...', '#fca5a5');
      this.enterZone('hub');
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;

    for (const e of this.level.enemies) {
      if (e.hp <= 0) continue;
      if (e.hurtFlash > 0) e.hurtFlash -= dt;

      if (e.kind === 'crawler') {
        e.x += e.vx * dt;
        if (e.x <= e.patrolMinX) {
          e.x = e.patrolMinX;
          e.vx = Math.abs(e.vx);
          e.facing = 1;
        } else if (e.x >= e.patrolMaxX) {
          e.x = e.patrolMaxX;
          e.vx = -Math.abs(e.vx);
          e.facing = -1;
        }
      } else if (e.kind === 'wisp') {
        e.x += e.vx * dt;
        e.y += Math.sin(this.time * 3 + e.x * 0.02) * 28 * dt;
        if (e.x <= e.patrolMinX) {
          e.x = e.patrolMinX;
          e.vx = Math.abs(e.vx);
        } else if (e.x >= e.patrolMaxX) {
          e.x = e.patrolMaxX;
          e.vx = -Math.abs(e.vx);
        }

        e.shootTimer -= dt;
        const dist = Math.hypot(pcx - (e.x + e.w / 2), pcy - (e.y + e.h / 2));
        if (e.shootTimer <= 0 && dist < 520) {
          e.shootTimer = 2.2;
          const dx = pcx - (e.x + e.w / 2);
          const dy = pcy - (e.y + e.h / 2);
          const len = Math.max(1, Math.hypot(dx, dy));
          this.projectiles.push({
            x: e.x + e.w / 2,
            y: e.y + e.h / 2,
            vx: (dx / len) * 230,
            vy: (dy / len) * 230,
            radius: 7,
            damage: 14,
            fromPlayer: false,
            color: '#fb7185',
            life: 2.8,
            maxLife: 2.8,
          });
        }
      } else if (e.kind === 'boss') {
        this.updateBoss(e, dt, pcx);
      }

      // Contact damage
      if (rectsOverlap(p, e)) {
        const dir = pcx < e.x + e.w / 2 ? -1 : 1;
        this.damagePlayer(e.kind === 'boss' ? 22 : 16, dir * 280, -340);
      }
    }
  }

  private updateBoss(boss: Enemy, dt: number, playerCenterX: number): void {
    // Phase transition at <= 50% HP
    if (boss.bossPhase === 1 && boss.hp <= boss.maxHp * 0.5) {
      boss.bossPhase = 2;
      oriAudio.playBossPhase();
      this.triggerShake(0.35, 9);
      this.addFloatingText(boss.x + boss.w / 2, boss.y - 20, 'PHASE 2: CORRUPTION SURGE!', '#e879f9');
      this.spawnBurst(boss.x + boss.w / 2, boss.y + boss.h / 2, '#e879f9', 26);
    }

    const isP2 = boss.bossPhase === 2;
    const speedMult = isP2 ? 1.35 : 1;

    // Phase 2 falling corruption orbs
    if (isP2) {
      boss.orbTimer = (boss.orbTimer ?? 1.5) - dt;
      if (boss.orbTimer <= 0) {
        boss.orbTimer = 1.45;
        const dropX = Math.max(80, Math.min(1200, playerCenterX + (Math.random() - 0.5) * 260));
        this.projectiles.push({
          x: dropX,
          y: 40,
          vx: 0,
          vy: 290,
          radius: 10,
          damage: 16,
          fromPlayer: false,
          color: '#e879f9',
          life: 3.0,
          maxLife: 3.0,
        });
      }
    }

    boss.bossTimer = (boss.bossTimer ?? 1) - dt;
    const bossCenterX = boss.x + boss.w / 2;

    if (boss.bossState === 'idle') {
      boss.facing = playerCenterX < bossCenterX ? -1 : 1;
      if (boss.bossTimer <= 0) {
        const nextAttack = Math.random() < 0.55 ? 'telegraph_charge' : 'telegraph_slam';
        boss.bossState = nextAttack;
        boss.bossTimer = isP2 ? 0.48 : 0.7;
      }
    } else if (boss.bossState === 'telegraph_charge') {
      if (boss.bossTimer <= 0) {
        boss.bossState = 'charging';
        boss.bossTimer = 0.65;
        boss.vx = boss.facing * 520 * speedMult;
      }
    } else if (boss.bossState === 'charging') {
      boss.x += boss.vx * dt;
      if (boss.x < boss.patrolMinX) {
        boss.x = boss.patrolMinX;
        boss.bossTimer = 0;
      } else if (boss.x > boss.patrolMaxX) {
        boss.x = boss.patrolMaxX;
        boss.bossTimer = 0;
      }
      if (boss.bossTimer <= 0) {
        boss.vx = 0;
        boss.bossState = 'recover';
        boss.bossTimer = isP2 ? 0.55 : 0.85;
      }
    } else if (boss.bossState === 'telegraph_slam') {
      if (boss.bossTimer <= 0) {
        boss.bossState = 'slamming';
        boss.bossTimer = 0.35;
        oriAudio.playSmash();
        this.triggerShake(0.22, 7);
        this.spawnBurst(bossCenterX, boss.y + boss.h, '#c084fc', 20);
        // Send two ground shockwave projectiles left & right
        for (const dir of [-1, 1] as const) {
          this.projectiles.push({
            x: bossCenterX + dir * 30,
            y: boss.y + boss.h - 14,
            vx: dir * 340 * speedMult,
            vy: 0,
            radius: 11,
            damage: 18,
            fromPlayer: false,
            color: '#c084fc',
            life: 1.8,
            maxLife: 1.8,
          });
        }
      }
    } else if (boss.bossState === 'slamming') {
      if (boss.bossTimer <= 0) {
        boss.bossState = 'recover';
        boss.bossTimer = isP2 ? 0.6 : 0.9;
      }
    } else if (boss.bossState === 'recover') {
      if (boss.bossTimer <= 0) {
        boss.bossState = 'idle';
        boss.bossTimer = isP2 ? 0.45 : 0.85;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;

      if (proj.boomerang) {
        // Pull back toward player in second half of life
        if (proj.life < proj.maxLife * 0.62) {
          const dx = pcx - proj.x;
          const dy = pcy - proj.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          proj.vx += (dx / len) * 1650 * dt;
          proj.vy += (dy / len) * 1650 * dt;
          if (len < 24 && proj.life < proj.maxLife * 0.45) {
            this.projectiles.splice(i, 1);
            continue;
          }
        }
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const projRect: Rect = {
        x: proj.x - proj.radius,
        y: proj.y - proj.radius,
        w: proj.radius * 2,
        h: proj.radius * 2,
      };

      if (!proj.boomerang) {
        let hitWall = false;
        for (const plat of this.level.platforms) {
          if (rectsOverlap(projRect, plat)) {
            hitWall = true;
            break;
          }
        }
        if (hitWall) {
          this.spawnBurst(proj.x, proj.y, proj.color, 5);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (proj.fromPlayer) {
        let consumed = false;
        for (const enemy of this.level.enemies) {
          if (enemy.hp <= 0) continue;
          if (proj.hitIds?.has(enemy.id)) continue;
          if (rectsOverlap(projRect, enemy)) {
            this.damageEnemy(enemy, proj.damage, proj.vx);
            proj.hitIds?.add(enemy.id);
            if (!proj.pierce) {
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
        }
      } else {
        if (rectsOverlap(projRect, p)) {
          this.damagePlayer(proj.damage, Math.sign(proj.vx) * 200, -240);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateHealWisps(dt: number): void {
    const p = this.player;
    for (let i = this.healWisps.length - 1; i >= 0; i--) {
      const w = this.healWisps[i];
      w.life -= dt;
      w.vy = Math.min(180, w.vy + 420 * dt);
      w.y += w.vy * dt;
      for (const plat of this.level.platforms) {
        if (w.x >= plat.x && w.x <= plat.x + plat.w && w.y >= plat.y - 8 && w.y <= plat.y + 12 && w.vy > 0) {
          w.y = plat.y - 8;
          w.vy = 0;
        }
      }
      if (Math.hypot(p.x + p.w / 2 - w.x, p.y + p.h / 2 - w.y) < 34) {
        this.progress.hp = Math.min(this.progress.maxHp, this.progress.hp + w.heal);
        oriAudio.playCoinEarn();
        this.addFloatingText(w.x, w.y - 8, `+${w.heal} HP`, '#86efac');
        this.callbacks.onStateChange();
        this.healWisps.splice(i, 1);
        continue;
      }
      if (w.life <= 0) this.healWisps.splice(i, 1);
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.gravity) pt.vy += pt.gravity * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateCamera(): void {
    const vw = this.canvas.width;
    const vh = this.canvas.height;
    const targetX = this.player.x + this.player.w / 2 - vw / 2;
    const targetY = this.player.y + this.player.h / 2 - vh * 0.54;
    this.camX += (targetX - this.camX) * 0.14;
    this.camY += (targetY - this.camY) * 0.14;
    this.camX = Math.max(0, Math.min(Math.max(0, this.level.width - vw), this.camX));
    this.camY = Math.max(0, Math.min(Math.max(0, this.level.height - vh), this.camY));
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 190;
      const life = 0.25 + Math.random() * 0.3;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2 + Math.random() * 3,
        color,
        life,
        maxLife: life,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({ x, y, vy: -36, text, color, life: 0.95, maxLife: 0.95 });
  }

  private triggerShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, this.level.bgColorTop);
    grad.addColorStop(1, this.level.bgColorBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Parallax forest silhouettes
    this.renderParallax(ctx, w, h);

    ctx.save();
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
    }
    ctx.translate(-Math.round(this.camX + sx), -Math.round(this.camY + sy));

    // Interactables
    for (const item of this.level.interactables) {
      this.renderInteractable(ctx, item);
    }

    // Platforms
    for (const plat of this.level.platforms) {
      ctx.fillStyle = plat.moving ? '#1e3a4c' : '#132634';
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.fillStyle = plat.moving ? '#38bdf8' : '#2dd4bf';
      ctx.fillRect(plat.x, plat.y, plat.w, 3);
    }

    // Hazards (Thorns)
    for (const haz of this.level.hazards) {
      ctx.fillStyle = '#9f1239';
      const teeth = Math.max(2, Math.floor(haz.w / 14));
      const tw = haz.w / teeth;
      for (let i = 0; i < teeth; i++) {
        ctx.beginPath();
        ctx.moveTo(haz.x + i * tw, haz.y + haz.h);
        ctx.lineTo(haz.x + i * tw + tw * 0.5, haz.y);
        ctx.lineTo(haz.x + (i + 1) * tw, haz.y + haz.h);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Heal Wisps
    for (const wisp of this.healWisps) {
      ctx.save();
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.arc(wisp.x, wisp.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Enemies
    for (const enemy of this.level.enemies) {
      if (enemy.hp > 0) this.renderEnemy(ctx, enemy);
    }

    // Variant A soft cyan afterimage trail
    for (const ai of this.afterimages) {
      const alpha = Math.max(0, (ai.life / 0.22) * 0.38);
      ctx.fillStyle = `rgba(125, 211, 252, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ai.x + ai.w / 2, ai.y + ai.h * 0.5, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player (Glowing Spirit)
    this.renderPlayer(ctx);

    // Slashes / Bursts
    for (const sl of this.slashes) {
      const alpha = Math.max(0, sl.life / sl.maxLife);
      const progress = 1 - alpha;
      ctx.save();
      ctx.strokeStyle = sl.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = sl.kind === 'slash' ? (1 - progress * 0.55) * 8 : 4;
      ctx.lineCap = 'round';
      ctx.shadowColor = sl.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      if (sl.kind === 'slash') {
        const sweepDir = this.player.comboStep % 2 === 0 ? 1 : -1;
        const baseAngle = sl.facing === 1 ? 0 : Math.PI;
        const startAngle = baseAngle - sweepDir * 1.1;
        const endAngle = startAngle + sweepDir * 2.2 * Math.min(1, progress * 1.35);
        const cx = sl.x - sl.facing * 14;
        ctx.arc(cx, sl.y, sl.radius + progress * 8, Math.min(startAngle, endAngle), Math.max(startAngle, endAngle));
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (1 - progress * 0.7) * 3;
        ctx.beginPath();
        ctx.arc(cx, sl.y, sl.radius - 3 + progress * 8, Math.min(startAngle, endAngle), Math.max(startAngle, endAngle));
        ctx.stroke();
      } else {
        const expand = (1 - alpha * 0.5) * sl.radius;
        ctx.arc(sl.x, sl.y, expand, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Projectiles
    for (const proj of this.projectiles) {
      ctx.save();
      ctx.shadowColor = proj.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating Texts
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Nearby interactable prompt
    const near = this.getNearbyInteractable();
    if (near) {
      ctx.fillStyle = 'rgba(8, 15, 28, 0.88)';
      ctx.strokeStyle = near.color;
      ctx.lineWidth = 1.5;
      const boxW = 210;
      const boxX = near.x + near.w / 2 - boxW / 2;
      const boxY = near.y - 46;
      ctx.fillRect(boxX, boxY, boxW, 34);
      ctx.strokeRect(boxX, boxY, boxW, 34);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(near.sublabel, near.x + near.w / 2, boxY + 21);
    }

    ctx.restore();

    // Boss HP bar if in Stage 2
    if (this.zone === 'stage2') {
      const boss = this.level.enemies.find((e) => e.kind === 'boss');
      if (boss && boss.hp > 0) {
        const bw = Math.min(460, w - 80);
        const bx = (w - bw) / 2;
        const by = h - 46;
        ctx.fillStyle = 'rgba(15, 10, 24, 0.85)';
        ctx.fillRect(bx - 4, by - 22, bw + 8, 36);
        ctx.fillStyle = '#e879f9';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `CORRUPTION GUARDIAN — Phase ${boss.bossPhase ?? 1} (${boss.hp}/${boss.maxHp})`,
          w / 2,
          by - 6
        );
        ctx.fillStyle = '#3b0764';
        ctx.fillRect(bx, by, bw, 10);
        ctx.fillStyle = boss.bossPhase === 2 ? '#e879f9' : '#a855f7';
        ctx.fillRect(bx, by, bw * (boss.hp / boss.maxHp), 10);
      }
    }
  }

  private renderParallax(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    // Layer 1: Distant misty mountain ridges
    ctx.fillStyle = 'rgba(8, 36, 48, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 80; x += 80) {
      const wx = x + this.camX * 0.12;
      const y = h * 0.52 + Math.sin(wx * 0.004) * 50 + Math.cos(wx * 0.009) * 24;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Layer 2: Volumetric god-rays
    for (let i = 0; i < 5; i++) {
      const rx = ((i * 340 - this.camX * 0.25) % (w + 400) + (w + 400)) % (w + 400) - 200;
      const beamGrad = ctx.createLinearGradient(rx, 0, rx + 120, h);
      beamGrad.addColorStop(0, 'rgba(125, 211, 252, 0.09)');
      beamGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 95, 0);
      ctx.lineTo(rx + 250, h);
      ctx.lineTo(rx + 90, h);
      ctx.closePath();
      ctx.fill();
    }

    // Layer 3: Distant ancient tree trunks
    ctx.fillStyle = 'rgba(6, 28, 34, 0.55)';
    for (let i = 0; i < 12; i++) {
      const px = ((i * 230 - this.camX * 0.36) % (w + 260) + (w + 260)) % (w + 260) - 130;
      ctx.fillRect(px, 80 + (i % 3) * 40, 44, h);
    }

    // Layer 4: Ambient bioluminescent motes
    for (const m of this.ambientMotes) {
      const mx = ((m.x - this.camX * 0.5 + Math.sin(this.time + m.p) * 20) % w + w) % w;
      const my = ((m.y - this.time * m.s * 0.32) % h + h) % h;
      ctx.fillStyle = 'rgba(167, 243, 208, 0.42)';
      ctx.beginPath();
      ctx.arc(mx, my, m.r * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderInteractable(ctx: CanvasRenderingContext2D, item: Interactable): void {
    ctx.save();
    ctx.shadowColor = item.color;
    ctx.shadowBlur = 16;

    if (item.kind === 'white_tree') {
      // Ancestral White Tree with breathing canopy & spirit core
      const pulse = Math.sin(this.time * 1.8) * 3;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(item.x + 36, item.y + 60, 24, item.h - 60);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(item.x + 48, item.y + 54, 46 + pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(item.x + 48, item.y + 54, 14 + Math.sin(this.time * 3) * 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'shrine') {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(item.x + 12, item.y + 20, item.w - 24, item.h - 20);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(item.x + item.w / 2, item.y + 24, 18, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'shopkeeper') {
      const breath = Math.sin(this.time * 2.6) * 2;
      const lanternSwing = Math.sin(this.time * 3.5) * 4;
      ctx.fillStyle = '#b45309';
      ctx.fillRect(item.x + 10, item.y + 24 + breath, item.w - 20, item.h - 24 - breath);
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(item.x + item.w / 2, item.y + 18 + breath, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#fcd34d';
      ctx.beginPath();
      ctx.arc(item.x + item.w + 4 + lanternSwing, item.y + 38, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Portal / Gate
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(
        item.x + item.w / 2,
        item.y + item.h / 2,
        item.w / 2 - 4,
        item.h / 2 - 4,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.fillStyle = item.color;
      ctx.globalAlpha = 0.22 + Math.sin(this.time * 4) * 0.08;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.label, item.x + item.w / 2, item.y - 10);
    ctx.restore();
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    const blink = p.invulnTimer > 0 && Math.floor(this.time * 20) % 2 === 0;
    if (blink) return;

    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h);
    const attackLean = p.slashAnimTimer > 0 ? p.facing * 0.24 * (p.slashAnimTimer / 0.2) : 0;
    ctx.rotate(p.lean + attackLean);
    ctx.scale(p.squashX, p.squashY);

    ctx.shadowColor = p.skillAnimTimer > 0 ? p.skillAnimColor : '#7dd3fc';
    ctx.shadowBlur = p.skillAnimTimer > 0 ? 28 : 16;

    // Glowing spirit body
    ctx.fillStyle = p.skillAnimTimer > 0 ? '#ffffff' : '#f0f9ff';
    ctx.beginPath();
    ctx.roundRect(-11, -p.h + 10, 22, p.h - 10, 8);
    ctx.fill();

    // Spirit head + organic flowing ribbon
    ctx.beginPath();
    ctx.arc(0, -p.h + 11, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -p.h + 6);
    ctx.quadraticCurveTo(
      -p.facing * 12,
      -p.h - 6 + Math.sin(this.time * 12) * 3,
      -p.facing * 20,
      -p.h + 1 + Math.cos(this.time * 10) * 4
    );
    ctx.lineTo(-p.facing * 6, -p.h + 12);
    ctx.closePath();
    ctx.fill();

    // Eye
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(p.facing * 3 - 1, -p.h + 9, 3, 4);
    ctx.restore();
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    ctx.save();
    const isHurt = e.hurtFlash > 0;
    if (e.kind === 'crawler') {
      const bob = Math.abs(Math.sin(this.time * 10)) * -3;
      ctx.fillStyle = isHurt ? '#ffffff' : '#fb7185';
      ctx.beginPath();
      ctx.roundRect(e.x, e.y + 8 + bob, e.w, e.h - 8 - bob, 8);
      ctx.fill();
      ctx.fillStyle = '#881337';
      ctx.fillRect(e.x + 4, e.y + 14 + bob, 8, 6);
      ctx.fillRect(e.x + e.w - 12, e.y + 14 + bob, 8, 6);
    } else if (e.kind === 'wisp') {
      const floatY = Math.sin(this.time * 4.2) * 5;
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 16;
      ctx.fillStyle = isHurt ? '#ffffff' : '#fda4af';
      ctx.beginPath();
      ctx.arc(e.x + e.w / 2, e.y + e.h / 2 + floatY, e.w / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'boss') {
      const telegraph = e.bossState === 'telegraph_charge' || e.bossState === 'telegraph_slam';
      const hover = Math.sin(this.time * 2) * 4 - (telegraph ? 12 : 0);
      ctx.shadowColor = e.bossPhase === 2 ? '#e879f9' : '#a855f7';
      ctx.shadowBlur = telegraph ? 30 : 16;
      ctx.fillStyle = isHurt ? '#ffffff' : telegraph ? '#f0abfc' : '#6b21a8';
      ctx.beginPath();
      ctx.roundRect(e.x, e.y + hover, e.w, e.h, 14);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(e.x + (e.facing === 1 ? 52 : 16), e.y + 22 + hover, 16, 10);
      if (telegraph) {
        ctx.strokeStyle = 'rgba(240, 171, 252, 0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(e.x + e.w / 2, e.y + e.h - 2, e.w * 0.9, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Small HP bar above non-boss enemies
    if (e.kind !== 'boss' && e.hp < e.maxHp) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(e.x, e.y - 8, e.w, 4);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(e.x, e.y - 8, e.w * (e.hp / e.maxHp), 4);
    }
    ctx.restore();
  }
}
