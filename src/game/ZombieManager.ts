import * as THREE from 'three';
import { ZombieArchetype, ZOMBIE_STATS, RadarBlip } from './types';
import { WorldBuilder } from './WorldBuilder';
import { ParticleSystem } from './ParticleSystem';

export interface ZombieEntity {
  id: number;
  archetype: ZombieArchetype;
  label: string;
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  score: number;
  animPhase: number;
  hitFlashTimer: number;
  dying: boolean;
  deathTimer: number;
  hitMeshes: THREE.Mesh[];
}

interface AcidProjectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  damage: number;
}

export class ZombieManager {
  private scene: THREE.Scene;
  private world: WorldBuilder;
  private particles: ParticleSystem;
  private zombies: ZombieEntity[] = [];
  private projectiles: AcidProjectile[] = [];
  private nextId = 1;

  constructor(scene: THREE.Scene, world: WorldBuilder, particles: ParticleSystem) {
    this.scene = scene;
    this.world = world;
    this.particles = particles;
  }

  public get aliveCount(): number {
    return this.zombies.filter((z) => !z.dying).length;
  }

  public getHitMeshes(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [];
    for (const z of this.zombies) {
      if (z.dying) continue;
      for (const m of z.hitMeshes) list.push(m);
    }
    return list;
  }

