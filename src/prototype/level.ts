// THROW-AWAY PROTOTYPE: Low-poly 3D house layout, colliders, props, and interactables

import * as THREE from 'three';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Interactable {
  id: 'cabinet' | 'exitDoor';
  label: string;
  mesh: THREE.Object3D;
  position: THREE.Vector3;
}

export interface LevelData {
  colliders: AABB[];
  wallMeshes: THREE.Object3D[];
  interactables: Interactable[];
  cabinetDoor: THREE.Object3D;
  keyMesh: THREE.Object3D;
  exitDoorLight: THREE.PointLight;
  exitDoorPanel: THREE.Mesh;
  grannyStart: THREE.Vector3;
  playerStart: THREE.Vector3;
}

export function buildLevel(scene: THREE.Scene): LevelData {
  const colliders: AABB[] = [];
  const wallMeshes: THREE.Object3D[] = [];

  const wallHeight = 3.4;

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x3b3530,
    roughness: 0.92,
    metalness: 0.05,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x261f1a,
    roughness: 0.95,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x1c1815,
    roughness: 1.0,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4e3624,
    roughness: 0.85,
  });

  function addBox(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    options: { collide?: boolean; blocksLOS?: boolean } = {}
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);

    if (options.collide) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    if (options.blocksLOS) {
      wallMeshes.push(mesh);
    }
    return mesh;
  }

  function addWall(x1: number, z1: number, x2: number, z2: number, thickness = 0.3) {
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const w = Math.abs(x2 - x1) + thickness;
    const d = Math.abs(z2 - z1) + thickness;
    addBox(cx, wallHeight / 2, cz, w, wallHeight, d, wallMat, {
      collide: true,
      blocksLOS: true,
    });
  }

  // Floors & Ceilings
  // Bedroom: X [-8, 0], Z [0, 8]
  addBox(-4, -0.05, 4, 8.2, 0.1, 8.2, floorMat);
  addBox(-4, wallHeight + 0.05, 4, 8.2, 0.1, 8.2, ceilingMat);

  // Hallway vertical leg: X [-4, 0], Z [-10, 0]
  addBox(-2, -0.05, -5, 4.2, 0.1, 10.2, floorMat);
  addBox(-2, wallHeight + 0.05, -5, 4.2, 0.1, 10.2, ceilingMat);

  // Hallway horizontal leg: X [0, 12], Z [-10, -6]
  addBox(6, -0.05, -8, 12.2, 0.1, 4.2, floorMat);
  addBox(6, wallHeight + 0.05, -8, 12.2, 0.1, 4.2, ceilingMat);

  // Bedroom perimeter walls
  addWall(-8, 0, -8, 8); // West
  addWall(-8, 8, 0, 8);  // South
  addWall(0, 0, 0, 8);   // East
  // North wall with doorway gap [-3.0, -1.2]
  addWall(-8, 0, -3.0, 0);
  addWall(-1.2, 0, 0, 0);
  // Lintel above bedroom doorway
  addBox(-2.1, 2.85, 0, 1.8, 1.1, 0.3, wallMat);

  // Ajar bedroom door prop (non-blocking)
  const ajarDoor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.08), woodMat);
  ajarDoor.position.set(-0.85, 1.15, 0.65);
  ajarDoor.rotation.y = -Math.PI / 3;
  scene.add(ajarDoor);

  // Hallway walls
  addWall(-4, -10, -4, 0);  // West wall of vertical leg
  addWall(0, -6, 0, 0);     // East wall of vertical leg (stops at -6 for L-turn)
  addWall(-4, -10, 12, -10); // North wall
  addWall(0, -6, 12, -6);   // South wall of horizontal leg
  addWall(12, -10, 12, -6); // East end wall

  // Bedroom props: Bed & Dresser
  addBox(-6.6, 0.35, 6.2, 2.2, 0.7, 1.5, woodMat, { collide: true });
  addBox(-6.6, 0.75, 6.2, 2.0, 0.18, 1.35, new THREE.MeshStandardMaterial({ color: 0x6b2d2d, roughness: 0.9 }));
  addBox(-7.2, 0.7, 2.0, 1.0, 1.4, 1.6, woodMat, { collide: true });

  // Locked Cabinet (Algebra Lock 1) against West wall of vertical hallway
  const cabinetGroup = new THREE.Group();
  cabinetGroup.position.set(-3.45, 0, -5.0);

  const cabBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 1.8, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.75 })
  );
  cabBody.position.set(0, 0.9, 0);
  cabinetGroup.add(cabBody);

  const cabDoorPivot = new THREE.Group();
  cabDoorPivot.position.set(0.42, 0.9, -0.55);
  const cabDoorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.6, 1.08),
    new THREE.MeshStandardMaterial({ color: 0x734b2e, roughness: 0.7 })
  );
  cabDoorMesh.position.set(0, 0, 0.55);
  cabDoorPivot.add(cabDoorMesh);

  // Padlock indicator on cabinet
  const cabLockMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.22, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.6, roughness: 0.3 })
  );
  cabLockMesh.position.set(0.05, 0, 0.95);
  cabDoorPivot.add(cabLockMesh);
  cabinetGroup.add(cabDoorPivot);

  // Master Key mesh floating inside/above cabinet
  const keyMesh = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.12, 0.035, 32, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: 0xaa7700,
      emissiveIntensity: 0.8,
      metalness: 0.8,
      roughness: 0.2,
    })
  );
  keyMesh.position.set(0, 1.05, 0);
  cabinetGroup.add(keyMesh);

  scene.add(cabinetGroup);
  colliders.push({ minX: -3.9, maxX: -3.0, minZ: -5.6, maxZ: -4.4 });

  // Locked Exit Door (Algebra Lock 2 + Master Key) at East end wall
  const exitDoorPanel = addBox(
    11.82,
    1.25,
    -8.0,
    0.18,
    2.5,
    1.5,
    new THREE.MeshStandardMaterial({ color: 0x3b1f1f, roughness: 0.7 })
  );

  const exitDoorLight = new THREE.PointLight(0xff2222, 2.2, 6);
  exitDoorLight.position.set(11.3, 2.7, -8.0);
  scene.add(exitDoorLight);

  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.22, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xaa1111, emissiveIntensity: 1 })
  );
  exitSign.position.set(11.8, 2.7, -8.0);
  scene.add(exitSign);

  // Horror ambient + dim point lights
  const ambient = new THREE.AmbientLight(0x282838, 0.55);
  scene.add(ambient);

  const bedroomLight = new THREE.PointLight(0xffb870, 1.6, 9);
  bedroomLight.position.set(-4, 3.0, 4);
  scene.add(bedroomLight);

  const cornerLight = new THREE.PointLight(0x8fa8ff, 1.3, 10);
  cornerLight.position.set(-2, 3.0, -8);
  scene.add(cornerLight);

  const hallLight = new THREE.PointLight(0xffb870, 1.2, 9);
  hallLight.position.set(5.5, 3.0, -8);
  scene.add(hallLight);

  return {
    colliders,
    wallMeshes,
    interactables: [
      {
        id: 'cabinet',
        label: 'Locked Cabinet (Algebra Lock 1)',
        mesh: cabBody,
        position: new THREE.Vector3(-3.45, 1.1, -5.0),
      },
      {
        id: 'exitDoor',
        label: 'Locked Exit Door (Master Key + Algebra Lock 2)',
        mesh: exitDoorPanel,
        position: new THREE.Vector3(11.82, 1.25, -8.0),
      },
    ],
    cabinetDoor: cabDoorPivot,
    keyMesh,
    exitDoorLight,
    exitDoorPanel,
    grannyStart: new THREE.Vector3(4.0, 0, -8.0),
    playerStart: new THREE.Vector3(-5.5, 1.65, 5.0),
  };
}
