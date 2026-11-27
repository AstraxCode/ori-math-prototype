// THROW-AWAY PROTOTYPE: Granny AI State Machine (Patrol, Investigate, Chase, Catch)

import * as THREE from 'three';

export type GrannyState = 'Patrol' | 'Investigate' | 'Chase' | 'Catch';

interface WaypointNode {
  pos: THREE.Vector3;
  neighbors: number[];
}

const WAYPOINTS: WaypointNode[] = [
  { pos: new THREE.Vector3(-2.1, 0, 2.2), neighbors: [1] },       // 0: Bedroom doorway
  { pos: new THREE.Vector3(-2.0, 0, -2.0), neighbors: [0, 2] },   // 1: South hallway
  { pos: new THREE.Vector3(-2.0, 0, -8.0), neighbors: [1, 3] },   // 2: NW corner
  { pos: new THREE.Vector3(4.0, 0, -8.0), neighbors: [2, 4] },    // 3: Mid East hallway
  { pos: new THREE.Vector3(9.5, 0, -8.0), neighbors: [3] },       // 4: Near Exit Door
];

const PATROL_LOOP = [2, 3, 4, 3, 2, 1];

export class GrannyAI {
  public state: GrannyState = 'Patrol';
  public mesh: THREE.Group;
  public investigateTarget: THREE.Vector3 | null = null;
  public lastKnownPlayerPos: THREE.Vector3 | null = null;

  private patrolIndex = 1;
  private investigateTimer = 0;
  private loseSightTimer = 0;
  private raycaster = new THREE.Raycaster();

  private readonly patrolSpeed = 1.9;
  private readonly investigateSpeed = 3.1;
  private readonly chaseSpeed = 3.95;
  private readonly catchDistance = 1.15;
  private readonly visionRange = 14.0;
  private readonly visionCosHalfFov = Math.cos((58 * Math.PI) / 180);

  constructor(startPos: THREE.Vector3, scene: THREE.Scene) {
    this.mesh = this.createGrannyMesh();
    this.mesh.position.copy(startPos);
    scene.add(this.mesh);
  }