  public spawn(archetype: ZombieArchetype, pos: THREE.Vector3, waveScale = 1): void {
    const base = ZOMBIE_STATS[archetype];
    const id = this.nextId++;
    const group = new THREE.Group();
    group.position.set(pos.x, 0, pos.z);
    const s = base.scale;

    const skinMat = new THREE.MeshStandardMaterial({ color: base.skinColor, roughness: 0.85 });
    const clothesMat = new THREE.MeshStandardMaterial({ color: base.clothesColor, roughness: 0.9 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: base.eyeColor });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62 * s, 0.78 * s, 0.34 * s), clothesMat);
    torso.position.y = 1.15 * s;
    torso.castShadow = true;
    torso.userData = { zombieId: id, isHead: false };
    group.add(torso);

    // Head (separate hitbox for headshots)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.42 * s, 0.42 * s), skinMat);
    head.position.y = 1.78 * s;
    head.castShadow = true;
    head.userData = { zombieId: id, isHead: true };
    group.add(head);

    // Glowing Eyes
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.05 * s, 0.04 * s), eyeMat);
    eyeL.position.set(-0.1 * s, 1.82 * s, 0.21 * s);
    group.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.05 * s, 0.04 * s), eyeMat);
    eyeR.position.set(0.1 * s, 1.82 * s, 0.21 * s);
    group.add(eyeR);

    // Arms reaching forward
    const armGeo = new THREE.BoxGeometry(0.18 * s, 0.65 * s, 0.18 * s);
    armGeo.translate(0, -0.26 * s, 0);
    const leftArm = new THREE.Mesh(armGeo, skinMat);
    leftArm.position.set(-0.42 * s, 1.44 * s, 0);
    leftArm.rotation.x = -Math.PI * 0.42;
    leftArm.castShadow = true;
    leftArm.userData = { zombieId: id, isHead: false };
    group.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, skinMat);
    rightArm.position.set(0.42 * s, 1.44 * s, 0);
    rightArm.rotation.x = -Math.PI * 0.42;
    rightArm.castShadow = true;
    rightArm.userData = { zombieId: id, isHead: false };
    group.add(rightArm);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.22 * s, 0.76 * s, 0.22 * s);
    legGeo.translate(0, -0.38 * s, 0);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.95 });
    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-0.17 * s, 0.76 * s, 0);
    leftLeg.castShadow = true;
    leftLeg.userData = { zombieId: id, isHead: false };
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.set(0.17 * s, 0.76 * s, 0);
    rightLeg.castShadow = true;
    rightLeg.userData = { zombieId: id, isHead: false };
    group.add(rightLeg);

    // Spitter glowing pustules on shoulders
    if (archetype === 'spitter') {
      const sacMat = new THREE.MeshBasicMaterial({ color: 0xa3e635 });
      const sac = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), sacMat);
      sac.position.set(0.25, 1.52, -0.1);
      group.add(sac);
    }

    this.scene.add(group);

    const scaledHp = Math.round(base.maxHp * waveScale);
    this.zombies.push({
      id,
      archetype,
      label: base.label,
      group,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      hp: scaledHp,
      maxHp: scaledHp,
      speed: base.speed * (0.95 + Math.random() * 0.14),
      damage: base.damage,
      attackRange: base.attackRange,
      attackCooldown: base.attackCooldown,
      attackTimer: 0.4,
      score: base.score,
      animPhase: Math.random() * Math.PI * 2,
      hitFlashTimer: 0,
      dying: false,
      deathTimer: 0,
      hitMeshes: [head, torso, leftArm, rightArm, leftLeg, rightLeg]
    });
  }

  public applyDamage(
    zombieId: number,
    damage: number,
    isHeadshot: boolean,
    hitPoint: THREE.Vector3
  ): { killed: boolean; score: number; label: string } {
    const z = this.zombies.find((e) => e.id === zombieId);
    if (!z || z.dying) return { killed: false, score: 0, label: '' };

    z.hp -= damage;
    z.hitFlashTimer = 0.09;

    // Blood burst
    const bloodColor = z.archetype === 'spitter' ? 0x84cc16 : 0xb91c1c;
    this.particles.spawnBurst(hitPoint, bloodColor, isHeadshot ? 14 : 7, isHeadshot ? 6.5 : 4.2);

    // Slight knockback
    const knock = new THREE.Vector3().subVectors(z.group.position, hitPoint).setY(0);
    if (knock.lengthSq() > 0.001) {
      knock.normalize();
      z.group.position.addScaledVector(knock, isHeadshot ? 0.22 : 0.12);
    }

    if (z.hp <= 0) {
      z.dying = true;
      z.deathTimer = 0.75;
      const bonus = isHeadshot ? Math.round(z.score * 0.5) : 0;
      return { killed: true, score: z.score + bonus, label: z.label };
    }
    return { killed: false, score: 0, label: z.label };
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    onPlayerHit: (damage: number) => void
  ): void {
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];

      if (z.dying) {
        z.deathTimer -= dt;
        z.group.rotation.x = THREE.MathUtils.lerp(z.group.rotation.x, -Math.PI / 2, dt * 8);
        z.group.position.y = THREE.MathUtils.lerp(z.group.position.y, -0.15, dt * 4);
        if (z.deathTimer <= 0) {
          this.scene.remove(z.group);
          this.zombies.splice(i, 1);
        }
        continue;
      }

      // Hit flash feedback
      if (z.hitFlashTimer > 0) {
        z.hitFlashTimer -= dt;
        const emissive = z.hitFlashTimer > 0 ? 0x551111 : 0x000000;
        for (const m of z.hitMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat.emissive) mat.emissive.setHex(emissive);
        }
      }

      const toPlayer = new THREE.Vector3(
        playerPos.x - z.group.position.x,
        0,
        playerPos.z - z.group.position.z
      );
      const dist = toPlayer.length();

      // Face player
      if (dist > 0.01) {
        const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
        z.group.rotation.y = targetYaw;
      }

      // Separation from nearby zombies so horde doesn't stack into one mesh
      const sep = new THREE.Vector3();
      for (const other of this.zombies) {
        if (other.id === z.id || other.dying) continue;
        const dx = z.group.position.x - other.group.position.x;
        const dz = z.group.position.z - other.group.position.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.0001 && dSq < 1.35) {
          const d = Math.sqrt(dSq);
          sep.x += (dx / d) * (1.16 - d);
          sep.z += (dz / d) * (1.16 - d);
        }
      }

      const stopDist = z.archetype === 'spitter' ? 11.5 : z.attackRange * 0.78;
      if (dist > stopDist) {
        toPlayer.normalize();
        const move = toPlayer.addScaledVector(sep, 0.9);
        if (move.lengthSq() > 0.0001) {
          move.normalize();
          z.group.position.addScaledVector(move, z.speed * dt);
          this.world.resolveHorizontalCollision(z.group.position, 0.55, 1.9);
        }

        // Walk/run limb animation
        z.animPhase += dt * z.speed * 2.2;
        const swing = Math.sin(z.animPhase) * 0.65;
        z.leftLeg.rotation.x = swing;
        z.rightLeg.rotation.x = -swing;
        z.leftArm.rotation.x = -Math.PI * 0.42 + swing * 0.25;
        z.rightArm.rotation.x = -Math.PI * 0.42 - swing * 0.25;
        z.group.position.y = Math.abs(Math.sin(z.animPhase)) * 0.08;
      }

      // Attack logic
      z.attackTimer -= dt;
      if (dist <= z.attackRange && z.attackTimer <= 0) {
        z.attackTimer = z.attackCooldown;
        if (z.archetype === 'spitter') {
          this.fireAcid(z, playerPos);
        } else {
          onPlayerHit(z.damage);
        }
      }
    }

    // Update spitter acid projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= 4.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      const distToPlayer = p.mesh.position.distanceTo(
        new THREE.Vector3(playerPos.x, playerPos.y + 1.1, playerPos.z)
      );
      if (distToPlayer < 1.05) {
        onPlayerHit(p.damage);
        this.particles.spawnBurst(p.mesh.position, 0x84cc16, 10, 4.5);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0 || p.mesh.position.y <= 0.1) {
        this.particles.spawnBurst(p.mesh.position, 0x84cc16, 6, 3.0);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private fireAcid(z: ZombieEntity, playerPos: THREE.Vector3): void {
    const start = new THREE.Vector3(z.group.position.x, 1.55, z.group.position.z);
    const target = new THREE.Vector3(playerPos.x, playerPos.y + 1.2, playerPos.z);
    const dir = target.sub(start).normalize();
    const vel = dir.multiplyScalar(17.5);
    vel.y += 1.6;

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xa3e635 })
    );
    mesh.position.copy(start);
    this.scene.add(mesh);

    this.projectiles.push({ mesh, vel, life: 2.6, damage: z.damage });
  }

  public getRadarBlips(): RadarBlip[] {
    return this.zombies
      .filter((z) => !z.dying)
      .map((z) => ({
        x: z.group.position.x,
        z: z.group.position.z,
        color: z.archetype === 'brute' ? '#ef4444' : z.archetype === 'spitter' ? '#a3e635' : '#f87171',
        size: z.archetype === 'brute' ? 4.5 : 3
      }));
  }

  public clear(): void {
    for (const z of this.zombies) {
      this.scene.remove(z.group);
    }
    this.zombies = [];
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles = [];
  }
}
