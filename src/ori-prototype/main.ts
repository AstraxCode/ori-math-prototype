// THROW-AWAY PROTOTYPE: 2D Ori Algebra entry point, HUD & Hub overlays

import { type ShrineTopic } from './mathShrine';
import {
  answerShrineQuestion,
  createShrineRunState,
  SHRINE_QUESTION_TIME_LIMIT,
  tickQte,
  tickShrineTimer,
  TIER_COIN_REWARDS,
  triggerQteHit,
  type ShrineRunState,
} from './shrineFlow';
import { oriAudio } from './audio';
import {
  createInitialProgress,
  GACHA_COST,
  GACHA_DUPLICATE_REFUND,
  GACHA_POOL,
  getSkillUpgradeCost,
  getStatUpgradeCost,
  SKILLS,
  WEAPONS,
} from './catalog';
import { OriGameEngine } from './game';
import { InteractableKind, SkillId, WeaponId } from './types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const progress = createInitialProgress();

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// DOM references
const hudZone = document.getElementById('hud-zone')!;
const hudHpBar = document.getElementById('hud-hp-bar')!;
const hudHpText = document.getElementById('hud-hp-text')!;
const hudCoins = document.getElementById('hud-coins')!;
const hudStreak = document.getElementById('hud-streak')!;
const hudWeapon = document.getElementById('hud-weapon')!;
const hudSkill1 = document.getElementById('hud-skill-1')!;
const hudSkill2 = document.getElementById('hud-skill-2')!;
const stateMonitorBody = document.getElementById('state-monitor-body')!;
const modalBackdrop = document.getElementById('modal-backdrop')!;
const modalTitle = document.getElementById('modal-title')!;
const modalBody = document.getElementById('modal-body')!;
const btnLoadout = document.getElementById('btn-loadout')!;
const btnReset = document.getElementById('btn-reset')!;

let activeModal: InteractableKind | 'loadout' | 'victory' | null = null;
let shrineRun: ShrineRunState = createShrineRunState();
let shrineRafId: number | null = null;
let shrineLastFrameMs = 0;

const TOPIC_LABELS: Record<ShrineTopic, string> = {
  probability: 'Basic Probability',
  permutation: 'Permutations',
  combination: 'Combinations',
};

const engine = new OriGameEngine(canvas, progress, {
  onStateChange: () => renderHud(),
  onOpenInteractable: (kind) => openModal(kind),
  onVictory: () => openModal('victory'),
});

function renderHud(): void {
  const zoneNames = {
    hub: 'Hub — Spirit Sanctuary',
    stage1: 'Stage 1 — Whispering Ruins',
    stage2: 'Stage 2 — Corruption Sanctum',
  };
  hudZone.textContent = zoneNames[engine.zone];
  const hpPct = Math.max(0, Math.min(100, (progress.hp / progress.maxHp) * 100));
  hudHpBar.style.width = `${hpPct}%`;
  hudHpText.textContent = `${progress.hp} / ${progress.maxHp}`;
  hudCoins.textContent = String(progress.coins);
  hudStreak.textContent = `${progress.streak} (Best ${progress.bestStreak})`;

  const w = WEAPONS[progress.equippedWeapon];
  hudWeapon.textContent = `${w.name} (${w.baseDamage + progress.attackBonus} DMG)`;

  const s1 = progress.equippedSkills[0];
  const s2 = progress.equippedSkills[1];
  hudSkill1.textContent = s1 ? `[Q] ${SKILLS[s1].name} Lv.${progress.skillLevels[s1]}` : '[Q] Empty';
  hudSkill2.textContent = s2 ? `[R] ${SKILLS[s2].name} Lv.${progress.skillLevels[s2]}` : '[R] Empty';

  btnLoadout.style.display = engine.zone === 'hub' ? 'inline-block' : 'none';

  stateMonitorBody.innerHTML = `
    <div>Zone: <strong>${engine.zone}</strong></div>
    <div>Coins: <strong>${progress.coins}</strong> | Streak: <strong>${progress.streak}</strong></div>
    <div>ATK Bonus: <strong>+${progress.attackBonus}</strong> | Dash CD: <strong>${progress.dashCooldown.toFixed(2)}s</strong></div>
    <div>Weapons: <strong>${progress.unlockedWeapons.length}/3</strong> | Skills: <strong>${progress.unlockedSkills.length}/4</strong></div>
    <div>Stage 1: <strong style="color:${progress.stage1Cleared ? '#34d399' : '#94a3b8'}">${progress.stage1Cleared ? 'CLEARED' : 'OPEN'}</strong></div>
    <div>Stage 2: <strong style="color:${progress.stage2Cleared ? '#e879f9' : progress.stage1Cleared ? '#c084fc' : '#64748b'}">${progress.stage2Cleared ? 'VICTORY' : progress.stage1Cleared ? 'UNLOCKED' : 'LOCKED'}</strong></div>
  `;
}

