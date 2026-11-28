import * as THREE from 'three';
import { PickupKind, RadarBlip } from './types';

interface PickupItem {
  id: number;
  kind: PickupKind;
  label: string;
  group: THREE.Group;
  coreMesh: THREE.Object3D;
  beacon: THREE.Mesh;
  pos: THREE.Vector3;
  color: string;
}

const PICKUP_META: Record<PickupKind, { label: string; hex: number; css: string }> = {
  weapon_smg: { label: 'MP5-K SPEC OPS', hex: 0x38bdf8, css: '#38bdf8' },
  weapon_shotgun: { label: 'M870 BREACHER', hex: 0xf59e0b, css: '#f59e0b' },
  weapon_rifle: { label: 'M4A1 CARBINE', hex: 0xc084fc, css: '#c084fc' },
  ammo: { label: 'AMMO SUPPLY', hex: 0xfacc15, css: '#facc15' },
  medkit: { label: 'MEDKIT +35 HP', hex: 0x22c55e, css: '#22c55e' },
  armor: { label: 'KEVLAR VEST +45', hex: 0x60a5fa, css: '#60a5fa' }
};

export class PickupManager {
  private scene: THREE.Scene;
  private items: PickupItem[] = [];
  private nextId = 1;
  private time = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public spawn(kind: PickupKind, pos: THREE.Vector3): void {
    // Avoid overlapping exact same spot
    const existing = this.items.find((it) => it.pos.distanceToSquared(pos) < 4);
    if (existing) return;

    const meta = PICKUP_META[kind];
    const group = new THREE.Group();
    group.position.set(pos.x, 0, pos.z);

    // Base crate pedestal
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.4 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 1.1), baseMat);
    base.position.y = 0.11;
    group.add(base);

    // Floating icon mesh
    const coreMat = new THREE.MeshStandardMaterial({
      color: meta.hex,
      emissive: meta.hex,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.5
    });

    let coreMesh: THREE.Object3D;
    if (kind.startsWith('weapon_')) {
      const gun = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.95), coreMat);
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.45), baseMat);
      barrel.position.set(0, 0.04, 0.58);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.14), baseMat);
      mag.position.set(0, -0.2, 0.1);
      gun.add(body, barrel, mag);
      coreMesh = gun;
    } else if (kind === 'medkit') {
      const med = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 0.45), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
      const crossMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.48), crossMat);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.48), crossMat);
      med.add(box, c1, c2);
      coreMesh = med;
    } else {
      coreMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.46), coreMat);
    }

    coreMesh.position.y = 0.95;
    group.add(coreMesh);

    // Vertical light beacon for exploration visibility
    const beaconMat = new THREE.MeshBasicMaterial({
      color: meta.hex,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 16, 12, 1, true), beaconMat);
    beacon.position.y = 8;
    group.add(beacon);

    this.scene.add(group);
    this.items.push({
      id: this.nextId++,
      kind,
      label: meta.label,
      group,
      coreMesh,
      beacon,
      pos: pos.clone(),
      color: meta.css
    });
  }

  public update(dt: number, playerPos: THREE.Vector3, onCollect: (kind: PickupKind, label: string) => void): void {
    this.time += dt;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.coreMesh.rotation.y += dt * 1.8;
      it.coreMesh.position.y = 0.95 + Math.sin(this.time * 3 + it.id) * 0.14;
      (it.beacon.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.sin(this.time * 4 + it.id) * 0.05;

      const dx = playerPos.x - it.pos.x;
      const dz = playerPos.z - it.pos.z;
      if (dx * dx + dz * dz < 2.2 * 2.2) {
        onCollect(it.kind, it.label);
        this.scene.remove(it.group);
        this.items.splice(i, 1);
      }
    }
  }

  public getRadarBlips(): RadarBlip[] {
    return this.items.map((it) => ({
      x: it.pos.x,
      z: it.pos.z,
      color: it.color,
      size: it.kind.startsWith('weapon_') ? 4.5 : 3.5,
      pulse: it.kind.startsWith('weapon_')
    }));
  }

  public clear(): void {
    for (const it of this.items) {
      this.scene.remove(it.group);
    }
    this.items = [];
  }
}