  private createGrannyMesh(): THREE.Group {
    const group = new THREE.Group();

    const dressMat = new THREE.MeshStandardMaterial({ color: 0x4b423b, roughness: 0.9 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x9c8b7e, roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.9 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xff2222,
      emissive: 0xff1111,
      emissiveIntensity: 2.0,
    });

    // Body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.35, 8), dressMat);
    body.position.y = 0.675;
    group.add(body);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 10), skinMat);
    head.position.y = 1.55;
    group.add(head);

    // Bun
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), hairMat);
    bun.position.set(0, 1.66, -0.2);
    group.add(bun);

    // Glowing eyes (+Z is forward)
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeMat);
    leftEye.position.set(-0.08, 1.57, 0.21);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeMat);
    rightEye.position.set(0.08, 1.57, 0.21);
    group.add(leftEye, rightEye);

    // Subtle red aura light on Granny
    const aura = new THREE.PointLight(0xff2222, 0.7, 3.5);
    aura.position.set(0, 1.6, 0.3);
    group.add(aura);

    return group;
  }

  public triggerNoise(sourcePos: THREE.Vector3): void {
    if (this.state === 'Catch') return;
    this.investigateTarget = new THREE.Vector3(sourcePos.x, 0, sourcePos.z);
    this.investigateTimer = 4.0;
    if (this.state !== 'Chase') {
      this.state = 'Investigate';
    }
  }

  public reset(startPos: THREE.Vector3): void {
    this.state = 'Patrol';
    this.mesh.position.copy(startPos);
    this.investigateTarget = null;
    this.lastKnownPlayerPos = null;
    this.patrolIndex = 1;
    this.investigateTimer = 0;
    this.loseSightTimer = 0;
  }

  public update(dt: number, playerPos: THREE.Vector3, wallMeshes: THREE.Object3D[]): void {
    if (this.state === 'Catch') return;

    const grannyFlat = new THREE.Vector3(this.mesh.position.x, 0, this.mesh.position.z);
    const playerFlat = new THREE.Vector3(playerPos.x, 0, playerPos.z);
    const distToPlayer = grannyFlat.distanceTo(playerFlat);

    if (distToPlayer <= this.catchDistance) {
      this.state = 'Catch';
      return;
    }

    const canSee = this.canSeePlayer(playerPos, wallMeshes);

    if (canSee) {
      this.state = 'Chase';
      this.lastKnownPlayerPos = playerFlat.clone();
      this.loseSightTimer = 2.5;
    } else if (this.state === 'Chase') {
      this.loseSightTimer -= dt;
      if (this.loseSightTimer <= 0) {
        if (this.investigateTarget) {
          this.state = 'Investigate';
        } else {
          this.state = 'Patrol';
        }
      }
    }

    let target: THREE.Vector3;
    let speed: number;

    if (this.state === 'Chase' && this.lastKnownPlayerPos) {
      target = this.lastKnownPlayerPos;
      speed = this.chaseSpeed;
    } else if (this.state === 'Investigate' && this.investigateTarget) {
      target = this.investigateTarget;
      speed = this.investigateSpeed;
      if (grannyFlat.distanceTo(this.investigateTarget) < 0.7) {
        this.investigateTimer -= dt;
        if (this.investigateTimer <= 0) {
          this.investigateTarget = null;
          this.state = 'Patrol';
        }
      }
    } else {
      const wpIdx = PATROL_LOOP[this.patrolIndex];
      target = WAYPOINTS[wpIdx].pos;
      speed = this.patrolSpeed;
      if (grannyFlat.distanceTo(target) < 0.5) {
        this.patrolIndex = (this.patrolIndex + 1) % PATROL_LOOP.length;
        target = WAYPOINTS[PATROL_LOOP[this.patrolIndex]].pos;
      }
    }

    const moveTarget = this.getNextSteerPoint(grannyFlat, target, wallMeshes);
    this.moveToward(moveTarget, speed, dt);
  }

  private moveToward(target: THREE.Vector3, speed: number, dt: number): void {
    const dir = new THREE.Vector3(
      target.x - this.mesh.position.x,
      0,
      target.z - this.mesh.position.z
    );
    const dist = dir.length();
    if (dist < 0.05) return;

    dir.normalize();
    const step = Math.min(dist, speed * dt);
    this.mesh.position.x += dir.x * step;
    this.mesh.position.z += dir.z * step;

    const targetYaw = Math.atan2(dir.x, dir.z);
    this.mesh.rotation.y = targetYaw;
  }

  private canSeePlayer(playerPos: THREE.Vector3, wallMeshes: THREE.Object3D[]): boolean {
    const eyeOrigin = new THREE.Vector3(this.mesh.position.x, 1.5, this.mesh.position.z);
    const targetEye = new THREE.Vector3(playerPos.x, 1.5, playerPos.z);
    const toPlayer = new THREE.Vector3().subVectors(targetEye, eyeOrigin);
    const dist = toPlayer.length();
    if (dist > this.visionRange) return false;

    const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      this.mesh.rotation.y
    );
    const dir = toPlayer.clone().normalize();
    if (forward.dot(dir) < this.visionCosHalfFov) return false;

    this.raycaster.set(eyeOrigin, dir);
    this.raycaster.far = dist;
    const hits = this.raycaster.intersectObjects(wallMeshes, false);
    return hits.length === 0;
  }

  private hasClearPath(from: THREE.Vector3, to: THREE.Vector3, wallMeshes: THREE.Object3D[]): boolean {
    const origin = new THREE.Vector3(from.x, 1.0, from.z);
    const dest = new THREE.Vector3(to.x, 1.0, to.z);
    const dir = new THREE.Vector3().subVectors(dest, origin);
    const dist = dir.length();
    if (dist < 0.1) return true;
    dir.normalize();

    this.raycaster.set(origin, dir);
    this.raycaster.far = dist;
    const hits = this.raycaster.intersectObjects(wallMeshes, false);
    return hits.length === 0;
  }

  private getNextSteerPoint(
    from: THREE.Vector3,
    goal: THREE.Vector3,
    wallMeshes: THREE.Object3D[]
  ): THREE.Vector3 {
    if (this.hasClearPath(from, goal, wallMeshes)) {
      return goal;
    }

    // Find closest waypoint to Granny and closest waypoint to goal, then BFS
    const startIdx = this.closestWaypointIndex(from);
    const endIdx = this.closestWaypointIndex(goal);
    if (startIdx === endIdx) return WAYPOINTS[endIdx].pos;

    const queue: number[][] = [[startIdx]];
    const visited = new Set<number>([startIdx]);
    while (queue.length > 0) {
      const path = queue.shift()!;
      const curr = path[path.length - 1];
      if (curr === endIdx) {
        const nextIdx = path.length > 1 ? path[1] : path[0];
        return WAYPOINTS[nextIdx].pos;
      }
      for (const n of WAYPOINTS[curr].neighbors) {
        if (!visited.has(n)) {
          visited.add(n);
          queue.push([...path, n]);
        }
      }
    }

    return WAYPOINTS[startIdx].pos;
  }

  private closestWaypointIndex(pos: THREE.Vector3): number {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < WAYPOINTS.length; i++) {
      const d = pos.distanceToSquared(WAYPOINTS[i].pos);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }
}
