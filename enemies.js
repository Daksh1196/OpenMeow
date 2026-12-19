import * as THREE from 'three';

export const ENEMY_TYPES = {
  wolf: {
    name: 'Dire Forest Wolf',
    hp: 75,
    speed: 9.6,
    range: 16,
    fireRate: 1.35,
    damage: 10,
    bodyColor: 0x3b4739,
    color: 0x3dff9e,
    hitRadius: 0.95,
    flyHeight: 0,
    score: 25,
    scale: 1.0
  },
  skeleton: {
    name: 'Grave Skeleton',
    hp: 80,
    speed: 7.4,
    range: 20,
    fireRate: 1.4,
    damage: 11,
    bodyColor: 0xcfd6e3,
    color: 0xb84dff,
    hitRadius: 0.95,
    flyHeight: 0,
    score: 30,
    scale: 1.05
  },
  drone: {
    name: 'Arc Sentinel',
    hp: 90,
    speed: 7.8,
    range: 34,
    fireRate: 1.45,
    damage: 12,
    bodyColor: 0x263245,
    color: 0xff8c24,
    hitRadius: 1.05,
    flyHeight: 4.2,
    score: 35,
    scale: 1.05
  },
  bulldog: {
    name: 'Iron Juggernaut',
    hp: 200,
    speed: 5.4,
    range: 26,
    fireRate: 1.65,
    damage: 16,
    bodyColor: 0x383d4a,
    color: 0xff477e,
    hitRadius: 1.35,
    flyHeight: 0,
    score: 55,
    scale: 1.45
  },
  // BOSSES
  forestBoss: {
    name: 'BOSS: GROVE WARDEN TITAN',
    hp: 1400,
    speed: 5.4,
    range: 46,
    fireRate: 1.15,
    damage: 18,
    bodyColor: 0x2a4f31,
    color: 0x3dff9e,
    hitRadius: 2.5,
    flyHeight: 0,
    score: 400,
    scale: 2.7,
    isBoss: true,
    bossPattern: 'spread'
  },
  graveBoss: {
    name: 'BOSS: GRAVEYARD LICH KING',
    hp: 1650,
    speed: 5.0,
    range: 48,
    fireRate: 1.1,
    damage: 19,
    bodyColor: 0x2c1f3d,
    color: 0xb84dff,
    hitRadius: 2.4,
    flyHeight: 0,
    score: 500,
    scale: 2.6,
    isBoss: true,
    bossPattern: 'necromancer'
  },
  citadelBoss: {
    name: 'BOSS: IRON SIEGE BEHEMOTH',
    hp: 2000,
    speed: 4.6,
    range: 50,
    fireRate: 1.0,
    damage: 21,
    bodyColor: 0x3d4454,
    color: 0xffb703,
    hitRadius: 2.8,
    flyHeight: 0,
    score: 650,
    scale: 2.9,
    isBoss: true,
    bossPattern: 'barrage'
  },
  reaperBoss: {
    name: 'BOSS: SHADOW REAPER OVERLORD',
    hp: 2500,
    speed: 6.2,
    range: 52,
    fireRate: 0.9,
    damage: 23,
    bodyColor: 0x1e1624,
    color: 0xff2e54,
    hitRadius: 2.7,
    flyHeight: 0,
    score: 900,
    scale: 2.85,
    isBoss: true,
    bossPattern: 'barrage'
  }
};

function buildEnemyMesh(typeKey, cfg) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: cfg.bodyColor || 0x2b3344,
    roughness: 0.55,
    metalness: cfg.isBoss ? 0.45 : 0.25
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: cfg.color });

  if (typeKey === 'drone') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), bodyMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.1, 6, 18), glowMat);
    ring.rotation.x = Math.PI / 2;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), glowMat);
    eye.position.z = -0.62;
    g.add(core, ring, eye);
  } else {
    const s = cfg.scale;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 0.9 * s, 1.2 * s), bodyMat);
    torso.position.y = 0.85 * s;
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.58 * s, 0.55 * s, 0.62 * s), bodyMat);
    head.position.set(0, 1.52 * s, -0.45 * s);
    head.castShadow = true;
    g.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48 * s, 0.15 * s, 0.12 * s), glowMat);
    visor.position.set(0, 1.54 * s, -0.76 * s);
    g.add(visor);

    // Distinctive boss horns / crown / wings
    if (cfg.isBoss) {
      const hornGeo = new THREE.ConeGeometry(0.14 * s, 0.55 * s, 5);
      const hornL = new THREE.Mesh(hornGeo, glowMat);
      hornL.position.set(-0.26 * s, 1.98 * s, -0.4 * s);
      hornL.rotation.z = 0.25;
      const hornR = new THREE.Mesh(hornGeo, glowMat);
      hornR.position.set(0.26 * s, 1.98 * s, -0.4 * s);
      hornR.rotation.z = -0.25;
      g.add(hornL, hornR);

      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.9 * s, 0.08 * s, 6, 20), glowMat);
      halo.position.set(0, 1.5 * s, 0.35 * s);
      g.add(halo);
    }

    const core = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.28 * s, 0.6 * s), glowMat);
    core.position.set(0, 1.25 * s, 0.08 * s);
    g.add(core);
  }

  const hpBack = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5 * cfg.scale, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide })
  );
  hpBack.position.y = typeKey === 'drone' ? 1.5 : 2.4 * cfg.scale;
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.44 * cfg.scale, 0.11),
    new THREE.MeshBasicMaterial({ color: cfg.color, side: THREE.DoubleSide })
  );
  hpFill.position.z = 0.01;
  hpBack.add(hpFill);
  g.add(hpBack);

  return { group: g, hpFill, hpBack };
}

