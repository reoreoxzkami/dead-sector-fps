import * as THREE from 'three';
import {
  WeaponId,
  WeaponConfig,
  WeaponRuntimeState,
  WEAPON_CONFIGS,
  WEAPON_ORDER,
  ShotHitResult
} from './types';
import { AudioManager } from './AudioManager';
import { ParticleSystem } from './ParticleSystem';
import { ZombieManager } from './ZombieManager';

export class WeaponSystem {
  public currentId: WeaponId = 'pistol';
  public states: Record<WeaponId, WeaponRuntimeState>;
  public isReloading = false;
  public reloadProgress = 0;
  public isAds = false;

  private camera: THREE.PerspectiveCamera;
  private audio: AudioManager;
  private particles: ParticleSystem;
  private root: THREE.Group;
  private models: Record<WeaponId, THREE.Group>;
  private muzzleLight: THREE.PointLight;
  private muzzleFlashMesh: THREE.Mesh;

  private fireCooldown = 0;
  private reloadTimer = 0;
  private recoilZ = 0;
  private recoilRotX = 0;
  private muzzleFlashTimer = 0;
  private bobTimer = 0;
  private raycaster = new THREE.Raycaster();

  constructor(camera: THREE.PerspectiveCamera, audio: AudioManager, particles: ParticleSystem) {
    this.camera = camera;
    this.audio = audio;
    this.particles = particles;

    this.states = this.createInitialStates();

    this.root = new THREE.Group();
    this.root.position.set(0.26, -0.24, -0.48);
    this.camera.add(this.root);

    this.models = {
      pistol: this.buildPistolModel(),
      smg: this.buildSmgModel(),
      shotgun: this.buildShotgunModel(),
      rifle: this.buildRifleModel()
    };

    for (const id of WEAPON_ORDER) {
      this.models[id].visible = id === this.currentId;
      this.root.add(this.models[id]);
    }

    // Muzzle flash light & sprite mesh
    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 12, 2);
    this.muzzleLight.position.set(0, 0.05, -0.75);
    this.root.add(this.muzzleLight);

