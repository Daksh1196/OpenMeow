import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { SoundEngine } from './audio.js';
import { World } from './world.js';
import { Player } from './player.js';
import { WeaponSystem } from './weapons.js';
import { PowerSystem } from './powers.js';
import { EnemyManager } from './enemies.js';
import { MissionManager, MISSION_DEFS } from './missions.js';
import { HUD } from './hud.js';

const canvas = document.getElementById('game-canvas');
const startOverlay = document.getElementById('start-overlay');
const menuOverlay = document.getElementById('menu-overlay');
const btnPlay = document.getElementById('btn-play');
const btnResume = document.getElementById('btn-resume');
const btnOpenMenu = document.getElementById('btn-open-menu');
const btnRespawn = document.getElementById('btn-respawn');
const optQuality = document.getElementById('opt-quality');
const optAtmosphere = document.getElementById('opt-atmosphere');
const optCamera = document.getElementById('opt-camera');
const optSens = document.getElementById('opt-sens');
const optAudio = document.getElementById('opt-audio');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 750);
scene.add(camera);

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.22,
  0.4,
  0.92
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

const sound = new SoundEngine();
const hud = new HUD();
const world = new World(scene);

let useBloom = true;
let gameStarted = false;
let menuOpen = false;
let mouseSensitivity = 1.0;

function handleEvent(type, payload) {
  if (type === 'toast') hud.pushToast(payload);
  if (type === 'ammoRefill') weapons.refillAll();
  if (type === 'hit' && payload) {
    hud.flashHitmarker();
  }
}

const player = new Player(scene, camera, world, sound, handleEvent);
const enemyManager = new EnemyManager(scene, world, player, sound, (killedEnemy) => {
  player.kills += 1;
  player.coins += killedEnemy.cfg.score;
  player.rage = Math.min(player.maxRage, player.rage + (killedEnemy.cfg.isBoss ? 50 : 12));
  hud.pushToast(`+${killedEnemy.cfg.score} Gold (${killedEnemy.cfg.name})`);
});

const weapons = new WeaponSystem(
  scene,
  player,
  world,
  sound,
  (killed) => {
    hud.flashHitmarker();
    if (killed) sound.playHit(true);
  },
  handleEvent
);

const powers = new PowerSystem(scene, player, world, weapons, sound, handleEvent);
const missions = new MissionManager(scene, world, enemyManager, player, sound, handleEvent);

const input = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false
};

function requestGameLock() {
  sound.ensureContext();
  if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    try {
      const maybePromise = canvas.requestPointerLock();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Ignore headless/browser restrictions cleanly
    }
  }
}

function setMenuOpen(flag) {
  menuOpen = flag;
  menuOverlay.classList.toggle('hidden', !flag);
  if (flag) {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    hud.renderMissionMenu(MISSION_DEFS, missions.completed, missions.activeIndex, (idx) => {
      missions.startMission(idx);
      setMenuOpen(false);
    });
  } else if (gameStarted) {
    requestGameLock();
  }
}

function startGame() {
  gameStarted = true;
  startOverlay.classList.add('hidden');
  hud.show(true);
  requestGameLock();
}

btnPlay.addEventListener('click', startGame);
btnResume.addEventListener('click', () => setMenuOpen(false));
btnOpenMenu.addEventListener('click', () => setMenuOpen(!menuOpen));
btnRespawn.addEventListener('click', () => {
  player.resetToPlaza();
  weapons.refillAll();
  setMenuOpen(false);
  hud.pushToast('Teleported to Sunlit Citadel Plaza!');
});

// Direct Boss Summoner buttons inside menu
document.querySelectorAll('[data-summon-boss]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const bossKey = btn.getAttribute('data-summon-boss');
    missions.spawnBossNearPlayer(bossKey);
    setMenuOpen(false);
  });
});

canvas.addEventListener('click', () => {
  if (gameStarted && !menuOpen && document.pointerLockElement !== canvas) {
    requestGameLock();
  }
});

optQuality.addEventListener('change', () => {
  const q = optQuality.value;
  useBloom = q === 'ultra';
  world.setShadowQuality(q);
  renderer.setPixelRatio(q === 'fast' ? 1 : Math.min(window.devicePixelRatio, 2));
});

optAtmosphere.addEventListener('change', () => {
  world.setAtmosphere(optAtmosphere.value);
});

optCamera.addEventListener('change', () => {
  player.toggleCameraMode(optCamera.value);
});

optSens.addEventListener('input', () => {
  mouseSensitivity = parseFloat(optSens.value) || 1.0;
});

optAudio.addEventListener('change', () => {
  sound.setEnabled(optAudio.checked);
});

window.addEventListener('mousemove', (e) => {
  if (!gameStarted || menuOpen) return;
  if (document.pointerLockElement === canvas) {
    const sens = 0.0022 * mouseSensitivity;
    player.yaw -= e.movementX * sens;
    player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * sens, -1.35, 1.35);
  }
});

