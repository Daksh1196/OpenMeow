import * as THREE from 'three';

export const WEAPON_DEFS = [
  {
    id: 'sword',
    name: 'TITAN EDGE SWORD',
    short: 'SWORD',
    isMelee: true,
    auto: false,
    fireRate: 0.28,
    damage: 65,
    stabDamage: 120,
    magSize: 100,
    reserveMax: 100,
    reloadTime: 0.5,
    color: 0x38d9ff,
    recoil: 0.03
  },
  {
    id: 'pulse',
    name: 'VANGUARD PULSE RIFLE',
    short: 'PULSE',
    auto: true,
    fireRate: 0.1,
    damage: 24,
    pellets: 1,
    spread: 0.014,
    magSize: 36,
    reserveMax: 240,
    reloadTime: 1.25,
    mode: 'projectile',
    speed: 128,
    color: 0x00d9ff,
    recoil: 0.045
  },
  {
    id: 'scatter',
    name: 'IRONCLAD SCATTERGUN',
    short: 'SHOTGUN',
    auto: false,
    fireRate: 0.55,
    damage: 17,
    pellets: 8,
    spread: 0.075,
    magSize: 8,
    reserveMax: 64,
    reloadTime: 1.5,
    mode: 'projectile',
    speed: 112,
    color: 0xff477e,
    recoil: 0.14
  },
  {
    id: 'rail',
    name: 'TEMPEST RAIL-SNIPER',
    short: 'RAIL',
    auto: false,
    fireRate: 0.85,
    damage: 105,
    pellets: 1,
    spread: 0.002,
    magSize: 5,
    reserveMax: 35,
    reloadTime: 1.7,
    mode: 'hitscan',
    speed: 0,
    color: 0xffb703,
    recoil: 0.17
  },
  {
    id: 'rpg',
    name: 'INFERNO PLASMA RPG',
    short: 'RPG',
    auto: false,
    fireRate: 1.0,
    damage: 155,
    pellets: 1,
    spread: 0.006,
    magSize: 4,
    reserveMax: 24,
    reloadTime: 1.9,
    mode: 'rocket',
    speed: 65,
    splashRadius: 10.0,
    color: 0xff5400,
    recoil: 0.2
  }
];

function buildSwordModel() {
  const g = new THREE.Group();
  const hiltMat = new THREE.MeshStandardMaterial({ color: 0x222a38, metalness: 0.75, roughness: 0.3 });
  const guardMat = new THREE.MeshStandardMaterial({ color: 0xf4c44e, metalness: 0.7, roughness: 0.25 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xdbe9ff, metalness: 0.85, roughness: 0.15 });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0x38d9ff });

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.22, 8), hiltMat);
  grip.position.set(0, -0.05, 0);
  g.add(grip);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.06), guardMat);
  guard.position.set(0, 0.07, 0);
  g.add(guard);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.82, 0.022), bladeMat);
  blade.position.set(0, 0.5, 0);
  g.add(blade);

  const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.012), edgeMat);
  edgeGlow.position.set(0, 0.5, -0.014);
  g.add(edgeGlow);

  // Angle forward naturally in hand
  g.rotation.x = -0.78;
  g.rotation.z = 0.15;
  g.userData.edgeGlow = edgeGlow;
  return g;
}

function buildGunModel(def) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1d2536, metalness: 0.7, roughness: 0.3 });
  const accentMat = new THREE.MeshBasicMaterial({ color: def.color });

  const length = def.id === 'rail' ? 0.95 : def.id === 'rpg' ? 0.85 : 0.65;
  const height = def.id === 'rpg' ? 0.18 : 0.13;
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.11, height, length), bodyMat);
  barrel.position.set(0, 0, -length * 0.4);
  g.add(barrel);

  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.035, length * 0.75), accentMat);
  glowStrip.position.set(0, height * 0.35, -length * 0.42);
  g.add(glowStrip);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.11), bodyMat);
  grip.position.set(0, -0.12, -0.08);
  grip.rotation.x = 0.25;
  g.add(grip);

  return g;
}

