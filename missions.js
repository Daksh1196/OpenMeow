import * as THREE from 'three';

export const MISSION_DEFS = [
  {
    id: 0,
    title: 'Whispering Forest Hunt',
    district: 'WHISPERING FOREST',
    pos: new THREE.Vector3(68, 0, -28),
    type: 'eliminate',
    summary: 'Slay 6 Dire Forest Wolves roaming near the eastern treeline.',
    reward: 150
  },
  {
    id: 1,
    title: 'BOSS: Grove Warden Titan',
    district: 'WHISPERING FOREST',
    pos: new THREE.Vector3(125, 0, -18),
    type: 'boss',
    summary: 'Defeat the Grove Warden Titan guarding the sunlit Forest Glade.',
    reward: 350
  },
  {
    id: 2,
    title: 'Cursed Graveyard Purge',
    district: 'CURSED GRAVEYARD',
    pos: new THREE.Vector3(-88, 0, 56),
    type: 'jammers',
    summary: 'Smash 3 Necro Totem Beacons inside the Graveyard.',
    reward: 250
  },
  {
    id: 3,
    title: 'BOSS: Graveyard Lich King',
    district: 'CURSED GRAVEYARD',
    pos: new THREE.Vector3(-96, 0, 78),
    type: 'boss',
    summary: 'Defeat the Graveyard Lich King & his undead skeleton guards.',
    reward: 500
  },
  {
    id: 4,
    title: 'BOSS: Dual Overlord Showdown',
    district: 'ANCIENT RUIN ARENA',
    pos: new THREE.Vector3(-125, 0, -125),
    type: 'boss',
    summary: 'Conquer Iron Siege Behemoth & Shadow Reaper Overlord in the Ruin Arena.',
    reward: 850
  }
];

class MissionProp {
  constructor(scene, world, kind, x, z) {
    this.scene = scene;
    this.kind = kind;
    this.alive = true;
    this.hp = 90;
    const y = world.getSurfaceHeightAt(x, z, 60);
    this.pos = new THREE.Vector3(x, y, z);

    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.pos);

    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.7, 2.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x453d54, metalness: 0.4, roughness: 0.5 })
    );
    spire.position.y = 1.4;
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.MeshBasicMaterial({ color: 0xb84dff })
    );
    beacon.position.y = 3.2;
    this.mesh.add(spire, beacon);
    this.spinPart = beacon;

    this.scene.add(this.mesh);
  }

  damage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.destroy();
    }
  }

  destroy() {
    this.alive = false;
    this.scene.remove(this.mesh);
  }
}

export class MissionManager {
  constructor(scene, world, enemyManager, player, sound, onEvent) {
    this.scene = scene;
    this.world = world;
    this.enemyManager = enemyManager;
    this.player = player;
    this.sound = sound;
    this.onEvent = onEvent;

    this.activeIndex = 0;
    this.completed = new Set();
    this.props = [];
    this.targetTotal = 1;
    this.progress = 0;
    this.transitionTimer = 0;
    this.waitingNext = false;

    this.enemyManager.spawnOpenWorldBosses();
    this.startMission(0);
  }

  _clearProps() {
    this.props.forEach((p) => {
      if (p.alive) p.destroy();
    });
    this.props = [];
  }