function stopShrineLoop(): void {
  if (shrineRafId !== null) {
    cancelAnimationFrame(shrineRafId);
    shrineRafId = null;
  }
}

function stepShrineLoop(now: number): void {
  if (activeModal !== 'shrine') {
    stopShrineLoop();
    return;
  }
  const dt = Math.min(0.05, Math.max(0, (now - shrineLastFrameMs) / 1000));
  shrineLastFrameMs = now;

  if (shrineRun.phase === 'question') {
    const res = tickShrineTimer(shrineRun, dt);
    shrineRun = res.state;
    if (res.timedOut) {
      progress.streak = 0;
      oriAudio.playWrongAnswer();
      renderHud();
      renderModal();
    } else {
      const timerText = document.getElementById('shrine-timer-text');
      const timerFill = document.getElementById('shrine-timer-fill');
      if (timerText) timerText.textContent = `${shrineRun.timeLeft.toFixed(1)}s`;
      if (timerFill) {
        const pct = Math.max(0, Math.min(100, (shrineRun.timeLeft / SHRINE_QUESTION_TIME_LIMIT) * 100));
        timerFill.style.width = `${pct}%`;
        timerFill.style.background =
          shrineRun.timeLeft <= 7
            ? 'linear-gradient(90deg, #f87171, #fb923c)'
            : 'linear-gradient(90deg, #38bdf8, #34d399)';
      }
    }
  } else if (shrineRun.phase === 'qte' && shrineRun.qte) {
    const nextQte = tickQte(shrineRun.qte, dt);
    shrineRun = { ...shrineRun, qte: nextQte };
    const cursorEl = document.getElementById('qte-cursor');
    if (cursorEl) {
      cursorEl.style.left = `${(nextQte.cursor * 100).toFixed(2)}%`;
    }
  }

  shrineRafId = requestAnimationFrame(stepShrineLoop);
}

function startShrineLoop(): void {
  stopShrineLoop();
  shrineLastFrameMs = performance.now();
  shrineRafId = requestAnimationFrame(stepShrineLoop);
}

function closeModal(): void {
  stopShrineLoop();
  activeModal = null;
  modalBackdrop.classList.add('hidden');
  engine.paused = false;
  engine.clearInputs();
}

function openModal(kind: InteractableKind | 'loadout' | 'victory'): void {
  activeModal = kind;
  engine.paused = true;
  engine.clearInputs();
  if (kind === 'shrine') {
    if (shrineRun.phase === 'result') {
      shrineRun = createShrineRunState();
    }
    startShrineLoop();
  } else {
    stopShrineLoop();
  }
  modalBackdrop.classList.remove('hidden');
  renderModal();
}