export class WeaponSystem {
  constructor(scene, player, world, sound, onHitCallback, onEvent) {
    this.scene = scene;
    this.player = player;
    this.world = world;
    this.sound = sound;
    this.onHitCallback = onHitCallback;
    this.onEvent = onEvent || (() => {});

    this.activeIndex = 0; // Start with Cyber Broadsword in FPV!
    this.states = WEAPON_DEFS.map((d) => ({
      mag: d.magSize,
      reserve: d.reserveMax
    }));

    this.cooldown = 0;
    this.reloadTimer = 0;
    this.reloading = false;
    this.triggerHeld = false;
    this.shotRequested = false;
    this.swordCombo = 0;

    this.projectiles = [];
    this.beams = [];
    this.explosions = [];
    this.slashArcs = [];

    this.tpsModels = WEAPON_DEFS.map((d) => (d.isMelee ? buildSwordModel() : buildGunModel(d)));
    this.fpsModels = WEAPON_DEFS.map((d) => (d.isMelee ? buildSwordModel() : buildGunModel(d)));
    this.tpsModels.forEach((m, idx) => {
      m.visible = idx === 0;
      this.player.tpsWeaponMount.add(m);
    });
    this.fpsModels.forEach((m, idx) => {
      m.visible = idx === 0;
      this.player.fpsRig.add(m);
    });
  }

  getActiveDef() {
    return WEAPON_DEFS[this.activeIndex];
  }

  getActiveState() {
    return this.states[this.activeIndex];
  }

  isSwordEquipped() {
    return this.getActiveDef().id === 'sword';
  }

  switchWeapon(index) {
    if (index < 0 || index >= WEAPON_DEFS.length || index === this.activeIndex) return;
    this.reloading = false;
    this.reloadTimer = 0;
    this.tpsModels[this.activeIndex].visible = false;
    this.fpsModels[this.activeIndex].visible = false;
    this.activeIndex = index;
    this.tpsModels[index].visible = true;
    this.fpsModels[index].visible = true;
  }

  refillAll() {
    WEAPON_DEFS.forEach((d, idx) => {
      this.states[idx].mag = d.magSize;
      this.states[idx].reserve = d.reserveMax;
    });
  }

  startReloadOrRage() {
    if (this.isSwordEquipped()) {
      this.activateRageEdge();
      return;
    }
    const def = this.getActiveDef();
    const st = this.getActiveState();
    if (this.reloading || st.mag >= def.magSize || st.reserve <= 0) return;
    this.reloading = true;
    this.reloadTimer = def.reloadTime;
    this.sound.playReload();
  }

  activateRageEdge() {
    if (this.player.rageTimer > 0) return;
    if (this.player.rage < 30) {
      this.onEvent('toast', 'Need 30 Rage! Land Sword slashes to charge.');
      return;
    }
    this.player.rage = Math.max(0, this.player.rage - 30);
    this.player.rageTimer = 7.0;
    this.sound.playRageIgnite();
    this.onEvent('toast', 'RAGE EDGE ACTIVATED! (+65% Sword Dmg & Energy Waves)');
  }

  setTrigger(held) {
    if (held && !this.triggerHeld) {
      this.shotRequested = true;
    }
    this.triggerHeld = held;
  }

  performSwordStab(enemies, missionProps) {
    if (!this.isSwordEquipped() || this.cooldown > 0) return;
    const def = this.getActiveDef();
    this.cooldown = 0.48;
    this.sound.playSwordStab();
    this.player.triggerSwordAnim('stab');

    const { origin, dir } = this.player.getAimOriginAndDir();
    const flatDir = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    this.player.startDash(flatDir, 24, 0.14);

    // Thrust beam & shock ring
    const tip = origin.clone().addScaledVector(dir, 5.8);
    this.spawnBeam(origin.clone().add(new THREE.Vector3(0, -0.15, 0)), tip, 0xffb703, 0.18);

    const rageMult = this.player.rageTimer > 0 ? 1.65 : 1.0;
    const dmg = def.stabDamage * rageMult;

    let hitAny = false;
    enemies.forEach((e) => {
      if (!e.alive) return;
      const toE = e.hitCenter.clone().sub(origin);
      const proj = toE.dot(dir);
      if (proj > 0 && proj <= 6.2) {
        const closest = origin.clone().addScaledVector(dir, proj);
        if (closest.distanceTo(e.hitCenter) <= e.hitRadius + 1.35) {
          hitAny = true;
          this.player.rage = Math.min(this.player.maxRage, this.player.rage + 18);
          const push = flatDir.clone().multiplyScalar(10);
          e.applyKnockbackAndStun(push, 0.8);
          const killed = e.takeDamage(dmg);
          this.sound.playHit(killed);
          this.onHitCallback(killed, e);
        }
      }
    });

    missionProps.forEach((p) => {
      if (p.alive && p.kind === 'jammer' && p.pos.distanceTo(this.player.position) <= 6.2) {
        p.damage(dmg);
        hitAny = true;
      }
    });

    if (hitAny) this.onEvent('toast', 'PIERCING STAB!');
  }

