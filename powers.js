import * as THREE from 'three';

export const POWER_DEFS = [
  { id: 'sonic', key: 'Q', name: 'SHOCK SLAM', cooldown: 6.0, energyCost: 22 },
  { id: 'dash', key: 'E', name: 'SWORD DASH', cooldown: 3.0, energyCost: 15 },
  { id: 'orbital', key: 'F', name: 'SKY STRIKE', cooldown: 9.0, energyCost: 35 },
  { id: 'reflex', key: 'G', name: 'BATTLE REFLEX', cooldown: 12.0, energyCost: 30 }
];

export class PowerSystem {
  constructor(scene, player, world, weapons, sound, onEvent) {
    this.scene = scene;
    this.player = player;
    this.world = world;
    this.weapons = weapons;
    this.sound = sound;
    this.onEvent = onEvent;

    this.cooldowns = [0, 0, 0, 0];
    this.reflexTimer = 0;
    this.timeScale = 1.0;

    this.effects = [];
  }

  _canUse(idx) {
    const def = POWER_DEFS[idx];
    if (this.cooldowns[idx] > 0) return false;
    if (this.player.energy < def.energyCost) {
      this.onEvent('toast', 'Low Stamina Energy!');
      return false;
    }
    this.player.energy -= def.energyCost;
    this.cooldowns[idx] = def.cooldown;
    return true;
  }

  triggerPower(idx, enemies, missionProps) {
    if (!this._canUse(idx)) return;
    if (idx === 0) this._castShockSlam(enemies, missionProps);
    if (idx === 1) this._castBladeDash(enemies, missionProps);
    if (idx === 2) this._castSkyStrike(enemies, missionProps);
    if (idx === 3) this._castBattleReflex();
  }