window.addEventListener('mousedown', (e) => {
  if (!gameStarted || menuOpen) return;
  if (e.button === 0) {
    weapons.setTrigger(true);
  } else if (e.button === 2) {
    if (weapons.isSwordEquipped()) {
      weapons.performSwordStab(enemyManager.enemies, missions.props);
    } else {
      player.zooming = true;
    }
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) weapons.setTrigger(false);
  if (e.button === 2) player.zooming = false;
});

window.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'Tab' || code === 'KeyM') {
    if (!gameStarted) return;
    e.preventDefault();
    setMenuOpen(!menuOpen);
    return;
  }

  if (!gameStarted || menuOpen) return;

  if (code === 'KeyW' || code === 'ArrowUp') input.forward = true;
  if (code === 'KeyS' || code === 'ArrowDown') input.backward = true;
  if (code === 'KeyA' || code === 'ArrowLeft') input.left = true;
  if (code === 'KeyD' || code === 'ArrowRight') input.right = true;
  if (code === 'ShiftLeft' || code === 'ShiftRight') input.sprint = true;

  if (code === 'Space') {
    e.preventDefault();
    player.triggerJump();
  }
  if (code === 'KeyR') weapons.startReloadOrRage();
  if (code === 'KeyT') weapons.performSwordStab(enemyManager.enemies, missions.props);
  if (code === 'Digit1' || code === 'KeyC') weapons.switchWeapon(0);
  if (code === 'Digit2') weapons.switchWeapon(1);
  if (code === 'Digit3') weapons.switchWeapon(2);
  if (code === 'Digit4') weapons.switchWeapon(3);
  if (code === 'Digit5') weapons.switchWeapon(4);

  if (code === 'KeyQ') powers.triggerPower(0, enemyManager.enemies, missions.props);
  if (code === 'KeyE') powers.triggerPower(1, enemyManager.enemies, missions.props);
  if (code === 'KeyF') powers.triggerPower(2, enemyManager.enemies, missions.props);
  if (code === 'KeyG') powers.triggerPower(3, enemyManager.enemies, missions.props);

  if (code === 'KeyV') {
    const mode = player.toggleCameraMode();
    optCamera.value = mode;
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') input.forward = false;
  if (code === 'KeyS' || code === 'ArrowDown') input.backward = false;
  if (code === 'KeyA' || code === 'ArrowLeft') input.left = false;
  if (code === 'KeyD' || code === 'ArrowRight') input.right = false;
  if (code === 'ShiftLeft' || code === 'ShiftRight') input.sprint = false;
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
});

window.__OPENMEOW__ = {
  startGame,
  getState: () => ({
    started: gameStarted,
    menuOpen,
    cameraMode: player.cameraMode,
    position: player.position.toArray(),
    hp: player.hp,
    shield: player.shield,
    rage: player.rage,
    rageTimer: player.rageTimer,
    weapon: weapons.getActiveDef().id,
    missionIndex: missions.activeIndex,
    enemyCount: enemyManager.enemies.length,
    bossCount: enemyManager.enemies.filter((e) => e.alive && e.cfg.isBoss).length,
    colliders: world.colliders.length
  }),
  toggleCamera: () => player.toggleCameraMode(),
  switchWeapon: (idx) => weapons.switchWeapon(idx),
  swordSlash: () => {
    weapons.setTrigger(true);
    setTimeout(() => weapons.setTrigger(false), 60);
  },
  swordStab: () => weapons.performSwordStab(enemyManager.enemies, missions.props),
  activateRage: () => weapons.activateRageEdge(),
  triggerPower: (idx) => powers.triggerPower(idx, enemyManager.enemies, missions.props),
  summonBoss: (key) => missions.spawnBossNearPlayer(key),
  openMenu: (flag) => setMenuOpen(flag)
};

let lastTime = performance.now();
let elapsed = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!gameStarted || menuOpen) {
    if (!gameStarted) {
      elapsed += dt;
      const angle = elapsed * 0.25;
      camera.position.set(Math.sin(angle) * 28, 15, Math.cos(angle) * 28 - 14);
      camera.lookAt(0, 6, -24);
    }
    if (useBloom) composer.render();
    else renderer.render(scene, camera);
    return;
  }

  elapsed += dt;
  world.update(dt, elapsed, player, sound);
  player.update(dt, elapsed, input);
  powers.update(dt);
  weapons.update(dt, enemyManager.enemies, missions.props);
  enemyManager.update(dt, powers.timeScale, elapsed);
  missions.update(dt, elapsed);
  hud.update(dt, player, weapons, powers, missions, world, enemyManager);

  if (useBloom) composer.render();
  else renderer.render(scene, camera);
}

requestAnimationFrame(animate);