function renderModal(): void {
  if (!activeModal) return;

  if (activeModal === 'shrine') {
    modalTitle.textContent = 'Math Shrine';

    if (shrineRun.phase === 'question') {
      const q = shrineRun.question;
      const timerPct = Math.max(0, Math.min(100, (shrineRun.timeLeft / SHRINE_QUESTION_TIME_LIMIT) * 100));
      modalBody.innerHTML = `
        <div class="shrine-meta">
          <div>
            Coins: <strong style="color:#fbbf24">${progress.coins}</strong> ·
            Pending: <strong style="color:#34d399">+${shrineRun.pendingCoins}</strong>
          </div>
          <div>
            <span class="topic-badge">${TOPIC_LABELS[q.topic]}</span>
            <strong style="margin-left:6px; color:#7dd3fc;">Tier ${shrineRun.tier}/3 (+${TIER_COIN_REWARDS[shrineRun.tier]})</strong>
          </div>
        </div>
        <div class="row-between" style="font-size:12px; color:#94a3b8; margin-bottom:4px;">
          <span>30s Countdown (wrong or timeout resets to Tier 1)</span>
          <strong id="shrine-timer-text" style="color:#f8fafc;">${shrineRun.timeLeft.toFixed(1)}s</strong>
        </div>
        <div class="timer-track"><div id="shrine-timer-fill" class="timer-fill" style="width:${timerPct}%"></div></div>
        <div class="equation-box">${q.prompt}</div>
        <div class="choices-grid">
          ${q.choices
            .map(
              (c, idx) =>
                `<button class="choice-btn" data-choice="${c}"><span class="key-badge">${idx + 1}</span> ${c}</button>`
            )
            .join('')}
        </div>
        <div class="feedback-line">${shrineRun.feedback}</div>
      `;

      modalBody.querySelectorAll('[data-choice]').forEach((el) => {
        el.addEventListener('click', () => {
          submitShrineAnswer((el as HTMLElement).dataset.choice ?? '');
        });
      });
    } else if (shrineRun.phase === 'qte' && shrineRun.qte) {
      const qte = shrineRun.qte;
      const zoneLeft = (qte.zoneStart * 100).toFixed(2);
      const zoneWidth = ((qte.zoneEnd - qte.zoneStart) * 100).toFixed(2);
      const cursorLeft = (qte.cursor * 100).toFixed(2);

      modalBody.innerHTML = `
        <div class="shrine-meta">
          <div>Pending Batch: <strong style="color:#fbbf24">${shrineRun.pendingCoins} Coins</strong></div>
          <div>QTE Step <strong style="color:#7dd3fc;">${qte.step} / 3</strong></div>
        </div>
        <div class="qte-box">
          <div class="qte-steps">
            ${[1, 2, 3]
              .map((s) => {
                const cls = s <= qte.hits ? 'hit' : s === qte.step ? 'active' : '';
                return `<div class="qte-dot ${cls}"></div>`;
              })
              .join('')}
          </div>
          <div class="qte-bar" id="qte-bar" title="Click or press Space inside the green zone">
            <div class="qte-zone" style="left:${zoneLeft}%; width:${zoneWidth}%;"></div>
            <div class="qte-cursor" id="qte-cursor" style="left:${cursorLeft}%;"></div>
          </div>
          <div style="display:flex; justify-content:center;">
            <button class="btn-primary" id="btn-qte-hit">Strike! [Space / Click]</button>
          </div>
        </div>
        <div class="feedback-line">${shrineRun.feedback}</div>
      `;

      document.getElementById('qte-bar')?.addEventListener('click', handleQteTrigger);
      document.getElementById('btn-qte-hit')?.addEventListener('click', handleQteTrigger);
    } else {
      const payout = shrineRun.lastPayout ?? 0;
      const perfect = shrineRun.qte?.status === 'success';
      modalBody.innerHTML = `
        <div class="equation-box" style="color:${perfect ? '#34d399' : '#fbbf24'};">
          +${payout} Coins Redeemed! (${perfect ? '100% Perfect QTE' : '65% QTE Miss Payout'})
        </div>
        <div class="feedback-line" style="margin-bottom:14px;">${shrineRun.feedback}</div>
        <div style="display:flex; gap:10px;">
          <button class="btn-primary" id="btn-shrine-again">Start New Streak</button>
          <button class="btn-sm" id="btn-shrine-done">Close [Esc]</button>
        </div>
      `;

      document.getElementById('btn-shrine-again')?.addEventListener('click', () => {
        shrineRun = createShrineRunState();
        renderModal();
      });
      document.getElementById('btn-shrine-done')?.addEventListener('click', closeModal);
    }
  } else if (activeModal === 'shopkeeper') {
    modalTitle.textContent = 'Shopkeeper — Deterministic Upgrades';
    const hpCost = getStatUpgradeCost(progress.hpUpgradeCount);
    const atkCost = getStatUpgradeCost(progress.atkUpgradeCount);
    const dashCost = getStatUpgradeCost(progress.dashUpgradeCount);

    modalBody.innerHTML = `
      <div style="margin-bottom:12px;">Available Coins: <strong style="color:#fbbf24">${progress.coins}</strong></div>
      <div class="shop-list">
        <div class="shop-item">
          <div>
            <strong>Max HP +20</strong> (Current: ${progress.maxHp})
          </div>
          <button class="btn-primary" id="buy-hp" ${progress.coins < hpCost ? 'disabled' : ''}>${hpCost} Coins</button>
        </div>
        <div class="shop-item">
          <div>
            <strong>Attack Power +5</strong> (Current Bonus: +${progress.attackBonus})
          </div>
          <button class="btn-primary" id="buy-atk" ${progress.coins < atkCost ? 'disabled' : ''}>${atkCost} Coins</button>
        </div>
        <div class="shop-item">
          <div>
            <strong>Dash Cooldown -0.10s</strong> (Current: ${progress.dashCooldown.toFixed(2)}s)
          </div>
          <button class="btn-primary" id="buy-dash" ${progress.coins < dashCost || progress.dashCooldown <= 0.35 ? 'disabled' : ''}>
            ${progress.dashCooldown <= 0.35 ? 'MAX' : `${dashCost} Coins`}
          </button>
        </div>
        <hr style="border-color:rgba(255,255,255,0.1); margin:6px 0;" />
        ${progress.unlockedSkills
          .map((sid) => {
            const def = SKILLS[sid];
            const lvl = progress.skillLevels[sid];
            const cost = getSkillUpgradeCost(lvl);
            return `
              <div class="shop-item">
                <div><strong>${def.name}</strong> (Lv.${lvl} → Lv.${lvl + 1})</div>
                <button class="btn-primary" data-up-skill="${sid}" ${progress.coins < cost ? 'disabled' : ''}>${cost} Coins</button>
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    document.getElementById('buy-hp')?.addEventListener('click', () => {
      if (progress.coins < hpCost) return;
      progress.coins -= hpCost;
      progress.maxHp += 20;
      progress.hp = progress.maxHp;
      progress.hpUpgradeCount += 1;
      oriAudio.playUpgrade();
      renderHud();
      renderModal();
    });

    document.getElementById('buy-atk')?.addEventListener('click', () => {
      if (progress.coins < atkCost) return;
      progress.coins -= atkCost;
      progress.attackBonus += 5;
      progress.atkUpgradeCount += 1;
      oriAudio.playUpgrade();
      renderHud();
      renderModal();
    });

    document.getElementById('buy-dash')?.addEventListener('click', () => {
      if (progress.coins < dashCost || progress.dashCooldown <= 0.35) return;
      progress.coins -= dashCost;
      progress.dashCooldown = Math.max(0.35, progress.dashCooldown - 0.1);
      progress.dashUpgradeCount += 1;
      oriAudio.playUpgrade();
      renderHud();
      renderModal();
    });

    modalBody.querySelectorAll('[data-up-skill]').forEach((el) => {
      el.addEventListener('click', () => {
        const sid = (el as HTMLElement).dataset.upSkill as SkillId;
        const cost = getSkillUpgradeCost(progress.skillLevels[sid]);
        if (progress.coins < cost) return;
        progress.coins -= cost;
        progress.skillLevels[sid] += 1;
        oriAudio.playUpgrade();
        renderHud();
        renderModal();
      });
    });
  } else if (activeModal === 'white_tree') {
    modalTitle.textContent = 'White Tree — Weapon & Skill Gacha';
    modalBody.innerHTML = `
      <div style="margin-bottom:12px;">
        Available Coins: <strong style="color:#fbbf24">${progress.coins}</strong>
        <span style="color:#94a3b8; font-size:12px; margin-left:8px;">(${GACHA_COST} Coins/pull · Duplicate refunds ${GACHA_DUPLICATE_REFUND} Coins)</span>
      </div>
      <div style="display:flex; gap:10px; margin-bottom:14px;">
        <button class="btn-primary" id="btn-gacha-pull" ${progress.coins < GACHA_COST ? 'disabled' : ''}>
          Pull from White Tree (${GACHA_COST} Coins)
        </button>
        <button class="btn-sm" id="btn-open-loadout">Manage Loadout</button>
      </div>
      <div id="gacha-result" class="feedback-line" style="min-height:40px;">Press Pull to receive a random Weapon or Skill!</div>
      <div style="margin-top:12px; font-size:12px; color:#cbd5e1;">
        <div>Unlocked Weapons (${progress.unlockedWeapons.length}/3): ${progress.unlockedWeapons.map((w) => WEAPONS[w].name).join(', ')}</div>
        <div>Unlocked Skills (${progress.unlockedSkills.length}/4): ${progress.unlockedSkills.map((s) => SKILLS[s].name).join(', ')}</div>
      </div>
    `;

    document.getElementById('btn-gacha-pull')?.addEventListener('click', () => {
      if (progress.coins < GACHA_COST) return;
      progress.coins -= GACHA_COST;
      const pick = GACHA_POOL[Math.floor(Math.random() * GACHA_POOL.length)];
      let msg = '';
      if (pick.kind === 'weapon') {
        if (progress.unlockedWeapons.includes(pick.id)) {
          progress.coins += GACHA_DUPLICATE_REFUND;
          msg = `Duplicate Weapon: <strong>${pick.name}</strong> — Refunded +${GACHA_DUPLICATE_REFUND} Coins!`;
        } else {
          progress.unlockedWeapons.push(pick.id);
          progress.equippedWeapon = pick.id;
          msg = `NEW Weapon Unlocked & Equipped: <strong style="color:#7dd3fc">${pick.name}</strong>!`;
        }
      } else {
        if (progress.unlockedSkills.includes(pick.id)) {
          progress.coins += GACHA_DUPLICATE_REFUND;
          msg = `Duplicate Skill: <strong>${pick.name}</strong> — Refunded +${GACHA_DUPLICATE_REFUND} Coins!`;
        } else {
          progress.unlockedSkills.push(pick.id);
          if (!progress.equippedSkills[0]) progress.equippedSkills[0] = pick.id;
          else if (!progress.equippedSkills[1]) progress.equippedSkills[1] = pick.id;
          msg = `NEW Skill Unlocked: <strong style="color:#86efac">${pick.name}</strong>!`;
        }
      }
      oriAudio.playGachaChime();
      renderHud();
      renderModal();
      const resEl = document.getElementById('gacha-result');
      if (resEl) resEl.innerHTML = msg;
    });

    document.getElementById('btn-open-loadout')?.addEventListener('click', () => {
      openModal('loadout');
    });
  } else if (activeModal === 'loadout') {
    modalTitle.textContent = 'Loadout — 1 Weapon & 2 Active Skills';
    modalBody.innerHTML = `
      <div style="margin-bottom:8px;"><strong>Weapons (1 Slot)</strong></div>
      <div class="shop-list" style="margin-bottom:14px;">
        ${progress.unlockedWeapons
          .map((wid) => {
            const w = WEAPONS[wid];
            const eq = progress.equippedWeapon === wid;
            return `
              <div class="shop-item">
                <div><strong>${w.name}</strong> <span style="color:#94a3b8;font-size:12px;">${w.description}</span></div>
                <button class="btn-sm ${eq ? 'active' : ''}" data-eq-weapon="${wid}">${eq ? 'Equipped' : 'Equip'}</button>
              </div>
            `;
          })
          .join('')}
      </div>
      <div style="margin-bottom:8px;"><strong>Skills (2 Slots: [Q] and [R])</strong></div>
      <div class="shop-list">
        ${progress.unlockedSkills
          .map((sid) => {
            const s = SKILLS[sid];
            const in1 = progress.equippedSkills[0] === sid;
            const in2 = progress.equippedSkills[1] === sid;
            return `
              <div class="shop-item">
                <div><strong>${s.name}</strong> (Lv.${progress.skillLevels[sid]}) <span style="color:#94a3b8;font-size:12px;">${s.description}</span></div>
                <div style="display:flex; gap:6px;">
                  <button class="btn-sm ${in1 ? 'active' : ''}" data-eq-s1="${sid}">Slot Q</button>
                  <button class="btn-sm ${in2 ? 'active' : ''}" data-eq-s2="${sid}">Slot R</button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    modalBody.querySelectorAll('[data-eq-weapon]').forEach((el) => {
      el.addEventListener('click', () => {
        progress.equippedWeapon = (el as HTMLElement).dataset.eqWeapon as WeaponId;
        oriAudio.playUpgrade();
        renderHud();
        renderModal();
      });
    });

    modalBody.querySelectorAll('[data-eq-s1]').forEach((el) => {
      el.addEventListener('click', () => {
        const sid = (el as HTMLElement).dataset.eqS1 as SkillId;
        if (progress.equippedSkills[1] === sid) progress.equippedSkills[1] = progress.equippedSkills[0];
        progress.equippedSkills[0] = sid;
        oriAudio.playUpgrade();
        renderHud();
        renderModal();
      });
    });

    modalBody.querySelectorAll('[data-eq-s2]').forEach((el) => {
      el.addEventListener('click', () => {
        const sid = (el as HTMLElement).dataset.eqS2 as SkillId;
        if (progress.equippedSkills[0] === sid) progress.equippedSkills[0] = progress.equippedSkills[1];
        progress.equippedSkills[1] = sid;
        oriAudio.playUpgrade();
        renderHud();
        renderModal();
      });
    });
  } else if (activeModal === 'victory') {
    modalTitle.textContent = 'Prototype Run Complete!';
    modalBody.innerHTML = `
      <p style="margin-bottom:12px; line-height:1.5;">
        You defeated the <strong>Corruption Guardian</strong> in Stage 2!
      </p>
      <div style="margin-bottom:14px; color:#cbd5e1;">
        Final Coins: <strong>${progress.coins}</strong> · Best Streak: <strong>${progress.bestStreak}</strong>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn-primary" id="btn-win-hub">Return to Hub</button>
        <button class="btn-sm" id="btn-win-reset">Reset Prototype Run</button>
      </div>
    `;
    document.getElementById('btn-win-hub')?.addEventListener('click', () => {
      closeModal();
      engine.enterZone('hub');
    });
    document.getElementById('btn-win-reset')?.addEventListener('click', () => {
      window.location.reload();
    });
  }
}