export class Enemy {
  constructor(scene, world, typeKey, spawnPos, missionTag = null) {
    this.scene = scene;
    this.world = world;
    this.typeKey = typeKey;
    this.cfg = ENEMY_TYPES[typeKey];
    this.missionTag = missionTag;

    this.maxHp = this.cfg.hp;
    this.hp = this.cfg.hp;
    this.alive = true;
    this.stunTimer = 0;
    this.fireTimer = 0.6 + Math.random() * 0.8;
    this.summonTimer = 7.0;
    this.burstPhase = 0;

    this.position = spawnPos.clone();
    this.velocity = new THREE.Vector3();
    this.hitRadius = this.cfg.hitRadius;
    this.hitCenter = this.position.clone();

    const built = buildEnemyMesh(typeKey, this.cfg);
    this.mesh = built.group;
    this.hpFill = built.hpFill;
    this.hpBack = built.hpBack;
    this.mesh.position.copy(this.position);
    this.scene.add(this.mesh);
  }

  takeDamage(amount) {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - amount);
    const ratio = this.hp / this.maxHp;
    this.hpFill.scale.x = Math.max(0.001, ratio);
    this.hpFill.position.x = -(1 - ratio) * 0.72 * this.cfg.scale;
    if (this.hp <= 0) {
      this.destroy();
      return true;
    }
    return false;
  }

  applyKnockbackAndStun(impulse, stunSeconds) {
    const resistance = this.cfg.isBoss ? 0.3 : 1.0;
    this.velocity.addScaledVector(impulse, resistance);
    this.stunTimer = Math.max(this.stunTimer, stunSeconds * (this.cfg.isBoss ? 0.5 : 1.0));
  }

  destroy() {
    this.alive = false;
    this.scene.remove(this.mesh);
  }
}

export class EnemyManager {
  constructor(scene, world, player, sound, onKill) {
    this.scene = scene;
    this.world = world;
    this.player = player;
    this.sound = sound;
    this.onKill = onKill;

    this.enemies = [];
    this.enemyShots = [];
    this.ambientTimer = 0;
  }

  spawnEnemy(typeKey, x, z, missionTag = null) {
    const yFloor = this.world.getSurfaceHeightAt(x, z, 80);
    const cfg = ENEMY_TYPES[typeKey] || ENEMY_TYPES.wolf;
    const pos = new THREE.Vector3(x, yFloor + cfg.flyHeight, z);
    const enemy = new Enemy(this.scene, this.world, typeKey, pos, missionTag);
    this.enemies.push(enemy);
    return enemy;
  }

  spawnOpenWorldBosses() {
    // Keep roaming world bosses alive in Forest & Graveyard if not already spawned
    const hasForest = this.enemies.some((e) => e.alive && e.typeKey === 'forestBoss');
    const hasGrave = this.enemies.some((e) => e.alive && e.typeKey === 'graveBoss');
    if (!hasForest) this.spawnEnemy('forestBoss', 125, -18, 'roam_boss');
    if (!hasGrave) this.spawnEnemy('graveBoss', -96, 78, 'roam_boss');
  }