  _castShockSlam(enemies, missionProps) {
    this.sound.playPower('sonic');
    this.onEvent('toast', 'SHOCKWAVE SLAM!');

    const origin = this.player.position.clone().add(new THREE.Vector3(0, 1.0, 0));
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.18, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(origin);
    this.scene.add(ring);
    this.effects.push({ mesh: ring, type: 'ring', life: 0.45, maxLife: 0.45, maxRadius: 16 });

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.15, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.85 })
    );
    ring2.rotation.x = Math.PI / 2;
    ring2.position.copy(origin).add(new THREE.Vector3(0, 0.3, 0));
    this.scene.add(ring2);
    this.effects.push({ mesh: ring2, type: 'ring', life: 0.52, maxLife: 0.52, maxRadius: 14 });

    enemies.forEach((e) => {
      if (!e.alive) return;
      const delta = e.position.clone().sub(this.player.position);
      const dist = delta.length();
      if (dist <= 16.5) {
        const push = delta.setY(0).normalize().multiplyScalar(14);
        e.applyKnockbackAndStun(push, 2.5);
        const killed = e.takeDamage(68);
        this.onEvent('hit', { killed, enemy: e });
      }
    });

    missionProps.forEach((p) => {
      if (p.alive && p.kind === 'jammer' && p.pos.distanceTo(this.player.position) <= 16) {
        p.damage(70);
      }
    });
  }

  _castBladeDash(enemies, missionProps) {
    this.sound.playPower('dash');
    const dir = new THREE.Vector3(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw)).normalize();
    const swordOut = this.weapons.isSwordEquipped();
    this.player.startDash(dir, swordOut ? 66 : 58, 0.22);
    if (swordOut) {
      this.player.triggerSwordAnim('stab');
      this.onEvent('toast', 'SWORD DASH SLICE!');
    }

    const color = swordOut ? 0xffb703 : 0x38d9ff;
    for (let i = 0; i < 4; i++) {
      const ghost = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 1.4, 0.45),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, wireframe: true })
      );
      ghost.position.copy(this.player.position).add(new THREE.Vector3(0, 1.0, 0)).addScaledVector(dir, i * 2.6);
      this.scene.add(ghost);
      this.effects.push({ mesh: ghost, type: 'fade', life: 0.35 + i * 0.05, maxLife: 0.45 });
    }

    const dashDmg = swordOut ? 95 : 50;
    const end = this.player.position.clone().addScaledVector(dir, 14);
    enemies.forEach((e) => {
      if (!e.alive) return;
      const dStart = e.position.distanceTo(this.player.position);
      const dEnd = e.position.distanceTo(end);
      if (dStart < 10 || dEnd < 9) {
        if (swordOut) this.player.rage = Math.min(this.player.maxRage, this.player.rage + 16);
        const killed = e.takeDamage(dashDmg);
        this.onEvent('hit', { killed, enemy: e });
      }
    });

    missionProps.forEach((p) => {
      if (p.alive && p.kind === 'jammer' && p.pos.distanceTo(end) <= 8) {
        p.damage(dashDmg);
      }
    });
  }

  _castSkyStrike(enemies, missionProps) {
    this.sound.playPower('orbital');
    this.onEvent('toast', 'SKY LIGHTNING BARRAGE!');

    const { origin, dir } = this.player.getAimOriginAndDir();
    const targetHit = this.world.raycastPoint(origin, dir, 90);
    const center = targetHit.point.clone();

    let bestE = null;
    let bestD = 16;
    enemies.forEach((e) => {
      if (!e.alive) return;
      const d = e.position.distanceTo(center);
      if (d < bestD) {
        bestD = d;
        bestE = e;
      }
    });
    if (bestE) center.copy(bestE.position);

    const offsets = [
      [0, 0],
      [4.2, 2.5],
      [-4.2, 2.5],
      [2.8, -4.0],
      [-2.8, -4.0]
    ];

    offsets.forEach(([ox, oz], idx) => {
      const strikePos = new THREE.Vector3(center.x + ox, 0, center.z + oz);
      strikePos.y = this.world.getSurfaceHeightAt(strikePos.x, strikePos.z, 60);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 1.1, 48, 12),
        new THREE.MeshBasicMaterial({
          color: idx === 0 ? 0xffb703 : 0x38d9ff,
          transparent: true,
          opacity: 0.85
        })
      );
      pillar.position.set(strikePos.x, strikePos.y + 24, strikePos.z);
      this.scene.add(pillar);
      this.effects.push({ mesh: pillar, type: 'fade', life: 0.55, maxLife: 0.55 });

      this.weapons.spawnExplosion(
        strikePos.clone().add(new THREE.Vector3(0, 1.0, 0)),
        7.5,
        90,
        0xffb703,
        enemies,
        missionProps
      );
    });
  }

  _castBattleReflex() {
    this.sound.playPower('reflex');
    this.reflexTimer = 5.5;
    this.player.shieldDomeActive = true;
    this.player.shield = Math.min(this.player.maxShield, this.player.shield + 40);
    this.onEvent('toast', 'BATTLE REFLEX: Time Slow + Kinetic Shield!');
  }

  update(dt) {
    for (let i = 0; i < this.cooldowns.length; i++) {
      if (this.cooldowns[i] > 0) {
        this.cooldowns[i] = Math.max(0, this.cooldowns[i] - dt);
      }
    }

    if (this.reflexTimer > 0) {
      this.reflexTimer = Math.max(0, this.reflexTimer - dt);
      this.timeScale = 0.35;
      if (this.reflexTimer === 0) {
        this.player.shieldDomeActive = false;
      }
    } else {
      this.timeScale = 1.0;
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.scene.remove(fx.mesh);
        this.effects.splice(i, 1);
      } else {
        const p = 1 - fx.life / fx.maxLife;
        if (fx.type === 'ring') {
          fx.mesh.scale.setScalar(1 + p * fx.maxRadius);
          fx.mesh.material.opacity = (1 - p) * 0.9;
        } else {
          fx.mesh.material.opacity = (1 - p) * 0.75;
        }
      }
    }
  }
}
