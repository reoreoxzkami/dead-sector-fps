import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { WorldBuilder } from './WorldBuilder';
import { ParticleSystem } from './ParticleSystem';
import { ZombieManager } from './ZombieManager';
import { PickupManager } from './PickupManager';
import { WeaponSystem } from './WeaponSystem';
import { HUDManager } from './HUDManager';
import { PickupKind, ZombieArchetype } from './types';

type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

const BEST_SCORE_KEY = 'dead_sector_zero_best_score';

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private flashlight: THREE.SpotLight;

  private audio = new AudioManager();
  private world: WorldBuilder;
  private particles: ParticleSystem;
  private zombies: ZombieManager;
  private pickups: PickupManager;
  private weapons: WeaponSystem;
  private hud = new HUDManager();

  private phase: GamePhase = 'title';
  private clock = new THREE.Clock();

  // Player state
  private playerPos = new THREE.Vector3(0, 0, 8);
  private playerVelY = 0;
  private isGrounded = true;
  private yaw = 0;
  private pitch = 0;
  private hp = 100;
  private readonly maxHp = 100;
  private armor = 25;
  private readonly maxArmor = 100;
  private stamina = 100;
  private flashlightOn = true;
  private sensitivity = 1.0;

  // Input state
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;

  // Wave director state
  private wave = 1;
  private score = 0;
  private kills = 0;
  private headshots = 0;
  private bestScore = 0;
  private zombiesToSpawn: ZombieArchetype[] = [];
  private spawnTimer = 0;
  private breatherTimer = 0;
  private inBreather = false;
  private crosshairSpread = 0;

  // DOM overlays
  private titleScreen = document.getElementById('title-screen')!;
  private pauseScreen = document.getElementById('pause-screen')!;
  private gameoverScreen = document.getElementById('gameover-screen')!;
  private bestScoreEl = document.getElementById('best-score')!;

  constructor(container: HTMLElement) {
    this.container = container;
    this.bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
    this.bestScoreEl.textContent = String(this.bestScore);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.08, 220);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Tactical weapon-mounted flashlight
    this.flashlight = new THREE.SpotLight(0xfff4d6, 36, 48, Math.PI / 5.5, 0.48, 1.4);
    this.flashlight.position.set(0.15, -0.1, 0);
    this.flashlight.target.position.set(0, -0.1, -12);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlight.target);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.world = new WorldBuilder(this.scene);
    this.world.build();

    this.particles = new ParticleSystem(this.scene);
    this.zombies = new ZombieManager(this.scene, this.world, this.particles);
    this.pickups = new PickupManager(this.scene);
    this.weapons = new WeaponSystem(this.camera, this.audio, this.particles);

    this.bindEvents();
    this.animate();
  }

  public setSensitivity(val: number): void {
    this.sensitivity = val;
  }

  public startNewGame(): void {
    this.audio.init();
    this.audio.setMuted(false);

    this.zombies.clear();
    this.pickups.clear();
    this.particles.clear();
    this.weapons.reset();
    this.hud.clearKillfeed();

    this.playerPos.set(0, 0, 8);
    this.playerVelY = 0;
    this.isGrounded = true;
    this.yaw = 0;
    this.pitch = 0;
    this.hp = this.maxHp;
    this.armor = 25;
    this.stamina = 100;
    this.flashlightOn = true;
    this.flashlight.visible = true;

    this.wave = 1;
    this.score = 0;
    this.kills = 0;
    this.headshots = 0;
    this.inBreather = false;
    this.breatherTimer = 0;

    // Seed initial exploration weapon crates across city landmarks
    this.pickups.spawn('weapon_smg', this.world.pickupSpots[0].pos);
    this.pickups.spawn('weapon_shotgun', this.world.pickupSpots[3].pos);
    this.pickups.spawn('medkit', this.world.pickupSpots[1].pos);
    this.pickups.spawn('ammo', this.world.pickupSpots[4].pos);

    this.startWave(1);

    this.phase = 'playing';
    this.titleScreen.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    this.gameoverScreen.classList.add('hidden');
    this.hud.setVisible(true);
    this.requestPointerLock();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.pauseScreen.classList.add('hidden');
    this.audio.setMuted(false);
    this.requestPointerLock();
  }

  private pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.weapons.isAds = false;
    this.keys.clear();
    this.pauseScreen.classList.remove('hidden');
    this.audio.setMuted(true);
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.weapons.isAds = false;
    this.keys.clear();
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      this.bestScoreEl.textContent = String(this.bestScore);
    }

    document.getElementById('go-wave')!.textContent = String(this.wave);
    document.getElementById('go-kills')!.textContent = String(this.kills);
    document.getElementById('go-hs')!.textContent = String(this.headshots);
    document.getElementById('go-score')!.textContent = String(this.score);

    this.hud.setVisible(false);
    this.gameoverScreen.classList.remove('hidden');
  }

  private requestPointerLock(): void {
    this.renderer.domElement.requestPointerLock?.();
  }

  private startWave(waveNum: number): void {
    this.wave = waveNum;
    this.inBreather = false;
    const totalCount = 6 + waveNum * 4;
    this.zombiesToSpawn = [];

    for (let i = 0; i < totalCount; i++) {
      const r = Math.random();
      if (waveNum >= 3 && r < 0.14) {
        this.zombiesToSpawn.push('brute');
      } else if (waveNum >= 2 && r < 0.30) {
        this.zombiesToSpawn.push('spitter');
      } else if (waveNum >= 2 && r < 0.58) {
        this.zombiesToSpawn.push('runner');
      } else {
        this.zombiesToSpawn.push('walker');
      }
    }

    this.spawnTimer = 0.8;
    this.audio.playWaveHorn();
    this.hud.showBanner(`WAVE ${waveNum}`, `${totalCount} HOSTILES INBOUND — SURVIVE`);

    // Unlock M4A1 crate on Helipad from Wave 2 onwards
    if (waveNum === 2) {
      this.pickups.spawn('weapon_rifle', this.world.pickupSpots[2].pos);
      this.hud.showPickupToast('SUPPLY DROP: M4A1 CARBINE AT EXTRACTION HELIPAD');
    }
  }

  private spawnSupplyDrops(): void {
    const spots = [...this.world.pickupSpots].sort(() => Math.random() - 0.5);
    const pool: PickupKind[] = ['ammo', 'medkit', 'armor', 'ammo'];
    for (let i = 0; i < 3; i++) {
      this.pickups.spawn(pool[i], spots[i].pos);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== this.renderer.domElement && this.phase === 'playing') {
        this.pauseGame();
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (this.phase !== 'playing' || document.pointerLockElement !== this.renderer.domElement) return;
      const factor = 0.0022 * this.sensitivity * (this.weapons.isAds ? 0.55 : 1.0);
      this.yaw -= e.movementX * factor;
      this.pitch -= e.movementY * factor;
      this.pitch = Math.max(-Math.PI / 2 + 0.06, Math.min(Math.PI / 2 - 0.06, this.pitch));
    });

    window.addEventListener('mousedown', (e) => {
      if (this.phase !== 'playing') return;
      if (document.pointerLockElement !== this.renderer.domElement) {
        this.requestPointerLock();
        return;
      }
      if (e.button === 0) {
        this.mouseDownLeft = true;
        this.fireWeapon();
      } else if (e.button === 2) {
        this.mouseDownRight = true;
        this.weapons.isAds = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDownLeft = false;
      if (e.button === 2) {
        this.mouseDownRight = false;
        this.weapons.isAds = false;
      }
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('wheel', (e) => {
      if (this.phase !== 'playing') return;
      this.weapons.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    });

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (this.phase !== 'playing') return;

      if (e.code === 'KeyR') this.weapons.startReload();
      else if (e.code === 'Digit1') this.weapons.switchBySlot(0);
      else if (e.code === 'Digit2') this.weapons.switchBySlot(1);
      else if (e.code === 'Digit3') this.weapons.switchBySlot(2);
      else if (e.code === 'Digit4') this.weapons.switchBySlot(3);
      else if (e.code === 'KeyF') {
        this.flashlightOn = !this.flashlightOn;
        this.flashlight.visible = this.flashlightOn;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  private fireWeapon(): void {
    const results = this.weapons.tryFire(this.zombies, this.world.worldMeshes, (recoilRad) => {
      this.pitch = Math.min(Math.PI / 2 - 0.06, this.pitch + recoilRad);
    });
    if (!results) return;

    this.crosshairSpread = Math.min(22, this.crosshairSpread + 7);

    let anyZombieHit = false;
    let anyHeadshot = false;
    for (const r of results) {
      if (r.isZombie) {
        anyZombieHit = true;
        if (r.isHeadshot) anyHeadshot = true;
        if (r.killed) {
          this.kills += 1;
          if (r.isHeadshot) this.headshots += 1;
          this.score += r.scoreAwarded;
          this.audio.playZombieDeath();
          const tag = r.isHeadshot ? `[HEADSHOT] ${r.zombieLabel} +${r.scoreAwarded}` : `${r.zombieLabel} +${r.scoreAwarded}`;
          this.hud.pushKillfeed(tag, r.isHeadshot);
        }
      }
    }

    if (anyZombieHit) {
      this.audio.playHitmarker(anyHeadshot);
      this.hud.showHitmarker(anyHeadshot);
    }
  }

  private handlePlayerHit(damage: number): void {
    if (this.phase !== 'playing') return;
    let remaining = damage;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, remaining * 0.65);
      this.armor -= absorbed;
      remaining -= absorbed;
    }
    this.hp -= remaining;
    this.audio.playPlayerHurt();
    this.hud.flashDamage();

    if (this.hp <= 0) {
      this.hp = 0;
      this.triggerGameOver();
    }
  }

  private handlePickup(kind: PickupKind, label: string): void {
    this.audio.playPickup();
    let msg = label;

    if (kind === 'weapon_smg') msg = this.weapons.unlockOrRefill('smg');
    else if (kind === 'weapon_shotgun') msg = this.weapons.unlockOrRefill('shotgun');
    else if (kind === 'weapon_rifle') msg = this.weapons.unlockOrRefill('rifle');
    else if (kind === 'ammo') msg = this.weapons.refillCurrentAmmo();
    else if (kind === 'medkit') {
      this.hp = Math.min(this.maxHp, this.hp + 35);
      msg = 'MEDKIT +35 HP';
    } else if (kind === 'armor') {
      this.armor = Math.min(this.maxArmor, this.armor + 45);
      msg = 'KEVLAR VEST +45 ARMOR';
    }

    this.hud.showPickupToast(msg);
  }

  private updatePlayer(dt: number): { isMoving: boolean; isSprinting: boolean } {
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const move = new THREE.Vector3();
    if (this.keys.has('KeyW')) move.add(forward);
    if (this.keys.has('KeyS')) move.sub(forward);
    if (this.keys.has('KeyD')) move.add(right);
    if (this.keys.has('KeyA')) move.sub(right);

    const isMoving = move.lengthSq() > 0.001;
    const isCrouching = this.keys.has('KeyC');
    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const isSprinting = isMoving && wantsSprint && !isCrouching && !this.weapons.isAds && this.stamina > 5;

    if (isSprinting) {
      this.stamina = Math.max(0, this.stamina - 24 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 16 * dt);
    }

    let speed = 6.2;
    if (isCrouching) speed = 3.5;
    else if (this.weapons.isAds) speed = 4.0;
    else if (isSprinting) speed = 9.6;

    if (isMoving) {
      move.normalize();
      this.playerPos.addScaledVector(move, speed * dt);
    }

    // Jump & gravity
    if (this.keys.has('Space') && this.isGrounded && !isCrouching) {
      this.playerVelY = 7.4;
      this.isGrounded = false;
    }
    this.playerVelY -= 20.5 * dt;
    this.playerPos.y += this.playerVelY * dt;
    if (this.playerPos.y <= 0) {
      this.playerPos.y = 0;
      this.playerVelY = 0;
      this.isGrounded = true;
    }

    const eyeHeight = isCrouching ? 1.05 : 1.65;
    this.world.resolveHorizontalCollision(this.playerPos, 0.55, eyeHeight + 0.2);

    this.camera.position.set(this.playerPos.x, this.playerPos.y + eyeHeight, this.playerPos.z);
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    return { isMoving, isSprinting };
  }

  private updateWaveDirector(dt: number): void {
    if (this.inBreather) {
      this.breatherTimer -= dt;
      if (this.breatherTimer <= 0) {
        this.startWave(this.wave + 1);
      }
      return;
    }

    if (this.zombiesToSpawn.length > 0 && this.zombies.aliveCount < 24) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const type = this.zombiesToSpawn.pop()!;
        // Pick a spawn point at least 26m away from player
        const candidates = this.world.spawnPoints.filter((p) => p.distanceTo(this.playerPos) > 26);
        const pt = candidates.length > 0
          ? candidates[Math.floor(Math.random() * candidates.length)]
          : this.world.spawnPoints[0];
        const waveScale = 1 + (this.wave - 1) * 0.14;
        this.zombies.spawn(type, pt, waveScale);
        this.spawnTimer = Math.max(0.45, 1.65 - this.wave * 0.12);
      }
    } else if (this.zombiesToSpawn.length === 0 && this.zombies.aliveCount === 0) {
      // Wave cleared!
      this.inBreather = true;
      this.breatherTimer = 11.0;
      this.score += this.wave * 250;
      this.spawnSupplyDrops();
      this.hud.showBanner(`WAVE ${this.wave} CLEARED`, 'RESUPPLY CRATES DROPPED — NEXT WAVE IN 11s', 4.0);
    }
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());

    if (this.phase === 'title') {
      // Cinematic orbit camera on title screen
      const t = performance.now() * 0.00018;
      this.camera.position.set(Math.cos(t) * 34, 14, Math.sin(t) * 34);
      this.camera.lookAt(0, 3, 0);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.phase === 'playing') {
      const { isMoving, isSprinting } = this.updatePlayer(dt);

      if (this.mouseDownLeft && this.weapons.config.automatic) {
        this.fireWeapon();
      }
      this.weapons.isAds = this.mouseDownRight;
      this.weapons.update(dt, isMoving, isSprinting);

      this.updateWaveDirector(dt);
      this.zombies.update(dt, this.playerPos, (dmg) => this.handlePlayerHit(dmg));
      this.pickups.update(dt, this.playerPos, (kind, label) => this.handlePickup(kind, label));
      this.particles.update(dt);

      const targetSpread = isSprinting ? 14 : isMoving ? 6 : 0;
      this.crosshairSpread = THREE.MathUtils.lerp(this.crosshairSpread, targetSpread, Math.min(1, dt * 10));
      this.hud.updateCrosshairSpread(this.crosshairSpread);

      this.hud.updateTimers(dt);
      this.hud.updateVitals(this.hp, this.maxHp, this.armor, this.maxArmor, this.stamina, this.flashlightOn);
      this.hud.updateWeapon(
        this.weapons.currentId,
        this.weapons.states,
        this.weapons.isReloading,
        this.weapons.reloadProgress,
        this.weapons.isAds
      );

      const remaining = this.zombies.aliveCount + this.zombiesToSpawn.length;
      const hordeLabel = this.inBreather ? 'NEXT WAVE' : 'HOSTILES';
      const countText = this.inBreather ? `${Math.ceil(this.breatherTimer)}s` : String(remaining);
      this.hud.updateWaveStatus(
        this.wave,
        hordeLabel,
        countText,
        this.score,
        this.world.getZoneName(this.playerPos.x, this.playerPos.z)
      );

      this.hud.renderMinimap(
        this.playerPos.x,
        this.playerPos.z,
        this.yaw,
        this.zombies.getRadarBlips(),
        this.pickups.getRadarBlips()
      );
    }

    this.renderer.render(this.scene, this.camera);
  };
}
