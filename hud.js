import { MISSION_DEFS } from './missions.js';
import { POWER_DEFS } from './powers.js';

export class HUD {
  constructor() {
    this.elHud = document.getElementById('hud');
    this.hpFill = document.getElementById('hp-fill');
    this.hpText = document.getElementById('hp-text');
    this.shieldFill = document.getElementById('shield-fill');
    this.shieldText = document.getElementById('shield-text');
    this.energyFill = document.getElementById('energy-fill');
    this.energyText = document.getElementById('energy-text');
    this.rageFill = document.getElementById('rage-fill');
    this.rageText = document.getElementById('rage-text');

    this.coinsEl = document.getElementById('hud-coins');
    this.killsEl = document.getElementById('hud-kills');
    this.camBadge = document.getElementById('hud-cam-badge');
    this.districtEl = document.getElementById('hud-district');

    this.missionTitle = document.getElementById('hud-mission-title');
    this.missionObj = document.getElementById('hud-mission-obj');
    this.missionDist = document.getElementById('hud-mission-dist');

    this.bossWrap = document.getElementById('boss-bar-wrap');
    this.bossName = document.getElementById('boss-name');
    this.bossFill = document.getElementById('boss-fill');

    this.weaponName = document.getElementById('weapon-name');
    this.ammoMag = document.getElementById('ammo-mag');
    this.ammoReserve = document.getElementById('ammo-reserve');
    this.swordTips = document.getElementById('sword-tips');
    this.ammoNumsWrap = document.getElementById('ammo-nums-wrap');
    this.reloadWrap = document.getElementById('reload-bar-wrap');
    this.reloadFill = document.getElementById('reload-bar-fill');
    this.promptBanner = document.getElementById('prompt-banner');

    this.weaponSlots = Array.from(document.querySelectorAll('.w-slot'));
    this.powerSlots = POWER_DEFS.map((_, i) => ({
      slot: document.querySelector(`.power-slot[data-power="${i}"]`),
      cd: document.getElementById(`cd-${i}`)
    }));

    this.damageVig = document.getElementById('damage-vignette');
    this.timeSlowVig = document.getElementById('timeslow-vignette');
    this.dashLines = document.getElementById('dash-lines');
    this.hitmarker = document.getElementById('hitmarker');
    this.toastFeed = document.getElementById('toast-feed');

    this.minimap = document.getElementById('minimap');
    this.mapCtx = this.minimap.getContext('2d');
    this.hitTimer = 0;
  }

  show(flag) {
    this.elHud.classList.toggle('hidden', !flag);
  }

  flashHitmarker() {
    this.hitTimer = 0.14;
    this.hitmarker.classList.add('active');
  }