  _performSwordSlash(enemies, missionProps) {
    const def = this.getActiveDef();
    this.cooldown = def.fireRate;
    this.sound.playShot('sword');
    this.swordCombo = (this.swordCombo + 1) % 3;
    this.player.triggerSwordAnim('slash', this.swordCombo);

    const { origin, dir } = this.player.getAimOriginAndDir();
    const rageActive = this.player.rageTimer > 0;
    const rageMult = rageActive ? 1.65 : 1.0;
    const arcColor = rageActive ? 0xff4500 : 0x38d9ff;

    // 3D Crescent Slash Arc mesh
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.09, 6, 20, Math.PI * 0.85),
      new THREE.MeshBasicMaterial({ color: arcColor, transparent: true, opacity: 0.92 })
    );
    arc.position.copy(this.player.position).add(new THREE.Vector3(0, 1.3, 0)).addScaledVector(dir, 1.6);
    arc.rotation.y = this.player.yaw;
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = this.swordCombo % 2 === 0 ? 0.35 : -0.35;
    this.scene.add(arc);
    this.slashArcs.push({ mesh: arc, life: 0.18, maxLife: 0.18 });

    // Wide cone melee hit detection
    const dmg = def.damage * rageMult;
    enemies.forEach((e) => {
      if (!e.alive) return;
      const toE = e.hitCenter.clone().sub(origin);
      const dist = toE.length();
      if (dist <= 5.2 + e.hitRadius) {
        const dot = toE.clone().normalize().dot(dir);
        if (dot >= 0.25) {
          this.player.rage = Math.min(this.player.maxRage, this.player.rage + 14);
          const killed = e.takeDamage(dmg);
          this.sound.playHit(killed);
          this.onHitCallback(killed, e);
        }
      }
    });

    missionProps.forEach((p) => {
      if (p.alive && p.kind === 'jammer' && p.pos.distanceTo(this.player.position) <= 5.5) {
        p.damage(dmg);
      }
    });

    // If Rage Edge is active, launch flying Crescent Rage Wave projectile!
    if (rageActive) {
      const waveMesh = new THREE.Mesh(
        new THREE.TorusGeometry(1.1, 0.12, 6, 16, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0xffb703 })
      );
      const startPos = origin.clone().addScaledVector(dir, 1.3);
      waveMesh.position.copy(startPos);
      waveMesh.lookAt(startPos.clone().add(dir));
      this.scene.add(waveMesh);
      this.projectiles.push({
        mesh: waveMesh,
        pos: startPos,
        vel: dir.clone().multiplyScalar(58),
        damage: 55,
        mode: 'projectile',
        splashRadius: 0,
        color: 0xffb703,
        life: 0.9
      });
    }
  }

  _fire(enemies, missionProps) {
    const def = this.getActiveDef();
    if (def.isMelee) {
      this._performSwordSlash(enemies, missionProps);
      return;
    }

    const st = this.getActiveState();
    if (st.mag <= 0) {
      this.startReloadOrRage();
      return;
    }

    st.mag -= 1;
    this.cooldown = def.fireRate;
    this.sound.playShot(def.id);
    this.player.addRecoil(def.recoil);

    const { origin, dir } = this.player.getAimOriginAndDir();
    const muzzleOrigin = this.player.cameraMode === 'fps'
      ? origin.clone().addScaledVector(dir, 0.7).add(new THREE.Vector3(0, -0.1, 0))
      : this.player.position.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(dir, 0.9);

    if (def.mode === 'hitscan') {
      this._fireHitscan(origin, dir, muzzleOrigin, def, enemies, missionProps);
    } else {
      const worldAim = this.world.raycastPoint(origin, dir, 140);
      let aimDist = worldAim.distance;
      enemies.forEach((e) => {
        if (!e.alive) return;
        const proj = e.hitCenter.clone().sub(origin).dot(dir);
        if (proj > 1.5 && proj < aimDist) {
          const closest = origin.clone().addScaledVector(dir, proj);
          if (closest.distanceTo(e.hitCenter) <= e.hitRadius + 0.5) {
            aimDist = proj;
          }
        }
      });
      const aimTarget = origin.clone().addScaledVector(dir, aimDist);
      const baseShotDir = aimTarget.sub(muzzleOrigin).normalize();

      for (let i = 0; i < def.pellets; i++) {
        const shotDir = baseShotDir.clone();
        shotDir.x += (Math.random() - 0.5) * def.spread;
        shotDir.y += (Math.random() - 0.5) * def.spread;
        shotDir.z += (Math.random() - 0.5) * def.spread;
        shotDir.normalize();

        const mesh = new THREE.Mesh(
          def.mode === 'rocket'
            ? new THREE.SphereGeometry(0.24, 8, 8)
            : new THREE.BoxGeometry(0.12, 0.12, 0.55),
          new THREE.MeshBasicMaterial({ color: def.color })
        );
        mesh.position.copy(muzzleOrigin);
        mesh.lookAt(muzzleOrigin.clone().add(shotDir));
        this.scene.add(mesh);

        this.projectiles.push({
          mesh,
          pos: muzzleOrigin.clone(),
          vel: shotDir.multiplyScalar(def.speed),
          damage: def.damage,
          mode: def.mode,
          splashRadius: def.splashRadius || 0,
          color: def.color,
          life: 2.2
        });
      }
    }

    if (st.mag === 0 && st.reserve > 0) {
      this.startReloadOrRage();
    }
  }

  _fireHitscan(aimOrigin, aimDir, muzzleOrigin, def, enemies, missionProps) {
    const worldHit = this.world.raycastPoint(aimOrigin, aimDir, 180);
    let bestDist = worldHit.distance;
    let bestTarget = null;
    let bestType = null;

    enemies.forEach((enemy) => {
      if (!enemy.alive) return;
      const toEnemy = enemy.hitCenter.clone().sub(aimOrigin);
      const proj = toEnemy.dot(aimDir);
      if (proj <= 0 || proj > bestDist) return;
      const closest = aimOrigin.clone().addScaledVector(aimDir, proj);
      if (closest.distanceTo(enemy.hitCenter) <= enemy.hitRadius + 0.35) {
        bestDist = proj;
        bestTarget = enemy;
        bestType = 'enemy';
      }
    });

    missionProps.forEach((prop) => {
      if (!prop.alive || prop.kind !== 'jammer') return;
      const toProp = prop.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(aimOrigin);
      const proj = toProp.dot(aimDir);
      if (proj <= 0 || proj > bestDist) return;
      const closest = aimOrigin.clone().addScaledVector(aimDir, proj);
      if (closest.distanceTo(prop.pos.clone().add(new THREE.Vector3(0, 1.2, 0))) <= 1.6) {
        bestDist = proj;
        bestTarget = prop;
        bestType = 'prop';
      }
    });

    const endPoint = aimOrigin.clone().addScaledVector(aimDir, bestDist);
    this.spawnBeam(muzzleOrigin, endPoint, def.color, 0.25);

    if (bestTarget && bestType === 'enemy') {
      const killed = bestTarget.takeDamage(def.damage);
      this.sound.playHit(killed);
      this.onHitCallback(killed, bestTarget);
    } else if (bestTarget && bestType === 'prop') {
      bestTarget.damage(def.damage);
      this.sound.playHit(!bestTarget.alive);
      this.onHitCallback(!bestTarget.alive, null);
    }
  }

  spawnBeam(start, end, color, duration = 0.2) {
    const dist = start.distanceTo(end);
    const geo = new THREE.CylinderGeometry(0.06, 0.06, dist, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.beams.push({ mesh, life: duration, maxLife: duration });
  }

  spawnExplosion(center, radius, damage, color, enemies, missionProps) {
    this.sound.playExplosion();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 12),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78, wireframe: true })
    );
    sphere.position.copy(center);
    this.scene.add(sphere);
    this.explosions.push({ mesh: sphere, radius, life: 0.35, maxLife: 0.35 });

    enemies.forEach((e) => {
      if (!e.alive) return;
      const d = e.hitCenter.distanceTo(center);
      if (d <= radius) {
        const falloff = 1 - (d / radius) * 0.5;
        const killed = e.takeDamage(damage * falloff);
        this.onHitCallback(killed, e);
      }
    });

    missionProps.forEach((p) => {
      if (!p.alive || p.kind !== 'jammer') return;
      if (p.pos.distanceTo(center) <= radius + 1.5) {
        p.damage(damage);
      }
    });
  }

  update(dt, enemies, missionProps) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    // Update sword edge glow color during Rage Edge
    const rageCol = this.player.rageTimer > 0 ? 0xff4500 : 0x38d9ff;
    if (this.fpsModels[0].userData.edgeGlow) {
      this.fpsModels[0].userData.edgeGlow.material.color.setHex(rageCol);
    }
    if (this.tpsModels[0].userData.edgeGlow) {
      this.tpsModels[0].userData.edgeGlow.material.color.setHex(rageCol);
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const def = this.getActiveDef();
        const st = this.getActiveState();
        const needed = def.magSize - st.mag;
        const load = Math.min(needed, st.reserve);
        st.mag += load;
        st.reserve -= load;
        this.reloading = false;
      }
    } else {
      const def = this.getActiveDef();
      const wantsFire = def.auto ? this.triggerHeld : this.shotRequested;
      if (wantsFire && this.cooldown <= 0) {
        this._fire(enemies, missionProps);
      }
    }
    this.shotRequested = false;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      const step = pr.vel.clone().multiplyScalar(dt);
      const nextPos = pr.pos.clone().add(step);

      let hitPoint = null;
      let hitEnemy = null;
      let hitProp = null;

      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j];
        if (!e.alive) continue;
        if (nextPos.distanceTo(e.hitCenter) <= e.hitRadius + 0.45) {
          hitEnemy = e;
          hitPoint = nextPos;
          break;
        }
      }

      if (!hitEnemy) {
        for (let j = 0; j < missionProps.length; j++) {
          const p = missionProps[j];
          if (!p.alive || p.kind !== 'jammer') continue;
          if (nextPos.distanceTo(p.pos.clone().add(new THREE.Vector3(0, 1.2, 0))) <= 1.65) {
            hitProp = p;
            hitPoint = nextPos;
            break;
          }
        }
      }

      if (!hitEnemy && !hitProp) {
        const dir = step.clone().normalize();
        const segLen = step.length();
        const worldCheck = this.world.raycastPoint(pr.pos, dir, Math.max(0.5, segLen));
        if (worldCheck.hit || nextPos.y <= 0.1) {
          hitPoint = worldCheck.point;
        }
      }

      if (hitPoint || pr.life <= 0) {
        if (pr.mode === 'rocket' && hitPoint) {
          this.spawnExplosion(hitPoint, pr.splashRadius, pr.damage, pr.color, enemies, missionProps);
        } else if (hitEnemy) {
          const killed = hitEnemy.takeDamage(pr.damage);
          this.sound.playHit(killed);
          this.onHitCallback(killed, hitEnemy);
        } else if (hitProp) {
          hitProp.damage(pr.damage);
          this.sound.playHit(!hitProp.alive);
        }
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      } else {
        pr.pos.copy(nextPos);
        pr.mesh.position.copy(nextPos);
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.beams.splice(i, 1);
      } else {
        b.mesh.material.opacity = b.life / b.maxLife;
      }
    }

    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      const s = this.slashArcs[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.slashArcs.splice(i, 1);
      } else {
        const p = 1 - s.life / s.maxLife;
        s.mesh.scale.setScalar(1 + p * 0.55);
        s.mesh.material.opacity = 1 - p;
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      if (ex.life <= 0) {
        this.scene.remove(ex.mesh);
        this.explosions.splice(i, 1);
      } else {
        const p = 1 - ex.life / ex.maxLife;
        ex.mesh.scale.setScalar(1 + p * ex.radius);
        ex.mesh.material.opacity = (1 - p) * 0.78;
      }
    }
  }
}