  startMission(index) {
    this.activeIndex = index % MISSION_DEFS.length;
    this.waitingNext = false;
    this.transitionTimer = 0;

    this.enemyManager.clearMissionTag('active');
    this._clearProps();

    const def = MISSION_DEFS[this.activeIndex];
    this.world.setMissionBeacon(def.pos, true);
    this.progress = 0;

    if (def.id === 0) {
      const offsets = [[-8, -10], [10, -8], [-12, 10], [12, 12], [0, -14], [6, 16]];
      offsets.forEach(([ox, oz]) => {
        this.enemyManager.spawnEnemy('wolf', def.pos.x + ox, def.pos.z + oz, 'active');
      });
      this.targetTotal = offsets.length;
    } else if (def.id === 1) {
      // Remove duplicate roam boss in Forest Glade before spawning mission boss
      for (let i = this.enemyManager.enemies.length - 1; i >= 0; i--) {
        if (this.enemyManager.enemies[i].typeKey === 'forestBoss') {
          this.enemyManager.enemies[i].destroy();
          this.enemyManager.enemies.splice(i, 1);
        }
      }
      this.enemyManager.spawnEnemy('forestBoss', def.pos.x, def.pos.z, 'active');
      this.enemyManager.spawnEnemy('wolf', def.pos.x - 12, def.pos.z + 8, 'active');
      this.enemyManager.spawnEnemy('wolf', def.pos.x + 12, def.pos.z - 8, 'active');
      this.targetTotal = 1;
    } else if (def.id === 2) {
      const totems = [[-72, 46], [-104, 46], [-88, 66]];
      totems.forEach(([tx, tz]) => {
        this.props.push(new MissionProp(this.scene, this.world, 'jammer', tx, tz));
      });
      this.enemyManager.spawnEnemy('skeleton', -78, 54, 'active');
      this.enemyManager.spawnEnemy('skeleton', -98, 54, 'active');
      this.enemyManager.spawnEnemy('drone', -88, 42, 'active');
      this.targetTotal = totems.length;
    } else if (def.id === 3) {
      for (let i = this.enemyManager.enemies.length - 1; i >= 0; i--) {
        if (this.enemyManager.enemies[i].typeKey === 'graveBoss') {
          this.enemyManager.enemies[i].destroy();
          this.enemyManager.enemies.splice(i, 1);
        }
      }
      this.enemyManager.spawnEnemy('graveBoss', def.pos.x, def.pos.z, 'active');
      this.enemyManager.spawnEnemy('skeleton', def.pos.x - 10, def.pos.z + 8, 'active');
      this.enemyManager.spawnEnemy('skeleton', def.pos.x + 10, def.pos.z - 8, 'active');
      this.targetTotal = 1;
    } else {
      this.enemyManager.spawnEnemy('citadelBoss', def.pos.x - 10, def.pos.z, 'active');
      this.enemyManager.spawnEnemy('reaperBoss', def.pos.x + 10, def.pos.z, 'active');
      this.targetTotal = 2;
    }

    this.onEvent('toast', `Mission Started: ${def.title}`);
  }

  spawnBossNearPlayer(bossType) {
    const yaw = this.player.yaw;
    const sx = this.player.position.x - Math.sin(yaw) * 24;
    const sz = this.player.position.z - Math.cos(yaw) * 24;
    const boss = this.enemyManager.spawnEnemy(bossType, sx, sz, 'summoned');
    this.onEvent('toast', `SUMMONED: ${boss.cfg.name}!`);
  }

  getObjectiveText() {
    const def = MISSION_DEFS[this.activeIndex];
    if (this.waitingNext) {
      return `Completed! Next mission starting...`;
    }
    if (def.type === 'jammers') {
      return `Destroy Necro Totems (${this.progress}/${this.targetTotal})`;
    }
    if (def.type === 'boss') {
      return `Defeat Boss Target (${this.progress}/${this.targetTotal})`;
    }
    return `Eliminate Hostiles (${this.progress}/${this.targetTotal})`;
  }

  _completeCurrent() {
    if (this.waitingNext) return;
    const def = MISSION_DEFS[this.activeIndex];
    this.completed.add(def.id);
    this.player.coins += def.reward;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 50);
    this.player.shield = this.player.maxShield;
    this.sound.playMissionComplete();
    this.onEvent('toast', `MISSION COMPLETE! +${def.reward} Gold`);
    this.waitingNext = true;
    this.transitionTimer = 3.2;
  }

  update(dt, elapsed) {
    if (this.waitingNext) {
      this.transitionTimer -= dt;
      if (this.transitionTimer <= 0) {
        this.startMission((this.activeIndex + 1) % MISSION_DEFS.length);
      }
      return;
    }

    const def = MISSION_DEFS[this.activeIndex];

    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (!p.alive) continue;
      if (p.spinPart) {
        p.spinPart.rotation.y = elapsed * 2.4;
      }
    }

    if (def.type === 'jammers') {
      const remaining = this.props.filter((p) => p.alive).length;
      this.progress = this.targetTotal - remaining;
      if (remaining === 0) {
        this._completeCurrent();
      }
    } else if (def.type === 'boss') {
      const bossesAlive = this.enemyManager.enemies.filter((e) => e.alive && e.missionTag === 'active' && e.cfg.isBoss).length;
      this.progress = Math.max(0, this.targetTotal - bossesAlive);
      if (bossesAlive === 0) {
        this._completeCurrent();
      }
    } else {
      const remaining = this.enemyManager.enemies.filter((e) => e.alive && e.missionTag === 'active').length;
      this.progress = this.targetTotal - remaining;
      if (remaining === 0) {
        this._completeCurrent();
      }
    }
  }
}