    const flashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 });
    this.muzzleFlashMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), flashMat);
    this.muzzleFlashMesh.position.set(0, 0.04, -0.68);
    this.muzzleFlashMesh.visible = false;
    this.root.add(this.muzzleFlashMesh);
  }

  private createInitialStates(): Record<WeaponId, WeaponRuntimeState> {
    return {
      pistol: { unlocked: true, mag: WEAPON_CONFIGS.pistol.magSize, reserve: WEAPON_CONFIGS.pistol.startReserve },
      smg: { unlocked: false, mag: WEAPON_CONFIGS.smg.magSize, reserve: WEAPON_CONFIGS.smg.startReserve },
      shotgun: { unlocked: false, mag: WEAPON_CONFIGS.shotgun.magSize, reserve: WEAPON_CONFIGS.shotgun.startReserve },
      rifle: { unlocked: false, mag: WEAPON_CONFIGS.rifle.magSize, reserve: WEAPON_CONFIGS.rifle.startReserve }
    };
  }

  public reset(): void {
    this.states = this.createInitialStates();
    this.currentId = 'pistol';
    this.isReloading = false;
    this.reloadProgress = 0;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.isAds = false;
    this.updateVisibleModel();
  }

  public get config(): WeaponConfig {
    return WEAPON_CONFIGS[this.currentId];
  }

  public get state(): WeaponRuntimeState {
    return this.states[this.currentId];
  }

  private updateVisibleModel(): void {
    for (const id of WEAPON_ORDER) {
      this.models[id].visible = id === this.currentId;
    }
  }

  public switchTo(id: WeaponId): boolean {
    if (!this.states[id].unlocked || id === this.currentId) return false;
    this.currentId = id;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.reloadProgress = 0;
    this.fireCooldown = 0.22;
    this.updateVisibleModel();
    return true;
  }

  public switchBySlot(slot: number): boolean {
    const id = WEAPON_ORDER[slot];
    if (!id) return false;
    return this.switchTo(id);
  }

  public cycleWeapon(dir: number): void {
    const unlocked = WEAPON_ORDER.filter((id) => this.states[id].unlocked);
    if (unlocked.length <= 1) return;
    const idx = unlocked.indexOf(this.currentId);
    const nextIdx = (idx + dir + unlocked.length) % unlocked.length;
    this.switchTo(unlocked[nextIdx]);
  }

  public unlockOrRefill(id: WeaponId): string {
    const cfg = WEAPON_CONFIGS[id];
    const st = this.states[id];
    if (!st.unlocked) {
      st.unlocked = true;
      st.mag = cfg.magSize;
      st.reserve = cfg.startReserve;
      this.switchTo(id);
      return `NEW WEAPON: ${cfg.name}`;
    } else {
      st.reserve = Math.min(cfg.maxReserve, st.reserve + cfg.magSize * 2);
      return `${cfg.shortName} AMMO +${cfg.magSize * 2}`;
    }
  }

  public refillCurrentAmmo(): string {
    const cfg = this.config;
    const st = this.state;
    const add = cfg.magSize * 2;
    st.reserve = Math.min(cfg.maxReserve, st.reserve + add);
    return `${cfg.shortName} AMMO +${add}`;
  }

  public startReload(): void {
    if (this.isReloading) return;
    if (this.state.mag >= this.config.magSize || this.state.reserve <= 0) return;
    this.isReloading = true;
    this.reloadTimer = this.config.reloadTime;
    this.reloadProgress = 0;
    this.audio.playReload();
  }

  public tryFire(
    zombies: ZombieManager,
    worldMeshes: THREE.Object3D[],
    onRecoilPitch: (rad: number) => void
  ): ShotHitResult[] | null {
    if (this.fireCooldown > 0 || this.isReloading) return null;

    if (this.state.mag <= 0) {
      this.fireCooldown = 0.25;
      this.audio.playEmptyClick();
      if (this.state.reserve > 0) this.startReload();
      return null;
    }

    const cfg = this.config;
    this.state.mag -= 1;
    this.fireCooldown = 1 / cfg.fireRate;
    this.recoilZ = Math.min(0.18, this.recoilZ + cfg.recoilKick);
    this.recoilRotX = Math.min(0.28, this.recoilRotX + cfg.recoilKick * 1.5);
    this.muzzleFlashTimer = 0.045;
    onRecoilPitch(cfg.recoilPitch * (this.isAds ? 0.65 : 1.0));

    this.audio.playGunshot(cfg.id);

    const results: ShotHitResult[] = [];
    const zombieMeshes = zombies.getHitMeshes();
    const allTargets = [...zombieMeshes, ...worldMeshes];
    const spread = this.isAds ? cfg.adsSpread : cfg.spread;

    const muzzleWorld = new THREE.Vector3();
    this.muzzleFlashMesh.getWorldPosition(muzzleWorld);

    for (let p = 0; p < cfg.pellets; p++) {
      const dir = new THREE.Vector3(0, 0, -1);
      dir.x += (Math.random() - 0.5) * spread * 2;
      dir.y += (Math.random() - 0.5) * spread * 2;
      dir.normalize().applyQuaternion(this.camera.quaternion);

      this.raycaster.set(this.camera.position, dir);
      this.raycaster.far = cfg.range;

      const hits = this.raycaster.intersectObjects(allTargets, false);
      if (hits.length > 0) {
        const hit = hits[0];
        this.particles.spawnTracer(muzzleWorld, hit.point);

        const zombieId = hit.object.userData?.zombieId as number | undefined;
        if (zombieId !== undefined) {
          const isHead = Boolean(hit.object.userData.isHead);
          const dmg = cfg.damage * (isHead ? cfg.headshotMultiplier : 1.0);
          const res = zombies.applyDamage(zombieId, dmg, isHead, hit.point);
          results.push({
            hitPoint: hit.point,
            isZombie: true,
            isHeadshot: isHead,
            killed: res.killed,
            zombieLabel: res.label,
            scoreAwarded: res.score
          });
        } else {
          this.particles.spawnBurst(hit.point, 0xfde68a, 4, 3.2, 16);
          results.push({
            hitPoint: hit.point,
            isZombie: false,
            isHeadshot: false,
            killed: false,
            scoreAwarded: 0
          });
        }
      } else {
        const endPt = this.camera.position.clone().addScaledVector(dir, 55);
        this.particles.spawnTracer(muzzleWorld, endPt);
      }
    }

    if (this.state.mag === 0 && this.state.reserve > 0) {
      this.startReload();
    }

    return results;
  }

  public update(dt: number, isMoving: boolean, isSprinting: boolean): void {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    // Reload progress
    if (this.isReloading) {
      this.reloadTimer -= dt;
      this.reloadProgress = 1 - Math.max(0, this.reloadTimer / this.config.reloadTime);
      if (this.reloadTimer <= 0) {
        const need = this.config.magSize - this.state.mag;
        const take = Math.min(need, this.state.reserve);
        this.state.mag += take;
        this.state.reserve -= take;
        this.isReloading = false;
        this.reloadProgress = 0;
      }
    }

    // Muzzle flash
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      this.muzzleLight.intensity = 18;
      this.muzzleFlashMesh.visible = true;
      this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
    } else {
      this.muzzleLight.intensity = 0;
      this.muzzleFlashMesh.visible = false;
    }

    // Recoil recovery
    this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, Math.min(1, dt * 15));
    this.recoilRotX = THREE.MathUtils.lerp(this.recoilRotX, 0, Math.min(1, dt * 14));

    // Walk bob
    if (isMoving) {
      this.bobTimer += dt * (isSprinting ? 13 : 8.5);
    } else {
      this.bobTimer += dt * 1.6;
    }
    const bobAmp = isMoving ? (this.isAds ? 0.003 : isSprinting ? 0.018 : 0.01) : 0.002;
    const bobX = Math.cos(this.bobTimer) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobTimer)) * bobAmp;

    // ADS position & FOV interpolation
    const targetX = this.isAds && !this.isReloading ? 0 : 0.25;
    const targetY = this.isAds && !this.isReloading ? -0.175 : -0.24;
    const targetZ = this.isAds && !this.isReloading ? -0.36 : -0.48;
    const reloadDip = this.isReloading ? Math.sin(this.reloadProgress * Math.PI) * -0.16 : 0;

    this.root.position.x = THREE.MathUtils.lerp(this.root.position.x, targetX + bobX, Math.min(1, dt * 14));
    this.root.position.y = THREE.MathUtils.lerp(this.root.position.y, targetY + bobY + reloadDip, Math.min(1, dt * 14));
    this.root.position.z = THREE.MathUtils.lerp(this.root.position.z, targetZ + this.recoilZ, Math.min(1, dt * 18));

    const targetRotX = this.recoilRotX + (this.isReloading ? -0.35 : 0);
    this.root.rotation.x = THREE.MathUtils.lerp(this.root.rotation.x, targetRotX, Math.min(1, dt * 14));

    const targetFov = this.isAds && !this.isReloading ? this.config.adsFov : 75;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 12));
      this.camera.updateProjectionMatrix();
    }
  }

  private buildPistolModel(): THREE.Group {
    const g = new THREE.Group();
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x26303d, metalness: 0.75, roughness: 0.35 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
    const sightMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.32), darkMetal);
    slide.position.set(0, 0.04, -0.04);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.075), gripMat);
    grip.position.set(0, -0.05, 0.06);
    grip.rotation.x = 0.22;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.012), sightMat);
    sight.position.set(0, 0.08, -0.18);

    g.add(slide, grip, sight);
    return g;
  }

  private buildSmgModel(): THREE.Group {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.7, roughness: 0.4 });
    const accent = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    const redDot = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.44), metal);
    receiver.position.set(0, 0.03, -0.08);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8), metal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, -0.38);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.18, 0.055), accent);
    mag.position.set(0, -0.09, -0.14);
    mag.rotation.x = -0.18;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.065), accent);
    grip.position.set(0, -0.06, 0.06);
    grip.rotation.x = 0.2;
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.08), accent);
    optic.position.set(0, 0.095, -0.05);
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.008), redDot);
    dot.position.set(0, 0.095, -0.05);

    g.add(receiver, barrel, mag, grip, optic, dot);
    return g;
  }

  private buildShotgunModel(): THREE.Group {
    const g = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.35 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.85 });

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.32), steel);
    receiver.position.set(0, 0.02, -0.02);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.54, 10), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, -0.38);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.44, 10), steel);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.01, -0.33);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.2), wood);
    pump.position.set(0, 0.005, -0.32);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.24), wood);
    stock.position.set(0, -0.02, 0.22);

    g.add(receiver, barrel, tube, pump, stock);
    return g;
  }

  private buildRifleModel(): THREE.Group {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.7, roughness: 0.38 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.6, roughness: 0.45 });
    const holoDot = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.1, 0.46), bodyMat);
    receiver.position.set(0, 0.03, -0.06);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.075, 0.3), railMat);
    handguard.position.set(0, 0.035, -0.4);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.28, 10), bodyMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, -0.62);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.075), railMat);
    mag.position.set(0, -0.1, -0.12);
    mag.rotation.x = -0.14;
    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.055, 0.11), bodyMat);
    scope.position.set(0, 0.105, -0.05);
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.009, 0.009), holoDot);
    dot.position.set(0, 0.105, -0.05);

    g.add(receiver, handguard, barrel, mag, scope, dot);
    return g;
  }
}
