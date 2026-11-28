import * as THREE from 'three';
import { ColliderBox, LandmarkZone } from './types';
import { TextureFactory } from './TextureFactory';

export class WorldBuilder {
  public readonly worldSize = 156;
  public readonly halfSize = 78;
  public readonly colliders: ColliderBox[] = [];
  public readonly worldMeshes: THREE.Object3D[] = [];
  public readonly spawnPoints: THREE.Vector3[] = [];
  public readonly pickupSpots: { pos: THREE.Vector3; zone: string }[] = [];
  public readonly zones: LandmarkZone[] = [
    { name: 'SECTOR 01 // CENTRAL PLAZA', x: 0, z: 0, radius: 22 },
    { name: 'SECTOR 02 // CARGO YARD', x: 44, z: -42, radius: 28 },
    { name: 'SECTOR 03 // QUARANTINE CHECKPOINT', x: -44, z: -42, radius: 28 },
    { name: 'SECTOR 04 // MEDICAL COMPOUND', x: -44, z: 42, radius: 28 },
    { name: 'SECTOR 05 // EXTRACTION HELIPAD', x: 44, z: 42, radius: 28 }
  ];

  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public build(): void {
    this.setupAtmosphere();
    this.buildGroundAndRoads();
    this.buildPerimeterWalls();
    this.buildCityBlocks();
    this.buildCargoYard();
    this.buildMedicalAndHelipad();
    this.buildBarricadesAndCars();
    this.buildStreetLamps();
    this.defineSpawns();
  }

  private setupAtmosphere(): void {
    this.scene.background = new THREE.Color(0x0b121c);
    this.scene.fog = new THREE.FogExp2(0x0b121c, 0.0155);

    const hemi = new THREE.HemisphereLight(0x6b8cae, 0x1a1e24, 0.72);
    this.scene.add(hemi);

    const moon = new THREE.DirectionalLight(0x9ec5fe, 1.05);
    moon.position.set(42, 75, -35);
    moon.castShadow = true;
    moon.shadow.mapSize.width = 2048;
    moon.shadow.mapSize.height = 2048;
    moon.shadow.camera.near = 10;
    moon.shadow.camera.far = 200;
    const d = 82;
    moon.shadow.camera.left = -d;
    moon.shadow.camera.right = d;
    moon.shadow.camera.top = d;
    moon.shadow.camera.bottom = -d;
    moon.shadow.bias = -0.0005;
    this.scene.add(moon);
  }

