import * as THREE from 'three';

export class Player {
  constructor(scene, camera, world, sound, onEvent) {
    this.scene = scene;
    this.camera = camera;
    this.world = world;
    this.sound = sound;
    this.onEvent = onEvent || (() => {});

    this.position = new THREE.Vector3(0, 0, 14);
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = -0.04;
    this.radius = 0.6;
    this.height = 1.9;

    this.grounded = true;
    this.doubleJumped = false;
    this.coyoteTimer = 0;

    // Vitals & combat meters
    this.maxHp = 100;
    this.hp = 100;
    this.maxShield = 100;
    this.shield = 100;
    this.shieldDelay = 0;
    this.maxEnergy = 100;
    this.energy = 100;
    this.maxRage = 100;
    this.rage = 50;
    this.rageTimer = 0;

    this.coins = 0;
    this.kills = 0;

    // Default to First-Person View (FPV) as requested
    this.cameraMode = 'fps';
    this.zooming = false;
    this.invulnTimer = 0;
    this.shieldDomeActive = false;
    this.damageFlash = 0;

    this.dashVec = new THREE.Vector3();
    this.dashTimer = 0;

    // Sword FPV / TPS animation state
    this.swordAnim = {
      type: 'idle', // 'idle' | 'slash' | 'stab'
      timer: 0,
      duration: 0.28,
      combo: 0
    };

    this.mesh = this._buildHumanWarrior();
    this.mesh.rotation.order = 'YXZ';
    this.mesh.visible = false; // hidden in default FPV
    this.scene.add(this.mesh);

    this.shieldSphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.55, 1),
      new THREE.MeshBasicMaterial({
        color: 0x22f2ff,
        wireframe: true,
        transparent: true,
        opacity: 0.45
      })
    );
    this.shieldSphere.position.y = 1.0;
    this.shieldSphere.visible = false;
    this.mesh.add(this.shieldSphere);

    // Weapon sockets: TPS (right hand) & FPS (camera viewmodel + armored arm)
    this.tpsWeaponMount = new THREE.Group();
    this.tpsWeaponMount.position.set(0.42, 1.05, -0.35);
    this.mesh.add(this.tpsWeaponMount);

    this.fpsRig = new THREE.Group();
    this.fpsRig.position.set(0.36, -0.32, -0.58);
    this.fpsRig.visible = true;
    this._buildFpsArm();
    this.camera.add(this.fpsRig);

    this.weaponRecoil = 0;
    this.walkCycle = 0;
  }

  _buildFpsArm() {
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2b3648, metalness: 0.5, roughness: 0.4 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.3, roughness: 0.6 });
    const trimMat = new THREE.MeshBasicMaterial({ color: 0x38d9ff });

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.52), sleeveMat);
    forearm.position.set(0.02, -0.05, 0.24);
    const wristStrip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.16), trimMat);
    wristStrip.position.set(0.02, 0.02, 0.14);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.16), gloveMat);
    hand.position.set(0.0, -0.02, -0.04);
    this.fpsRig.add(forearm, wristStrip, hand);
  }

  _buildHumanWarrior() {
    const group = new THREE.Group();

    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x2b384d,
      roughness: 0.35,
      metalness: 0.6
    });
    const clothMat = new THREE.MeshStandardMaterial({
      color: 0x8f2436,
      roughness: 0.65,
      metalness: 0.1
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xdab092,
      roughness: 0.6
    });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0x38d9ff });

    // Torso & Chestplate
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.42), armorMat);
    torso.position.y = 1.05;
    torso.castShadow = true;
    group.add(torso);

    // Shoulder Pauldrons
    const pauldronGeo = new THREE.BoxGeometry(0.28, 0.22, 0.34);
    const pL = new THREE.Mesh(pauldronGeo, armorMat);
    pL.position.set(-0.46, 1.38, 0);
    const pR = new THREE.Mesh(pauldronGeo, armorMat);
    pR.position.set(0.46, 1.38, 0);
    group.add(pL, pR);

    // Warrior Cloak
    this.cape = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.82, 0.06), clothMat);
    this.cape.position.set(0, 1.02, 0.25);
    this.cape.rotation.x = 0.18;
    group.add(this.cape);

    // Human Helmeted Head facing -Z
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.72, 0);
    group.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.44), armorMat);
    head.castShadow = true;
    this.headGroup.add(head);

    const facePlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.08), skinMat);
    facePlate.position.set(0, -0.08, -0.2);
    this.headGroup.add(facePlate);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.08), visorMat);
    visor.position.set(0, 0.05, -0.22);
    this.headGroup.add(visor);

    // Limbs
    const legGeo = new THREE.BoxGeometry(0.24, 0.66, 0.26);
    this.legL = new THREE.Mesh(legGeo, armorMat);
    this.legL.position.set(-0.18, 0.33, 0);
    this.legL.castShadow = true;
    group.add(this.legL);

    this.legR = new THREE.Mesh(legGeo, armorMat);
    this.legR.position.set(0.18, 0.33, 0);
    this.legR.castShadow = true;
    group.add(this.legR);

    const armGeo = new THREE.BoxGeometry(0.2, 0.56, 0.2);
    this.armL = new THREE.Mesh(armGeo, armorMat);
    this.armL.position.set(-0.46, 1.04, 0);
    group.add(this.armL);

    this.armR = new THREE.Mesh(armGeo, armorMat);
    this.armR.position.set(0.46, 1.04, -0.1);
    this.armR.rotation.x = 1.05;
    group.add(this.armR);

    return group;
  }

  toggleCameraMode(forceMode = null) {
    this.cameraMode = forceMode || (this.cameraMode === 'fps' ? 'tps' : 'fps');
    const isFps = this.cameraMode === 'fps';
    this.mesh.visible = !isFps;
    this.fpsRig.visible = isFps;
    this.onEvent('toast', isFps ? 'Camera: First-Person View (FPV)' : 'Camera: Third-Person View (TPS)');
    return this.cameraMode;
  }

  resetToPlaza() {
    this.position.set(0, 0, 14);
    this.velocity.set(0, 0, 0);
    this.hp = this.maxHp;
    this.shield = this.maxShield;
    this.energy = this.maxEnergy;
  }

  applyPickup(kind) {
    if (kind === 'medkit') {
      this.hp = Math.min(this.maxHp, this.hp + 45);
      this.shield = Math.min(this.maxShield, this.shield + 30);
      this.onEvent('toast', '+45 HP / +30 Shield');
    } else if (kind === 'ammo') {
      this.onEvent('ammoRefill');
      this.onEvent('toast', 'Ammo Crates Restocked!');
    } else if (kind === 'energy') {
      this.energy = this.maxEnergy;
      this.rage = Math.min(this.maxRage, this.rage + 35);
      this.shield = Math.min(this.maxShield, this.shield + 40);
      this.onEvent('toast', 'Energy & Sword Rage Charged!');
    }
  }

  takeDamage(amount) {
    if (this.invulnTimer > 0) return;
    const finalDmg = this.shieldDomeActive ? amount * 0.25 : amount;
    this.shieldDelay = 3.5;
    this.damageFlash = 1.0;
    this.sound.playHurt();

    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, finalDmg);
      this.shield -= absorbed;
      const leftover = finalDmg - absorbed;
      this.hp = Math.max(0, this.hp - leftover);
    } else {
      this.hp = Math.max(0, this.hp - finalDmg);
    }

    if (this.hp <= 0) {
      this.onEvent('toast', 'Respawned at Sunlit Citadel Plaza.');
      this.resetToPlaza();
    }
  }

  triggerJump() {
    if (this.grounded || this.coyoteTimer > 0) {
      this.velocity.y = 11.4;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.sound.playJump(false);
    } else if (!this.doubleJumped) {
      this.velocity.y = 10.6;
      this.doubleJumped = true;
      this.sound.playJump(true);
    }
  }

  startDash(dir, speed = 58, duration = 0.22) {
    this.dashVec.copy(dir).normalize();
    this.dashTimer = duration;
    this.invulnTimer = Math.max(this.invulnTimer, duration + 0.14);
    this.dashSpeed = speed;
  }

  triggerSwordAnim(type, combo = 0) {
    this.swordAnim.type = type;
    this.swordAnim.duration = type === 'stab' ? 0.26 : 0.24;
    this.swordAnim.timer = this.swordAnim.duration;
    this.swordAnim.combo = combo;
  }

  addRecoil(amount) {
    this.weaponRecoil = Math.min(0.22, this.weaponRecoil + amount);
  }

  getAimOriginAndDir() {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    return {
      origin: this.camera.position.clone(),
      dir
    };
  }

  update(dt, elapsed, input) {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 3.0);
    if (this.weaponRecoil > 0) this.weaponRecoil = Math.max(0, this.weaponRecoil - dt * 1.4);
    if (this.rageTimer > 0) this.rageTimer = Math.max(0, this.rageTimer - dt);

    if (this.shieldDelay > 0) {
      this.shieldDelay -= dt;
    } else {
      this.shield = Math.min(this.maxShield, this.shield + dt * 12);
    }

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const moveDir = new THREE.Vector3();
    if (input.forward) moveDir.add(forward);
    if (input.backward) moveDir.sub(forward);
    if (input.right) moveDir.add(right);
    if (input.left) moveDir.sub(right);

    const moving = moveDir.lengthSq() > 0.001;
    if (moving) moveDir.normalize();

    const sprinting = input.sprint && moving && this.energy > 2;
    if (sprinting) {
      this.energy = Math.max(0, this.energy - dt * 14);
    } else {
      this.energy = Math.min(this.maxEnergy, this.energy + dt * 18);
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const spd = this.dashSpeed || 58;
      this.velocity.x = this.dashVec.x * spd;
      this.velocity.z = this.dashVec.z * spd;
      this.velocity.y = Math.max(this.velocity.y, 0);
    } else {
      const targetSpeed = (sprinting ? 18.5 : 11.5) * (this.rageTimer > 0 ? 1.2 : 1.0);
      const accel = this.grounded ? 16 : 7;
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, moveDir.x * targetSpeed, Math.min(1, dt * accel));
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, moveDir.z * targetSpeed, Math.min(1, dt * accel));
    }

    this.velocity.y -= 26 * dt;

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.world.resolveHorizontal(this.position, this.radius, this.position.y, this.height);

    this.position.y += this.velocity.y * dt;
    const floorY = this.world.getSurfaceHeightAt(this.position.x, this.position.z, this.position.y, 1.15);
    if (this.position.y <= floorY) {
      this.position.y = floorY;
      this.velocity.y = 0;
      this.grounded = true;
      this.doubleJumped = false;
      this.coyoteTimer = 0.12;
    } else {
      this.grounded = false;
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    // Sync warrior mesh
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.yaw;

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (moving && this.grounded) {
      this.walkCycle += dt * (sprinting ? 14 : 9);
      const swing = Math.sin(this.walkCycle) * 0.58;
      this.legL.rotation.x = swing;
      this.legR.rotation.x = -swing;
      this.armL.rotation.x = -swing * 0.65;
    } else {
      this.legL.rotation.x = THREE.MathUtils.lerp(this.legL.rotation.x, 0, dt * 10);
      this.legR.rotation.x = THREE.MathUtils.lerp(this.legR.rotation.x, 0, dt * 10);
      this.armL.rotation.x = THREE.MathUtils.lerp(this.armL.rotation.x, 0, dt * 10);
    }

    this.cape.rotation.x = 0.18 + Math.min(0.65, horizSpeed * 0.03);
    this.shieldSphere.visible = this.shieldDomeActive;
    if (this.shieldDomeActive) {
      this.shieldSphere.rotation.y += dt * 1.8;
    }

    // Camera positioning (FPV default or TPS)
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    const targetFov = this.zooming ? 46 : sprinting ? 78 : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 12));
      this.camera.updateProjectionMatrix();
    }

    // Sword slash/stab animation progression
    let swX = 0;
    let swY = 0;
    let swZ = 0;
    let swRotX = 0;
    let swRotY = 0;
    let swRotZ = 0;
    if (this.swordAnim.timer > 0) {
      this.swordAnim.timer = Math.max(0, this.swordAnim.timer - dt);
      const p = 1 - this.swordAnim.timer / this.swordAnim.duration;
      const bell = Math.sin(p * Math.PI);
      if (this.swordAnim.type === 'stab') {
        swZ = -0.58 * bell;
        swX = -0.14 * bell;
        swRotX = -0.55 * bell;
      } else {
        const dirSign = this.swordAnim.combo % 2 === 0 ? 1 : -1;
        swX = -0.28 * bell * dirSign;
        swY = -0.1 * bell;
        swZ = -0.22 * bell;
        swRotY = 1.45 * bell * dirSign;
        swRotZ = 0.85 * bell * dirSign;
        swRotX = -0.55 * bell;
      }
    }

    if (this.cameraMode === 'fps') {
      this.camera.position.set(this.position.x, this.position.y + 1.68, this.position.z);
      const bobX = moving && this.grounded ? Math.cos(this.walkCycle) * 0.015 : 0;
      const bobY = moving && this.grounded ? Math.abs(Math.sin(this.walkCycle)) * 0.018 : 0;
      this.fpsRig.position.set(
        0.36 + bobX + swX,
        -0.32 + bobY + swY,
        -0.58 + this.weaponRecoil * 0.45 + swZ
      );
      this.fpsRig.rotation.set(
        this.weaponRecoil * 0.9 + swRotX,
        swRotY,
        swRotZ
      );
    } else {
      const camBack = this.zooming ? 2.7 : 4.6;
      const camRight = this.zooming ? 0.95 : 0.85;
      const lookAnchor = new THREE.Vector3(this.position.x, this.position.y + 1.75, this.position.z);

      const camForward = new THREE.Vector3();
      this.camera.getWorldDirection(camForward);
      const camSide = new THREE.Vector3().crossVectors(camForward, new THREE.Vector3(0, 1, 0)).normalize();

      const desiredPos = lookAnchor
        .clone()
        .addScaledVector(camForward, -camBack)
        .addScaledVector(camSide, camRight);
      desiredPos.y = Math.max(desiredPos.y, 0.45);

      const rayDir = desiredPos.clone().sub(lookAnchor);
      const rayDist = rayDir.length();
      if (rayDist > 0.01) {
        rayDir.divideScalar(rayDist);
        const hit = this.world.raycastPoint(lookAnchor, rayDir, rayDist);
        if (hit.hit) {
          desiredPos.copy(lookAnchor).addScaledVector(rayDir, Math.max(0.8, hit.distance - 0.5));
        }
      }
      this.camera.position.copy(desiredPos);
      this.tpsWeaponMount.rotation.set(swRotX, swRotY, swRotZ);
    }
  }
}
