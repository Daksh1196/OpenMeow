import * as THREE from 'three';

export const WORLD_HALF_SIZE = 240;

const ATMOSPHERES = {
  daylight: {
    skyColor: 0x9bd9ff,
    fogColor: 0xcbe8ff,
    fogDensity: 0.0022,
    sunColor: 0xfff7e6,
    sunIntensity: 2.35,
    hemiSky: 0xbfe7ff,
    hemiGround: 0x5c7f48,
    hemiIntensity: 1.55
  },
  misty: {
    skyColor: 0x7c97a8,
    fogColor: 0x8ea6b5,
    fogDensity: 0.0046,
    sunColor: 0xdceeff,
    sunIntensity: 1.75,
    hemiSky: 0xa6c4d4,
    hemiGround: 0x434d44,
    hemiIntensity: 1.35
  },
  sunset: {
    skyColor: 0xffb380,
    fogColor: 0xf4bd96,
    fogDensity: 0.0028,
    sunColor: 0xffcc88,
    sunIntensity: 2.2,
    hemiSky: 0xffd2a6,
    hemiGround: 0x4e433c,
    hemiIntensity: 1.35
  }
};

function createGrassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4e8c45';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 3 === 0 ? '#62a354' : i % 3 === 1 ? '#3f7838' : '#73b35e';
    ctx.fillRect(x, y, 4, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStoneTexture(baseHex = '#7c828f', lineHex = '#595f6b') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    const offset = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = -32; x < 256; x += 64) {
      ctx.strokeRect(x + offset, y, 64, 32);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(title, bgHex, fgHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 140;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 140);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 124);
  ctx.fillStyle = fgHex;
  ctx.font = 'bold 46px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 72);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.colliders = []; // { minX, maxX, minZ, maxZ, yBase, yTop, color, minimap }
    this.jumpPads = [];
    this.pickups = [];
    this.wisps = [];
    this.birds = [];
    this.beaconGroup = null;
    this.beaconPos = new THREE.Vector3(65, 0, -45);
    this.beaconVisible = true;

    this.hemiLight = new THREE.HemisphereLight(0xbfe7ff, 0x5c7f48, 1.55);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7e6, 2.35);
    this.sunLight.position.set(110, 175, 85);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
    const d = 175;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this._skyMesh = null;
    this._buildSkyDome();
    this._buildTerrainAndRoads();
    this._buildCentralCitadel();
    this._buildForestBiome();
    this._buildGraveyardBiome();
    this._buildRuinArena();
    this._buildJumpPads();
    this._buildPickups();
    this._buildAmbientSkyLife();
    this._buildMissionBeacon();
    this.setAtmosphere('daylight');
  }

  _buildSkyDome() {
    const geo = new THREE.SphereGeometry(540, 24, 16);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x9bd9ff,
      side: THREE.BackSide
    });
    this._skyMesh = new THREE.Mesh(geo, mat);
    this.scene.add(this._skyMesh);

    // Bright visible sun disc
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(18, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    sunDisc.position.set(220, 280, -160);
    this.scene.add(sunDisc);
  }

  setAtmosphere(presetName) {
    const cfg = ATMOSPHERES[presetName] || ATMOSPHERES.daylight;
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
    this.scene.background = new THREE.Color(cfg.skyColor);
    if (this._skyMesh) {
      this._skyMesh.material.color.setHex(cfg.skyColor);
    }
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
  }

  setShadowQuality(quality) {
    const mapSize = quality === 'ultra' ? 2048 : quality === 'high' ? 1024 : 512;
    this.sunLight.castShadow = quality !== 'fast';
    if (this.sunLight.shadow.mapSize.x !== mapSize) {
      this.sunLight.shadow.mapSize.set(mapSize, mapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  _addBoxCollider(x, z, w, d, h, color, opts = {}) {
    const yBase = opts.yBase || 0;
    const mat = opts.material || new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.72,
      metalness: opts.metalness ?? 0.12,
      map: opts.map || null
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, yBase + h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    this.colliders.push({
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      yBase,
      yTop: yBase + h,
      minimap: opts.minimap !== false,
      color: opts.mapColor || '#70798a'
    });
    return mesh;
  }

  _buildTerrainAndRoads() {
    const grassTex = createGrassTexture();
    const groundMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.9,
      metalness: 0.02
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2, WORLD_HALF_SIZE * 2), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Graveyard ash-soil zone on West side (-X)
    const graveGround = new THREE.Mesh(
      new THREE.PlaneGeometry(185, 340),
      new THREE.MeshStandardMaterial({ color: 0x5c645a, roughness: 0.95 })
    );
    graveGround.rotation.x = -Math.PI / 2;
    graveGround.position.set(-130, 0.03, 15);
    graveGround.receiveShadow = true;
    this.scene.add(graveGround);

    // Cobblestone walkways connecting districts
    const stoneTex = createStoneTexture('#9aa2b0', '#707887');
    const roadMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.85 });

    const roads = [
      { x: 0, z: 0, w: 16, d: WORLD_HALF_SIZE * 1.9 },
      { x: 0, z: 0, w: WORLD_HALF_SIZE * 1.9, d: 16 }
    ];
    roads.forEach((r) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.08, r.d), roadMat);
      mesh.position.set(r.x, 0.04, r.z);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    });

    // Sunlit stone perimeter walls around map
    const wallTex = createStoneTexture('#858c99', '#5a606d');
    const edge = WORLD_HALF_SIZE - 2;
    this._addBoxCollider(0, -edge, WORLD_HALF_SIZE * 2, 4, 10, 0x858c99, { map: wallTex, minimap: false });
    this._addBoxCollider(0, edge, WORLD_HALF_SIZE * 2, 4, 10, 0x858c99, { map: wallTex, minimap: false });
    this._addBoxCollider(-edge, 0, 4, WORLD_HALF_SIZE * 2, 10, 0x858c99, { map: wallTex, minimap: false });
    this._addBoxCollider(edge, 0, 4, WORLD_HALF_SIZE * 2, 10, 0x858c99, { map: wallTex, minimap: false });
  }

  _buildCentralCitadel() {
    const stoneTex = createStoneTexture('#a2aab8', '#757d8a');

    // Central Stone Plaza Platform + Blade Obelisk Monument
    this._addBoxCollider(0, -24, 16, 16, 1.8, 0x9aa3b2, { map: stoneTex, mapColor: '#9099ab' });
    this._buildBladeMonument(0, -24, 1.8);

    // Watchtower Keep near center
    this._addBoxCollider(-26, -26, 14, 14, 12, 0x8d95a6, { map: stoneTex, mapColor: '#7a8499' });
    this._addBoxCollider(-26, -26, 9, 9, 9, 0xa2aab8, { yBase: 12, map: stoneTex, mapColor: '#8d96aa' });

    // Wooden / Stone Signposts pointing to Forest & Graveyard
    this._addSign(26, 4.2, -10, 'WHISPERING FOREST ->', '#355e3b', '#f4ffe8');
    this._addSign(-26, 4.2, -10, '<- CURSED GRAVEYARD', '#373d47', '#b8f4ff');
  }

  _buildBladeMonument(x, z, baseY) {
    const group = new THREE.Group();
    group.position.set(x, baseY, z);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xadb5c4, roughness: 0.55 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xdbe6f5, metalness: 0.7, roughness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf4c44e, metalness: 0.65, roughness: 0.3 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 2.0, 8), stoneMat);
    plinth.position.y = 1.0;
    plinth.castShadow = true;
    group.add(plinth);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 8.5, 0.28), steelMat);
    blade.position.y = 6.2;
    blade.castShadow = true;
    group.add(blade);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 0.7), goldMat);
    guard.position.y = 8.4;
    group.add(guard);

    this.scene.add(group);
  }

  _addSign(x, y, z, text, bg, fg) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, y, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.85 })
    );
    post.position.set(x, y * 0.5, z);
    this.scene.add(post);

    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 3.0),
      new THREE.MeshBasicMaterial({ map: createSignTexture(text, bg, fg), side: THREE.DoubleSide })
    );
    board.position.set(x, y, z);
    this.scene.add(board);
  }

  _buildTree(x, z, scale = 1, isPine = true) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d472c, roughness: 0.9 });
    const trunkH = 4.2 * scale;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * scale, 0.65 * scale, trunkH, 7), trunkMat);
    trunk.position.set(x, trunkH * 0.5, z);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    this.scene.add(trunk);

    const leafColors = [0x2f8f46, 0x3da34d, 0x26753b, 0x4db854];
    const leafCol = leafColors[Math.floor(Math.random() * leafColors.length)];
    const leafMat = new THREE.MeshStandardMaterial({ color: leafCol, roughness: 0.82 });

    if (isPine) {
      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry((2.9 - tier * 0.65) * scale, 3.6 * scale, 7),
          leafMat
        );
        cone.position.set(x, trunkH + (tier * 1.9 + 0.8) * scale, z);
        cone.castShadow = true;
        this.scene.add(cone);
      }
    } else {
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.8 * scale, 1), leafMat);
      crown.position.set(x, trunkH + 1.8 * scale, z);
      crown.castShadow = true;
      this.scene.add(crown);
    }

    // Trunk collider
    const r = 0.72 * scale;
    this.colliders.push({
      minX: x - r,
      maxX: x + r,
      minZ: z - r,
      maxZ: z + r,
      yBase: 0,
      yTop: trunkH,
      minimap: true,
      color: '#2e7d3b'
    });
  }

  _buildForestBiome() {
    // Sunlit Whispering Forest (East: +X, spanning North-East & South-East)
    const treeCoords = [
      [34, -34, 1.1, true], [48, -26, 1.0, false], [64, -32, 1.25, true], [88, -28, 1.1, true],
      [112, -40, 1.3, false], [138, -36, 1.15, true], [160, -52, 1.2, true], [44, -68, 1.05, false],
      [78, -74, 1.2, true], [106, -84, 1.35, true], [142, -92, 1.1, false], [170, -110, 1.25, true],
      [56, -118, 1.15, true], [92, -130, 1.2, false], [132, -138, 1.3, true], [166, -158, 1.1, true],
      [36, 34, 1.05, true], [58, 28, 1.2, false], [84, 34, 1.1, true], [116, 28, 1.25, true],
      [148, 38, 1.15, false], [46, 72, 1.2, true], [74, 92, 1.3, false], [108, 76, 1.1, true],
      [142, 86, 1.25, true], [170, 74, 1.05, false], [62, 128, 1.2, true], [98, 134, 1.3, true],
      [136, 130, 1.15, false], [168, 146, 1.25, true], [186, 16, 1.2, true], [188, -22, 1.15, false],
      [190, -76, 1.3, true], [190, 108, 1.2, true]
    ];
    treeCoords.forEach(([x, z, sc, pine]) => this._buildTree(x, z, sc, pine));

    // Forest Wooden Watchtowers & Mossy Rocks
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7d5333, roughness: 0.85 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x747c78, roughness: 0.9 });

    this._addBoxCollider(92, -52, 10, 10, 8, 0x7d5333, { material: woodMat, mapColor: '#8b5a2b' });
    this._addBoxCollider(92, 64, 10, 10, 7, 0x7d5333, { material: woodMat, mapColor: '#8b5a2b' });

    const boulders = [
      [54, -46, 4.5], [122, -64, 5.5], [70, 56, 4.8], [130, 106, 5.2], [154, -18, 4.2]
    ];
    boulders.forEach(([bx, bz, s]) => {
      this._addBoxCollider(bx, bz, s, s, s * 0.68, 0x747c78, { material: rockMat, mapColor: '#66706b' });
    });

    // Clear Forest Boss Glade ring marker at (125, -18)
    const gladeRing = new THREE.Mesh(
      new THREE.RingGeometry(18, 19.5, 32),
      new THREE.MeshBasicMaterial({ color: 0x3dff9e, side: THREE.DoubleSide })
    );
    gladeRing.rotation.x = -Math.PI / 2;
    gladeRing.position.set(125, 0.08, -18);
    this.scene.add(gladeRing);
  }

  _buildGravestone(x, z, hasCross = false) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x898f99, roughness: 0.88 });
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.4, 1.0), stoneMat);
    base.position.y = 0.2;
    base.castShadow = true;
    g.add(base);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.0, 0.45), stoneMat);
    slab.position.y = 1.3;
    slab.castShadow = true;
    g.add(slab);

    if (hasCross) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.35), stoneMat);
      bar.position.y = 1.85;
      g.add(bar);
    }

    this.scene.add(g);
    this.colliders.push({
      minX: x - 0.9,
      maxX: x + 0.9,
      minZ: z - 0.6,
      maxZ: z + 0.6,
      yBase: 0,
      yTop: 2.3,
      minimap: true,
      color: '#5f6573'
    });
  }

  _buildGraveyardBiome() {
    const cryptTex = createStoneTexture('#6e7380', '#484d57');

    // Cemetery perimeter stone fences with wide north/east/south openings
    const fences = [
      { x: -46, z: 68, w: 3, d: 86 },
      { x: -46, z: -48, w: 3, d: 34 },
      { x: -125, z: 168, w: 160, d: 3 },
      { x: -195, z: 75, w: 3, d: 185 }
    ];
    fences.forEach((f) => {
      this._addBoxCollider(f.x, f.z, f.w, f.d, 3.2, 0x6e7380, { map: cryptTex, mapColor: '#565c69' });
    });

    // Rows of gravestones & crosses across the Graveyard (-X, +Z & -X near center)
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const gx = -64 - col * 16;
        const gz = 34 + row * 24;
        // Leave central courtyard clear around (-95, 78) for the Graveyard Lich Boss!
        if (Math.hypot(gx - (-96), gz - 78) < 20) continue;
        this._buildGravestone(gx, gz, (row + col) % 2 === 0);
      }
    }

    // Walkable Mausoleum Crypts
    const crypts = [
      { x: -68, z: 138, w: 14, d: 12, h: 7 },
      { x: -136, z: 138, w: 14, d: 12, h: 7 },
      { x: -162, z: 54, w: 12, d: 16, h: 8 }
    ];
    crypts.forEach((c) => {
      this._addBoxCollider(c.x, c.z, c.w, c.d, c.h, 0x696f7d, { map: cryptTex, mapColor: '#4c5261' });
      // Roof pediment
      this._addBoxCollider(c.x, c.z, c.w - 2, c.d - 2, 2.2, 0x515663, { yBase: c.h, mapColor: '#4c5261' });
    });

    // Glowing cemetery soul-lantern pillars
    const lanternSpots = [
      [-52, 22], [-52, 114], [-96, 54], [-96, 102], [-148, 78]
    ];
    lanternSpots.forEach(([lx, lz]) => {
      this._addBoxCollider(lx, lz, 1.4, 1.4, 4.2, 0x555b66, { minimap: false });
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshBasicMaterial({ color: 0x3dff9e })
      );
      orb.position.set(lx, 4.9, lz);
      this.scene.add(orb);
      this.wisps.push(orb);
    });

    // Lich Necromancer Boss Circle
    const lichRing = new THREE.Mesh(
      new THREE.RingGeometry(18, 19.5, 32),
      new THREE.MeshBasicMaterial({ color: 0xb84dff, side: THREE.DoubleSide })
    );
    lichRing.rotation.x = -Math.PI / 2;
    lichRing.position.set(-96, 0.08, 78);
    this.scene.add(lichRing);
  }

  _buildRuinArena() {
    const ruinTex = createStoneTexture('#968b7a', '#6b6254');
    const arenaCenter = { x: -125, z: -125 };
    const wallSpecs = [
      { x: arenaCenter.x, z: arenaCenter.z - 42, w: 66, d: 6, h: 7 },
      { x: arenaCenter.x, z: arenaCenter.z + 42, w: 66, d: 6, h: 7 },
      { x: arenaCenter.x - 42, z: arenaCenter.z, w: 6, d: 66, h: 7 },
      { x: arenaCenter.x + 42, z: arenaCenter.z, w: 6, d: 66, h: 7 }
    ];
    wallSpecs.forEach((w) => {
      this._addBoxCollider(w.x, w.z, w.w, w.d, w.h, 0x968b7a, { map: ruinTex, mapColor: '#8a7e6d' });
    });

    [
      [-142, -142],
      [-108, -142],
      [-142, -108],
      [-108, -108]
    ].forEach(([px, pz]) => {
      this._addBoxCollider(px, pz, 5, 5, 10, 0xa89b87, { map: ruinTex, mapColor: '#9c8f7b' });
    });
  }

  _buildJumpPads() {
    const padCoords = [
      { x: -14, z: -26, boostY: 24 },
      { x: 78, z: -52, boostY: 22 },
      { x: 78, z: 64, boostY: 22 },
      { x: -54, z: 138, boostY: 22 },
      { x: -84, z: -125, boostY: 24 }
    ];
    padCoords.forEach((p) => {
      const yBase = this.getSurfaceHeightAt(p.x, p.z, 100);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.25, 10, 24),
        new THREE.MeshBasicMaterial({ color: 0x00d9ff })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p.x, yBase + 0.25, p.z);
      this.scene.add(ring);

      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(1.9, 2.2, 0.25, 18),
        new THREE.MeshBasicMaterial({ color: 0x3dff9e })
      );
      disc.position.set(p.x, yBase + 0.14, p.z);
      this.scene.add(disc);

      this.jumpPads.push({
        pos: new THREE.Vector3(p.x, yBase, p.z),
        radius: 2.3,
        boostY: p.boostY,
        ring
      });
    });
  }

  _buildPickups() {
    const spots = [
      { x: 16, z: 14, kind: 'medkit' },
      { x: 64, z: -38, kind: 'ammo' },
      { x: 112, z: -18, kind: 'energy' },
      { x: 96, z: 48, kind: 'medkit' },
      { x: -58, z: 54, kind: 'ammo' },
      { x: -96, z: 52, kind: 'medkit' },
      { x: -128, z: 98, kind: 'energy' },
      { x: -125, z: -92, kind: 'ammo' },
      { x: -125, z: -156, kind: 'medkit' },
      { x: -26, z: -26, kind: 'energy' }
    ];
    const colorMap = { medkit: 0x1ee67a, ammo: 0xffb703, energy: 0x00c2ff };
    spots.forEach((s) => {
      const yBase = this.getSurfaceHeightAt(s.x, s.z, 100);
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.85, 0),
        new THREE.MeshBasicMaterial({ color: colorMap[s.kind] })
      );
      mesh.position.set(s.x, yBase + 1.35, s.z);
      this.scene.add(mesh);
      this.pickups.push({
        kind: s.kind,
        pos: new THREE.Vector3(s.x, yBase + 1.35, s.z),
        mesh,
        cooldown: 0
      });
    });
  }

  _buildAmbientSkyLife() {
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
    for (let i = 0; i < 14; i++) {
      const cloud = new THREE.Group();
      const puffs = 3;
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(5 + p * 1.5, 10, 8), cloudMat);
        puff.position.set((p - 1) * 5.2, (p % 2) * 1.6, 0);
        puff.scale.set(1.4, 0.7, 1.0);
        cloud.add(puff);
      }
      cloud.position.set((Math.random() - 0.5) * 420, 75 + (i % 4) * 12, (Math.random() - 0.5) * 420);
      this.scene.add(cloud);
      this.birds.push({ mesh: cloud, speed: 4 + (i % 3) * 1.8 });
    }
  }

  _buildMissionBeacon() {
    this.beaconGroup = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.4, 95, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffb703,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    beam.position.y = 47.5;
    this.beaconGroup.add(beam);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.22, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffb703 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.6;
    this.beaconGroup.add(ring);

    this.scene.add(this.beaconGroup);
  }

  setMissionBeacon(pos, visible = true) {
    this.beaconVisible = visible;
    this.beaconGroup.visible = visible;
    if (pos) {
      this.beaconPos.copy(pos);
      this.beaconGroup.position.set(pos.x, pos.y || 0, pos.z);
    }
  }

  getDistrictName(x, z) {
    if (Math.hypot(x, z) < 42) return 'SUNLIT CITADEL PLAZA';
    if (x >= 25) return 'WHISPERING FOREST';
    if (x <= -30 && z >= 10) return 'CURSED GRAVEYARD';
    if (x <= -60 && z <= -60) return 'ANCIENT RUIN ARENA';
    return 'OUTSKIRT GROVE';
  }

  getSurfaceHeightAt(x, z, feetY = 0, stepUp = 1.1) {
    let bestY = 0;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
        if (c.yTop <= feetY + stepUp && c.yTop > bestY) {
          bestY = c.yTop;
        }
      }
    }
    return bestY;
  }

  resolveHorizontal(pos, radius, feetY, height = 2.0) {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (feetY >= c.yTop - 0.55 || feetY + height <= c.yBase + 0.05) continue;

      const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const penL = Math.abs(pos.x - c.minX);
          const penR = Math.abs(c.maxX - pos.x);
          const penT = Math.abs(pos.z - c.minZ);
          const penB = Math.abs(c.maxZ - pos.z);
          const minPen = Math.min(penL, penR, penT, penB);
          if (minPen === penL) pos.x = c.minX - radius;
          else if (minPen === penR) pos.x = c.maxX + radius;
          else if (minPen === penT) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }
  }

  raycastPoint(origin, dir, maxDist) {
    const step = 1.6;
    const p = new THREE.Vector3();
    for (let t = step; t <= maxDist; t += step) {
      p.copy(origin).addScaledVector(dir, t);
      if (p.y <= 0.05) {
        p.y = 0.05;
        return { hit: true, distance: t, point: p };
      }
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        if (
          p.x >= c.minX &&
          p.x <= c.maxX &&
          p.z >= c.minZ &&
          p.z <= c.maxZ &&
          p.y >= c.yBase &&
          p.y <= c.yTop
        ) {
          return { hit: true, distance: t, point: p };
        }
      }
    }
    return { hit: false, distance: maxDist, point: origin.clone().addScaledVector(dir, maxDist) };
  }

  update(dt, elapsed, player, sound) {
    this.wisps.forEach((orb, idx) => {
      orb.rotation.y += dt * (1.2 + idx * 0.2);
      orb.position.y = 4.9 + Math.sin(elapsed * 2.5 + idx) * 0.25;
    });

    if (this.beaconGroup && this.beaconVisible) {
      this.beaconGroup.rotation.y += dt * 1.4;
    }

    for (let i = 0; i < this.birds.length; i++) {
      const c = this.birds[i];
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 250) c.mesh.position.x = -250;
    }

    for (let i = 0; i < this.jumpPads.length; i++) {
      const pad = this.jumpPads[i];
      pad.ring.rotation.z += dt * 2.2;
      const dx = player.position.x - pad.pos.x;
      const dz = player.position.z - pad.pos.z;
      const dy = Math.abs(player.position.y - pad.pos.y);
      if (dx * dx + dz * dz < pad.radius * pad.radius && dy < 1.8 && player.velocity.y < pad.boostY * 0.6) {
        player.velocity.y = pad.boostY;
        player.grounded = false;
        player.doubleJumped = false;
        sound.playJumpPad();
      }
    }

    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i];
      if (pk.cooldown > 0) {
        pk.cooldown = Math.max(0, pk.cooldown - dt);
        pk.mesh.visible = pk.cooldown === 0;
        continue;
      }
      pk.mesh.rotation.y += dt * 2.0;
      pk.mesh.position.y = pk.pos.y + Math.sin(elapsed * 3.2 + i) * 0.22;

      const dist = pk.pos.distanceTo(player.position.clone().add(new THREE.Vector3(0, 1.0, 0)));
      if (dist < 2.2) {
        pk.cooldown = 18;
        pk.mesh.visible = false;
        sound.playPickup();
        player.applyPickup(pk.kind);
      }
    }
  }
}