  pushToast(text) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    this.toastFeed.prepend(el);
    while (this.toastFeed.children.length > 4) {
      this.toastFeed.lastElementChild.remove();
    }
    setTimeout(() => {
      el.remove();
    }, 3400);
  }

  renderMissionMenu(missions, completedSet, activeIndex, onSelect) {
    const container = document.getElementById('mission-select-list');
    container.innerHTML = '';
    missions.forEach((m, idx) => {
      const item = document.createElement('div');
      const isDone = completedSet.has(m.id);
      item.className = `mission-item ${idx === activeIndex ? 'active' : ''} ${isDone ? 'done' : ''}`;
      item.innerHTML = `
        <div>
          <div style="font-weight:800;font-size:13px;">${idx + 1}. ${m.title}</div>
          <div style="font-size:11px;color:#b8c7e0;">${m.district} — ${m.summary}</div>
        </div>
        <span class="m-status">${idx === activeIndex ? 'ACTIVE' : isDone ? 'DONE' : 'PLAY'}</span>
      `;
      item.addEventListener('click', () => onSelect(idx));
      container.appendChild(item);
    });
  }

  _drawMinimap(player, world, enemies, missionPos) {
    const ctx = this.mapCtx;
    const w = this.minimap.width;
    const h = this.minimap.height;
    const scale = 0.55;
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.fillStyle = '#18241d';
    ctx.fillRect(0, 0, w, h);

    const px = player.position.x;
    const pz = player.position.z;

    const toMap = (wx, wz) => ({
      x: cx + (wx - px) * scale,
      y: cy + (wz - pz) * scale
    });

    // Graveyard ground tint on minimap
    const gStart = toMap(-222, -155);
    ctx.fillStyle = '#2b2d36';
    ctx.fillRect(gStart.x, gStart.y, 185 * scale, 340 * scale);

    world.colliders.forEach((c) => {
      if (!c.minimap) return;
      const p1 = toMap(c.minX, c.minZ);
      const bw = Math.max(2, (c.maxX - c.minX) * scale);
      const bh = Math.max(2, (c.maxZ - c.minZ) * scale);
      ctx.fillStyle = c.color || '#6a7385';
      ctx.fillRect(p1.x, p1.y, bw, bh);
    });

    ctx.fillStyle = '#00e5ff';
    world.jumpPads.forEach((pad) => {
      const p = toMap(pad.pos.x, pad.pos.z);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    enemies.forEach((e) => {
      if (!e.alive) return;
      const p = toMap(e.position.x, e.position.z);
      ctx.fillStyle = e.cfg.isBoss ? '#ff2e97' : '#ff4757';
      ctx.beginPath();
      ctx.arc(p.x, p.y, e.cfg.isBoss ? 4.8 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    });

    if (missionPos) {
      const mp = toMap(missionPos.x, missionPos.z);
      const dx = mp.x - cx;
      const dy = mp.y - cy;
      const dist = Math.hypot(dx, dy);
      const clampDist = Math.min(dist, w * 0.44);
      const angle = Math.atan2(dy, dx);
      const wx = cx + Math.cos(angle) * clampDist;
      const wy = cy + Math.sin(angle) * clampDist;
      ctx.fillStyle = '#ffc83d';
      ctx.beginPath();
      ctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = '#3dff9e';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  update(dt, player, weapons, powers, missions, world, enemies) {
    if (this.hitTimer > 0) {
      this.hitTimer -= dt;
      if (this.hitTimer <= 0) this.hitmarker.classList.remove('active');
    }

    this.hpFill.style.width = `${(player.hp / player.maxHp) * 100}%`;
    this.hpText.textContent = Math.ceil(player.hp);
    this.shieldFill.style.width = `${(player.shield / player.maxShield) * 100}%`;
    this.shieldText.textContent = Math.ceil(player.shield);
    this.energyFill.style.width = `${(player.energy / player.maxEnergy) * 100}%`;
    this.energyText.textContent = Math.ceil(player.energy);
    this.rageFill.style.width = `${(player.rage / player.maxRage) * 100}%`;
    this.rageText.textContent = player.rageTimer > 0 ? 'MAX' : Math.ceil(player.rage);

    this.coinsEl.textContent = player.coins;
    this.killsEl.textContent = player.kills;
    this.camBadge.textContent = player.cameraMode.toUpperCase();
    this.districtEl.textContent = world.getDistrictName(player.position.x, player.position.z);

    this.damageVig.style.opacity = player.damageFlash.toFixed(2);
    this.timeSlowVig.style.opacity = powers.reflexTimer > 0 ? '0.9' : '0';
    this.dashLines.style.opacity = player.dashTimer > 0 ? '0.9' : '0';

    const wDef = weapons.getActiveDef();
    const wState = weapons.getActiveState();
    this.weaponName.textContent = wDef.name + (wDef.isMelee && player.rageTimer > 0 ? ' [RAGE ACTIVE]' : '');
    this.weaponSlots.forEach((el, idx) => el.classList.toggle('active', idx === weapons.activeIndex));

    if (wDef.isMelee) {
      this.ammoNumsWrap.classList.add('hidden');
      this.swordTips.classList.remove('hidden');
      this.reloadWrap.classList.add('hidden');
      this.promptBanner.classList.add('hidden');
    } else {
      this.ammoNumsWrap.classList.remove('hidden');
      this.swordTips.classList.add('hidden');
      this.ammoMag.textContent = wState.mag;
      this.ammoReserve.textContent = wState.reserve;
      if (weapons.reloading) {
        this.reloadWrap.classList.remove('hidden');
        const pct = Math.min(100, Math.max(0, (1 - weapons.reloadTimer / wDef.reloadTime) * 100));
        this.reloadFill.style.width = `${pct}%`;
      } else {
        this.reloadWrap.classList.add('hidden');
      }
      this.promptBanner.classList.toggle('hidden', wState.mag > 0 || weapons.reloading);
    }

    this.powerSlots.forEach((item, idx) => {
      const cd = powers.cooldowns[idx];
      if (cd > 0) {
        item.cd.classList.add('cooling');
        item.cd.textContent = cd.toFixed(1);
        item.slot.classList.remove('ready');
      } else {
        item.cd.classList.remove('cooling');
        item.cd.textContent = '';
        item.slot.classList.add('ready');
      }
    });

    const mDef = MISSION_DEFS[missions.activeIndex];
    this.missionTitle.textContent = mDef.title;
    this.missionObj.textContent = missions.getObjectiveText();
    const mDist = Math.round(player.position.distanceTo(mDef.pos));
    this.missionDist.textContent = `Waypoint: ${mDist}m (${mDef.district})`;

    const boss = enemies.getActiveBoss();
    if (boss) {
      this.bossWrap.classList.remove('hidden');
      this.bossName.textContent = boss.cfg.name;
      this.bossFill.style.width = `${(boss.hp / boss.maxHp) * 100}%`;
    } else {
      this.bossWrap.classList.add('hidden');
    }

    this._drawMinimap(player, world, enemies.enemies, mDef.pos);
  }
}