  clearMissionTag(tag) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].missionTag === tag) {
        this.enemies[i].destroy();
        this.enemies.splice(i, 1);
      }
    }
  }

  getActiveBoss() {
    let best = null;
    let bestDist = 75;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive || !e.cfg.isBoss) continue;
      const d = e.position.distanceTo(this.player.position);
      if (d < bestDist || e.missionTag === 'active') {
        if (!best || d < bestDist) {
          best = e;
          bestDist = d;
        }
      }
    }
    return best;
  }

  _spawnEnemyShot(origin, dir, speed, damage, color) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 6, 6),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.enemyShots.push({
      mesh,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      damage,
      life: 3.0
    });
  }

  update(dt, timeScale, elapsed) {
    const scaledDt = dt * timeScale;

    this.ambientTimer += dt;
    const ambientCount = this.enemies.filter((e) => e.alive && !e.missionTag).length;
    if (this.ambientTimer > 4.5 && ambientCount < 7) {
      this.ambientTimer = 0;
      const angle = Math.random() * Math.PI * 2;
      const dist = 36 + Math.random() * 50;
      const sx = THREE.MathUtils.clamp(this.player.position.x + Math.cos(angle) * dist, -190, 190);
      const sz = THREE.MathUtils.clamp(this.player.position.z + Math.sin(angle) * dist, -190, 190);
      const district = this.world.getDistrictName(sx, sz);
      const typeKey = district.includes('GRAVEYARD')
        ? (Math.random() < 0.7 ? 'skeleton' : 'drone')
        : district.includes('FOREST')
          ? (Math.random() < 0.7 ? 'wolf' : 'drone')
          : 'bulldog';
      this.spawnEnemy(typeKey, sx, sz, null);
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.onKill(e);
        this.enemies.splice(i, 1);
        continue;
      }

      e.hpBack.lookAt(this.player.camera.position);

      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - scaledDt);
      }

      e.position.x += e.velocity.x * scaledDt;
      e.position.z += e.velocity.z * scaledDt;
      e.velocity.multiplyScalar(Math.max(0, 1 - scaledDt * 6));

      const toPlayer = this.player.position.clone().sub(e.position);
      const horizDist = Math.hypot(toPlayer.x, toPlayer.z);
      const flatDir = new THREE.Vector3(toPlayer.x, 0, toPlayer.z).normalize();

      if (e.stunTimer <= 0 && horizDist < 85) {
        e.mesh.rotation.y = Math.atan2(-flatDir.x, -flatDir.z);

        const desiredDist = e.typeKey === 'wolf' || e.typeKey === 'skeleton' ? 4.2 : e.typeKey === 'drone' ? 16 : 14;
        if (horizDist > desiredDist) {
          e.position.x += flatDir.x * e.cfg.speed * scaledDt;
          e.position.z += flatDir.z * e.cfg.speed * scaledDt;
        } else if (e.typeKey === 'drone') {
          const strafe = new THREE.Vector3(-flatDir.z, 0, flatDir.x);
          e.position.addScaledVector(strafe, e.cfg.speed * 0.55 * scaledDt);
        }

        // Necromancer Boss periodically summons Grave Skeleton minions!
        if (e.cfg.bossPattern === 'necromancer' && horizDist < 65) {
          e.summonTimer -= scaledDt;
          if (e.summonTimer <= 0) {
            e.summonTimer = 9.5;
            if (this.enemies.length < 24) {
              this.spawnEnemy('skeleton', e.position.x + 5, e.position.z + 3, e.missionTag);
              this.spawnEnemy('skeleton', e.position.x - 5, e.position.z - 3, e.missionTag);
            }
          }
        }

        e.fireTimer -= scaledDt;
        if (e.fireTimer <= 0 && horizDist <= e.cfg.range + 16) {
          e.fireTimer = e.cfg.fireRate;
          const shootOrigin = e.position.clone().add(new THREE.Vector3(0, e.typeKey === 'drone' ? 0 : 1.4 * e.cfg.scale, 0));
          const aimTarget = this.player.position.clone().add(new THREE.Vector3(0, 1.1, 0));
          const shotDir = aimTarget.sub(shootOrigin).normalize();

          if (e.cfg.isBoss) {
            e.burstPhase = (e.burstPhase + 1) % 3;
            const count = e.cfg.bossPattern === 'barrage' ? 5 : 3;
            const half = Math.floor(count / 2);
            if (e.burstPhase === 0) {
              for (let k = -half; k <= half; k++) {
                const fan = shotDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), k * 0.14);
                this._spawnEnemyShot(shootOrigin, fan, 38, e.cfg.damage, e.cfg.color);
              }
            } else {
              this._spawnEnemyShot(shootOrigin, shotDir, 44, e.cfg.damage, e.cfg.color);
            }
          } else {
            this._spawnEnemyShot(shootOrigin, shotDir, 35, e.cfg.damage, e.cfg.color);
          }
        }
      }

      if (e.cfg.flyHeight === 0) {
        this.world.resolveHorizontal(e.position, e.hitRadius * 0.75, e.position.y, 2.0 * e.cfg.scale);
        const floorY = this.world.getSurfaceHeightAt(e.position.x, e.position.z, e.position.y + 1.5, 1.2);
        e.position.y = THREE.MathUtils.lerp(e.position.y, floorY, Math.min(1, scaledDt * 12));
      } else {
        const floorY = this.world.getSurfaceHeightAt(e.position.x, e.position.z, 80);
        e.position.y = floorY + e.cfg.flyHeight + Math.sin(elapsed * 3.5 + i) * 0.45;
      }

      e.mesh.position.copy(e.position);
      e.hitCenter.copy(e.position).add(new THREE.Vector3(0, e.cfg.flyHeight > 0 ? 0 : 1.0 * e.cfg.scale, 0));
    }

    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const s = this.enemyShots[i];
      s.life -= scaledDt;
      s.pos.addScaledVector(s.vel, scaledDt);
      s.mesh.position.copy(s.pos);

      const playerCenter = this.player.position.clone().add(new THREE.Vector3(0, 1.0, 0));
      if (s.pos.distanceTo(playerCenter) < 1.05) {
        this.player.takeDamage(s.damage);
        this.scene.remove(s.mesh);
        this.enemyShots.splice(i, 1);
        continue;
      }

      if (s.life <= 0 || s.pos.y <= 0.1) {
        this.scene.remove(s.mesh);
        this.enemyShots.splice(i, 1);
      }
    }
  }
}