function submitShrineAnswer(chosen: string): void {
  const res = answerShrineQuestion(shrineRun, chosen);
  shrineRun = res.state;
  if (res.correct) {
    progress.streak += 1;
    progress.bestStreak = Math.max(progress.bestStreak, progress.streak);
    oriAudio.playUpgrade();
  } else {
    progress.streak = 0;
    oriAudio.playWrongAnswer();
  }
  renderHud();
  renderModal();
}

function handleQteTrigger(): void {
  const res = triggerQteHit(shrineRun);
  shrineRun = res.state;
  if (res.finished) {
    progress.coins += res.awardedCoins;
    if (res.hit) oriAudio.playCoinEarn();
    else oriAudio.playWrongAnswer();
  } else if (res.hit) {
    oriAudio.playUpgrade();
  }
  renderHud();
  renderModal();
}

// Modal keyboard shortcuts (1-4 for Math Shrine, Space for QTE, Esc to close)
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && activeModal) {
    closeModal();
    return;
  }
  if (e.code === 'Tab' && engine.zone === 'hub') {
    e.preventDefault();
    if (activeModal === 'loadout') closeModal();
    else if (!activeModal) openModal('loadout');
    return;
  }
  if (activeModal === 'shrine') {
    if (shrineRun.phase === 'question') {
      const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
      if (idx !== -1 && shrineRun.question.choices[idx] !== undefined) {
        submitShrineAnswer(shrineRun.question.choices[idx]);
      }
    } else if (shrineRun.phase === 'qte' && e.code === 'Space') {
      e.preventDefault();
      handleQteTrigger();
    }
  }
});

document.getElementById('modal-close')?.addEventListener('click', closeModal);
btnLoadout.addEventListener('click', () => openModal('loadout'));
btnReset.addEventListener('click', () => window.location.reload());

renderHud();
engine.start();