  private buildGroundAndRoads(): void {
    const asphaltTex = TextureFactory.createAsphaltTexture();
    const groundMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.92,
      metalness: 0.06
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(this.worldSize, this.worldSize), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.worldMeshes.push(ground);

    // Crossroad lane markings
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.35 });
    for (let i = -66; i <= 66; i += 10) {
      if (Math.abs(i) < 12) continue;
      const dashX = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.35), lineMat);
      dashX.rotation.x = -Math.PI / 2;
      dashX.position.set(i, 0.02, 0);
      this.scene.add(dashX);

      const dashZ = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 4.5), lineMat);
      dashZ.rotation.x = -Math.PI / 2;
      dashZ.position.set(0, 0.02, i);
      this.scene.add(dashZ);
    }

    // Central plaza concrete pad
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0x262f3b, roughness: 0.88 });
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(16, 16.5, 0.14, 24), plazaMat);
    plaza.position.set(0, 0.07, 0);
    plaza.receiveShadow = true;
    this.scene.add(plaza);
  }

  private addSolidBox(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    castShadow = true
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.worldMeshes.push(mesh);

    this.colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2
    });
    return mesh;
  }

  private buildPerimeterWalls(): void {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.9 });
    const h = 7;
    const t = 2;
    const s = this.worldSize;
    const half = this.halfSize;

    this.addSolidBox(0, h / 2, -half, s, h, t, wallMat, false);
    this.addSolidBox(0, h / 2, half, s, h, t, wallMat, false);
    this.addSolidBox(-half, h / 2, 0, t, h, s, wallMat, false);
    this.addSolidBox(half, h / 2, 0, t, h, s, wallMat, false);
  }

  private buildCityBlocks(): void {
    const bTex1 = TextureFactory.createBuildingTexture('#2b3340', 0.25);
    const bTex2 = TextureFactory.createBuildingTexture('#322f38', 0.18);
    const bTex3 = TextureFactory.createBuildingTexture('#243038', 0.30);

    const mats = [
      new THREE.MeshStandardMaterial({ map: bTex1, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ map: bTex2, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ map: bTex3, roughness: 0.85 })
    ];

    const buildings: [number, number, number, number, number, number][] = [
      // [x, z, w, h, d, matIdx]
      [-32, -26, 16, 20, 14, 0],
      [-58, -22, 14, 26, 16, 1],
      [-56, -58, 18, 18, 14, 2],
      [-24, -58, 14, 24, 14, 0],

      [28, -28, 14, 18, 14, 2],
      [60, -24, 14, 28, 16, 0],
      [26, -60, 16, 22, 14, 1],

      [-28, 28, 14, 19, 14, 1],
      [-60, 26, 14, 24, 16, 0],
      [-56, 60, 18, 20, 14, 2],

      [28, 26, 14, 16, 12, 0],
      [62, 58, 14, 22, 16, 1]
    ];

    for (const [x, z, w, h, d, idx] of buildings) {
      this.addSolidBox(x, h / 2, z, w, h, d, mats[idx]);
      // Roof parapet
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x151a22, roughness: 0.95 });
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.7, d + 0.5), roofMat);
      roof.position.set(x, h + 0.35, z);
      this.scene.add(roof);
    }
  }

  private buildCargoYard(): void {
    const redMat = new THREE.MeshStandardMaterial({ map: TextureFactory.createContainerTexture('#7f2a2a'), roughness: 0.75 });
    const blueMat = new THREE.MeshStandardMaterial({ map: TextureFactory.createContainerTexture('#1e4068'), roughness: 0.75 });
    const greenMat = new THREE.MeshStandardMaterial({ map: TextureFactory.createContainerTexture('#234f38'), roughness: 0.75 });

    // Cargo Yard (NE quadrant)
    this.addSolidBox(44, 1.8, -48, 9, 3.6, 3.4, redMat);
    this.addSolidBox(44, 5.4, -48, 9, 3.6, 3.4, blueMat);
    this.addSolidBox(54, 1.8, -40, 3.4, 3.6, 9, greenMat);
    this.addSolidBox(36, 1.8, -38, 3.4, 3.6, 8, blueMat);

    // Extra cover containers in alleys
    this.addSolidBox(-42, 1.8, -46, 8, 3.6, 3.2, greenMat);
    this.addSolidBox(-14, 1.8, 46, 8, 3.6, 3.2, redMat);
  }

  private buildMedicalAndHelipad(): void {
    // Extraction Helipad (SE quadrant)
    const padMat = new THREE.MeshStandardMaterial({ color: 0x27303c, roughness: 0.85 });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(11, 11.4, 0.25, 24), padMat);
    pad.position.set(44, 0.125, 44);
    pad.receiveShadow = true;
    this.scene.add(pad);

    // Glowing H markings
    const hMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const barL = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 7.5), hMat);
    barL.rotation.x = -Math.PI / 2;
    barL.position.set(41.5, 0.27, 44);
    this.scene.add(barL);

    const barR = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 7.5), hMat);
    barR.rotation.x = -Math.PI / 2;
    barR.position.set(46.5, 0.27, 44);
    this.scene.add(barR);

    const barC = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.1), hMat);
    barC.rotation.x = -Math.PI / 2;
    barC.position.set(44, 0.27, 44);
    this.scene.add(barC);

    // Medical tent canopy (SW quadrant)
    const tentMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.8 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 8), tentMat);
    roof.position.set(-42, 4.2, 44);
    roof.castShadow = true;
    this.scene.add(roof);

    // Red cross on tent roof
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.0), crossMat);
    c1.position.set(-42, 4.46, 44);
    this.scene.add(c1);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 3.2), crossMat);
    c2.position.set(-42, 4.46, 44);
    this.scene.add(c2);

    const offsets = [[-4.5, -3.5], [4.5, -3.5], [-4.5, 3.5], [4.5, 3.5]];
    for (const [ox, oz] of offsets) {
      this.addSolidBox(-42 + ox, 2.1, 44 + oz, 0.35, 4.2, 0.35, postMat);
    }
  }

  private buildBarricadesAndCars(): void {
    const hazardMat = new THREE.MeshStandardMaterial({ map: TextureFactory.createHazardTexture(), roughness: 0.8 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.92 });

    // Tactical concrete cover around central plaza
    const barriers: [number, number, number, number][] = [
      [0, -14, 6, 1.1],
      [0, 14, 6, 1.1],
      [-14, 0, 1.1, 6],
      [14, 0, 1.1, 6],
      [18, -14, 4.5, 1.1],
      [-18, 16, 4.5, 1.1],
      [24, 44, 1.1, 5.5],
      [-40, -10, 5.5, 1.1]
    ];

    for (const [x, z, w, d] of barriers) {
      this.addSolidBox(x, 0.65, z, w, 1.3, d, concreteMat);
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), hazardMat);
      top.position.set(x, 1.36, z);
      this.scene.add(top);
    }

    // Abandoned military/civilian vehicles as cover
    this.buildCar(-18, -6, 0x334155, 0);
    this.buildCar(20, 10, 0x3f4f3c, Math.PI / 2);
    this.buildCar(-26, 46, 0x475569, 0);
    this.buildCar(48, -10, 0x523434, Math.PI / 2);
  }

  private buildCar(x: number, z: number, color: number, rotY: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;

    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.95, 2.0), bodyMat);
    chassis.position.y = 0.72;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.75, 1.8), glassMat);
    cabin.position.set(-0.2, 1.52, 0);
    cabin.castShadow = true;
    group.add(cabin);

    const wheelPos = [[-1.3, -1.0], [1.3, -1.0], [-1.3, 1.0], [1.3, 1.0]];
    for (const [wx, wz] of wheelPos) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12), wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.42, wz);
      group.add(w);
    }

    this.scene.add(group);
    this.worldMeshes.push(chassis, cabin);

    const isRotated = Math.abs(Math.sin(rotY)) > 0.5;
    const cw = isRotated ? 2.1 : 4.5;
    const cd = isRotated ? 4.5 : 2.1;
    this.colliders.push({
      minX: x - cw / 2,
      maxX: x + cw / 2,
      minY: 0,
      maxY: 1.9,
      minZ: z - cd / 2,
      maxZ: z + cd / 2
    });
  }

  private buildStreetLamps(): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

    const lamps: [number, number, number][] = [
      [-11, -11, 0xffd18c],
      [11, 11, 0xffd18c],
      [44, -44, 0x7dd3fc],
      [-42, 44, 0x86efac],
      [44, 44, 0xfef08a],
      [-42, -40, 0xfca5a5]
    ];

    for (const [x, z, lightColor] of lamps) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.2, 8), poleMat);
      pole.position.set(x, 3.6, z);
      this.scene.add(pole);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), bulbMat);
      bulb.position.set(x, 7.2, z);
      this.scene.add(bulb);

      const light = new THREE.PointLight(lightColor, 26, 30, 1.6);
      light.position.set(x, 6.8, z);
      this.scene.add(light);
    }
  }

  private defineSpawns(): void {
    // Zombie spawn perimeter points
    const pts: [number, number][] = [
      [0, -68], [0, 68], [-68, 0], [68, 0],
      [48, -64], [-48, -64], [48, 64], [-48, 64],
      [68, -42], [-68, -42], [68, 36], [-68, 36],
      [14, -44], [-14, 44], [38, 12], [-38, -14]
    ];
    for (const [x, z] of pts) {
      this.spawnPoints.push(new THREE.Vector3(x, 0, z));
    }

    // Exploration supply/weapon crate spots across landmarks
    this.pickupSpots.push(
      { pos: new THREE.Vector3(44, 0, -40), zone: 'CARGO YARD' },
      { pos: new THREE.Vector3(-42, 0, 44), zone: 'MEDICAL COMPOUND' },
      { pos: new THREE.Vector3(44, 0, 44), zone: 'EXTRACTION HELIPAD' },
      { pos: new THREE.Vector3(-42, 0, -38), zone: 'QUARANTINE CHECKPOINT' },
      { pos: new THREE.Vector3(0, 0, -24), zone: 'NORTH AVENUE' },
      { pos: new THREE.Vector3(0, 0, 24), zone: 'SOUTH AVENUE' },
      { pos: new THREE.Vector3(-24, 0, 0), zone: 'WEST AVENUE' },
      { pos: new THREE.Vector3(24, 0, 0), zone: 'EAST AVENUE' }
    );
  }

  public resolveHorizontalCollision(pos: THREE.Vector3, radius: number, height: number): void {
    const limit = this.halfSize - 1.5;
    pos.x = Math.max(-limit, Math.min(limit, pos.x));
    pos.z = Math.max(-limit, Math.min(limit, pos.z));

    for (const c of this.colliders) {
      if (pos.y + height <= c.minY || pos.y >= c.maxY) continue;

      const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Inside box center fallback
          const penLeft = Math.abs(pos.x - c.minX);
          const penRight = Math.abs(c.maxX - pos.x);
          const penTop = Math.abs(pos.z - c.minZ);
          const penBottom = Math.abs(c.maxZ - pos.z);
          const m = Math.min(penLeft, penRight, penTop, penBottom);
          if (m === penLeft) pos.x = c.minX - radius;
          else if (m === penRight) pos.x = c.maxX + radius;
          else if (m === penTop) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }
  }

  public getZoneName(x: number, z: number): string {
    for (const zInfo of this.zones) {
      const dx = x - zInfo.x;
      const dz = z - zInfo.z;
      if (dx * dx + dz * dz <= zInfo.radius * zInfo.radius) {
        return zInfo.name;
      }
    }
    return 'SECTOR 00 // QUARANTINE STREETS';
  }
}
