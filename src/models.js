import * as THREE from 'three';
import {
  createToonMaterial,
  createInkHullMaterial,
  createRoadRibbonMaterial,
  createRadarRingMaterial,
} from './shaders.js';
import { spawnAsset } from './assets.js';

const INK_LINE_MAT = new THREE.LineBasicMaterial({ color: 0x141821 });
const INK_HULL_STD = createInkHullMaterial(0.030, '#141821');
const INK_HULL_THIN = createInkHullMaterial(0.016, '#141821');

function addInk(mesh, { edges = true, threshold = 18, hull = false, thinHull = false } = {}) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (edges && mesh.geometry) {
    const edgeGeo = new THREE.EdgesGeometry(mesh.geometry, threshold);
    const lines = new THREE.LineSegments(edgeGeo, INK_LINE_MAT);
    mesh.add(lines);
  }
  if (hull && mesh.geometry) {
    const hullMesh = new THREE.Mesh(mesh.geometry, thinHull ? INK_HULL_THIN : INK_HULL_STD);
    mesh.add(hullMesh);
  }
  return mesh;
}

function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function makePhoneMapTexture(redAhead = true) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 900;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#EAE6DC';
  ctx.fillRect(0, 0, 512, 900);

  ctx.lineWidth = 5;
  ctx.strokeStyle = '#141821';

  ctx.fillStyle = '#86C98A';
  ctx.fillRect(24, 120, 152, 145);
  ctx.strokeRect(24, 120, 152, 145);

  ctx.fillStyle = '#7FB4D9';
  ctx.fillRect(334, 315, 154, 210);
  ctx.strokeRect(334, 315, 154, 210);

  ctx.fillStyle = '#D5D0C3';
  for (const [x, y, w, h] of [
    [334, 120, 154, 145],
    [24, 315, 152, 210],
    [24, 575, 152, 240],
    [334, 575, 154, 240],
  ]) {
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  }

  ctx.fillStyle = '#F7F5F0';
  ctx.fillRect(0, 278, 512, 26);
  ctx.fillRect(0, 538, 512, 26);

  ctx.fillStyle = '#64748B';
  ctx.fillRect(202, 0, 108, 900);
  ctx.strokeRect(202, 0, 108, 900);

  ctx.fillStyle = '#5CB868';
  ctx.fillRect(226, 430, 60, 470);
  ctx.strokeRect(226, 430, 60, 470);

  ctx.fillStyle = redAhead ? '#E05246' : '#5CB868';
  ctx.fillRect(226, 110, 60, 325);
  ctx.strokeRect(226, 110, 60, 325);

  ctx.save();
  ctx.translate(256, 650);
  ctx.fillStyle = 'rgba(139, 92, 246, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4B9CE2';
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(34, 34);
  ctx.lineTo(0, 16);
  ctx.lineTo(-34, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = redAhead ? '#E05246' : '#5CB868';
  ctx.fillRect(22, 22, 468, 76);
  ctx.strokeRect(22, 22, 468, 76);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 38px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(redAhead ? '+24 MIN DELAY' : 'LIVE GPS ON', 256, 74);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeComicCrossTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.translate(128, 128);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#E05246';
  ctx.strokeStyle = '#141821';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.rect(-28, -96, 56, 192);
  ctx.rect(-96, -28, 192, 56);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-24, -90, 48, 180);
  ctx.fillRect(-90, -24, 180, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const VEHICLE_TYPES = ['sedan', 'suv', 'taxi', 'hatchback-sports', 'van', 'delivery'];

export function buildVehicle(vehicleName = 'sedan', withPhone = false) {
  const car = new THREE.Group();
  const model = spawnAsset(vehicleName, { targetLength: 2.15, edgeThreshold: 26 });
  // Kenney Car Kit vehicles face +Z by default (we verify in preview)
  car.add(model);

  let phoneMat = null;
  if (withPhone) {
    phoneMat = new THREE.MeshBasicMaterial({ color: 0x5cb868 });
    const phone = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.50, 0.08), phoneMat));
    phone.position.set(0, 1.85, 0);
    car.add(phone);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8),
      INK_LINE_MAT
    );
    stem.position.set(0, 1.40, 0);
    car.add(stem);
  }

  car.userData = { phoneMat };
  return car;
}

export function buildHighwayWorld() {
  const group = new THREE.Group();

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    createToonMaterial(0x7c97b8)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.06;
  ground.receiveShadow = true;
  group.add(ground);

  const road = addInk(
    new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.16, 80), createToonMaterial(0x465468)),
    { edges: true }
  );
  group.add(road);

  const stripeGeo = new THREE.BoxGeometry(0.11, 0.02, 1.4);
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf4f1ea });
  const stripeCoords = [];
  for (let z = -34; z <= 34; z += 3.2) {
    for (const x of [-1.85, 0, 1.85]) stripeCoords.push([x, z]);
  }
  const stripes = new THREE.InstancedMesh(stripeGeo, stripeMat, stripeCoords.length);
  const sDummy = new THREE.Object3D();
  stripeCoords.forEach(([x, z], i) => {
    sDummy.position.set(x, 0.09, z);
    sDummy.updateMatrix();
    stripes.setMatrixAt(i, sDummy.matrix);
  });
  group.add(stripes);

  const railMat = createToonMaterial(0xcbd5e1);
  for (const x of [-3.95, 3.95]) {
    const rail = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 80), railMat));
    rail.position.set(x, 0.28, 0);
    group.add(rail);
  }

  const ribbonMat = createRoadRibbonMaterial();
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 74), ribbonMat);
  ribbon.rotation.x = -Math.PI / 2;
  ribbon.position.y = 0.12;
  group.add(ribbon);

  // Real Kenney Commercial Buildings & Skyscrapers flanking the highway!
  const bTypes = [
    'building-skyscraper-a', 'building-a', 'building-skyscraper-b',
    'building-b', 'building-d', 'building-f',
  ];
  for (let i = 0; i < 10; i++) {
    const z = -27 + i * 6.0;
    const bL = spawnAsset(bTypes[i % bTypes.length], { targetHeight: 7.5 + (i % 3) * 3.2, edgeThreshold: 24 });
    bL.position.set(-7.6, 0, z);
    bL.rotation.y = Math.PI / 2;
    group.add(bL);

    const bR = spawnAsset(bTypes[(i + 2) % bTypes.length], { targetHeight: 8.0 + ((i + 1) % 3) * 3.0, edgeThreshold: 24 });
    bR.position.set(7.6, 0, z);
    bR.rotation.y = -Math.PI / 2;
    group.add(bR);

    if (i % 2 === 0) {
      const lampL = spawnAsset('light-curved', { targetHeight: 3.4 });
      lampL.position.set(-4.35, 0.08, z);
      lampL.rotation.y = Math.PI / 2;
      group.add(lampL);

      const lampR = spawnAsset('light-curved', { targetHeight: 3.4 });
      lampR.position.set(4.35, 0.08, z);
      lampR.rotation.y = -Math.PI / 2;
      group.add(lampR);
    }
  }

  // Diverse Kenney vehicle fleet (sedans, SUVs, taxis, hatchbacks, vans, delivery trucks)
  const lanes = [-2.65, -0.92, 0.92, 2.65];
  const cars = [];
  for (let i = 0; i < 28; i++) {
    const lane = lanes[i % 4];
    const row = Math.floor(i / 4);
    const car = buildVehicle(VEHICLE_TYPES[i % VEHICLE_TYPES.length], true);
    const baseZ = -22 + row * 6.2 + (i % 4) * 1.1;
    car.position.set(lane, 0.08, baseZ);
    group.add(car);
    cars.push({ mesh: car, lane, baseZ });
  }

  group.userData = { ribbonMat, ribbon, cars };
  return group;
}

export function buildDashboardPhone() {
  const group = new THREE.Group();

  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    createToonMaterial(0x7c97b8)
  );
  wall.position.set(0, 0, -2.5);
  wall.receiveShadow = true;
  group.add(wall);

  const dash = addInk(
    new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.4, 2.4), createToonMaterial(0x3a4a63))
  );
  dash.position.set(0, -2.2, -0.6);
  group.add(dash);

  const wheel = addInk(
    new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.12, 14, 36), createToonMaterial(0x283344)),
    { edges: false, hull: true }
  );
  wheel.position.set(-1.7, -1.75, 0.65);
  group.add(wheel);

  const phoneGroup = new THREE.Group();
  const bodyGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(2.05, 3.6, 0.22), {
    depth: 0.16,
    bevelEnabled: false,
  });
  bodyGeo.translate(0, 0, -0.08);
  const body = addInk(new THREE.Mesh(bodyGeo, createToonMaterial(0x2d3748)), { edges: true, threshold: 20 });
  phoneGroup.add(body);

  const screen = addInk(
    new THREE.Mesh(new THREE.PlaneGeometry(1.80, 3.22), new THREE.MeshBasicMaterial({ map: makePhoneMapTexture(true) })),
    { edges: true }
  );
  screen.position.z = 0.09;
  phoneGroup.add(screen);

  const highlightMat = new THREE.MeshBasicMaterial({
    color: 0xd9f99d,
    transparent: true,
    opacity: 0.45,
  });
  const highlightBox = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 1.35), highlightMat);
  highlightBox.position.set(0, 0.55, 0.11);
  phoneGroup.add(highlightBox);

  const radarMat = createRadarRingMaterial('#A78BFA');
  const radar = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), radarMat);
  radar.position.set(0, 0.45, -0.35);
  phoneGroup.add(radar);

  phoneGroup.position.set(0, 0.35, 0);
  group.add(phoneGroup);

  group.userData = { phoneGroup, radarMat, highlightMat };
  return group;
}

export function buildPhoneSatelliteRig() {
  const group = new THREE.Group();

  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 32),
    createToonMaterial(0x7c97b8)
  );
  backdrop.position.set(0, 0, -2.6);
  backdrop.receiveShadow = true;
  group.add(backdrop);

  const phone = new THREE.Group();
  const bodyGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(1.5, 2.55, 0.18), {
    depth: 0.14,
    bevelEnabled: false,
  });
  bodyGeo.translate(0, 0, -0.07);
  const frame = addInk(new THREE.Mesh(bodyGeo, createToonMaterial(0x2d3748)));
  phone.add(frame);
  const screen = addInk(
    new THREE.Mesh(new THREE.PlaneGeometry(1.30, 2.25), new THREE.MeshBasicMaterial({ map: makePhoneMapTexture(false) }))
  );
  screen.position.z = 0.08;
  phone.add(screen);
  phone.position.set(0, -1.7, 0);
  phone.rotation.x = -0.25;
  group.add(phone);

  const radarMat = createRadarRingMaterial('#DDD6FE');
  const radar = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), radarMat);
  radar.position.set(0, -1.5, -0.3);
  group.add(radar);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.24, 4.4, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.62 })
  );
  beam.position.set(0, 0.55, 0);
  group.add(beam);

  // Orbiting GPS Satellite using real Kenney satelliteDish_detailed.glb + solar wings!
  const sat = new THREE.Group();
  const satBody = addInk(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), createToonMaterial(0xf0be49)));
  sat.add(satBody);
  const wingMat = createToonMaterial(0x4b9ce2);
  for (const sx of [-1.55, 1.55]) {
    const wing = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.76), wingMat));
    wing.position.x = sx;
    sat.add(wing);
  }
  const dish = spawnAsset('satelliteDish_detailed', { targetHeight: 0.9, groundAlign: false });
  dish.position.set(0, -0.68, 0);
  dish.rotation.x = Math.PI;
  sat.add(dish);
  sat.position.set(0, 2.85, 0);
  sat.rotation.set(0.22, 0.35, -0.14);
  group.add(sat);

  group.userData = { phone, sat, radarMat };
  return group;
}

export function buildCityTelemetryGrid() {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 46),
    createToonMaterial(0x7c97b8)
  );
  base.rotation.x = -Math.PI / 2;
  base.receiveShadow = true;
  group.add(base);

  const grid = new THREE.GridHelper(32, 32, 0x141821, 0x526b8c);
  grid.position.y = 0.02;
  group.add(grid);

  // Real Kenney miniature buildings for the city telemetry hub!
  const bPool = ['building-a', 'building-b', 'building-d', 'building-f', 'building-skyscraper-a', 'building-skyscraper-b'];
  const coords = [
    [-5.2, -5.2, 3.6], [-2.0, -5.2, 5.2], [2.0, -5.2, 3.2], [5.2, -5.2, 4.4],
    [-5.2, 2.2, 3.0], [-2.0, 2.2, 5.6], [2.0, 2.2, 3.6], [5.2, 2.2, 4.6],
    [-5.2, 5.4, 3.8], [5.2, 5.4, 3.4],
  ];
  coords.forEach(([x, z, h], idx) => {
    const b = spawnAsset(bPool[idx % bPool.length], { targetHeight: h, edgeThreshold: 24 });
    b.position.set(x, 0, z);
    group.add(b);
  });

  const cloudNode = addInk(
    new THREE.Mesh(new THREE.IcosahedronGeometry(0.92, 0), createToonMaterial(0x9d84d4)),
    { edges: true, threshold: 10, hull: true }
  );
  cloudNode.position.set(0, 6.4, 0);
  group.add(cloudNode);

  const arcOrigins = [
    [-6, -1.5], [-3.2, -1.5], [0, -1.5], [3.5, -1.5], [6, -1.5],
    [-1.5, -6], [-1.5, 4.5], [3.0, 4.5],
  ];
  const packets = [];
  const arcMat = new THREE.MeshBasicMaterial({ color: 0x141821, transparent: true, opacity: 0.55 });
  const pktMat = createToonMaterial(0xf0be49);

  arcOrigins.forEach(([ox, oz], idx) => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ox, 0.25, oz),
      new THREE.Vector3(ox * 0.45, 4.4, oz * 0.45),
      new THREE.Vector3(0, 6.4, 0)
    );
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.04, 8, false), arcMat);
    group.add(tube);

    const pkt = addInk(new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 14), pktMat), { edges: false, hull: true });
    group.add(pkt);
    packets.push({ pkt, curve, phase: idx * 0.17 });
  });

  group.userData = { cloudNode, packets };
  return group;
}

export function buildCoffeeStreet() {
  const group = new THREE.Group();

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 26),
    createToonMaterial(0x64748b)
  );
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  group.add(road);

  const sidewalk = addInk(
    new THREE.Mesh(new THREE.BoxGeometry(46, 0.24, 9.0), createToonMaterial(0xeae6dc))
  );
  sidewalk.position.set(0, 0.12, -6.4);
  group.add(sidewalk);

  // Cozy Coffee Shop built on real Kenney building-a + striped awning + real Kenney cup-coffee.glb sign!
  const shop = new THREE.Group();
  const cafeBldg = spawnAsset('building-a', { targetHeight: 4.8, edgeThreshold: 24 });
  cafeBldg.position.set(0, 0.24, -6.5);
  shop.add(cafeBldg);

  for (let i = 0; i < 6; i++) {
    const stripe = addInk(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.70, 0.12, 1.35),
        createToonMaterial(i % 2 === 0 ? 0xe05246 : 0xf7f5f0)
      )
    );
    stripe.position.set(-1.75 + i * 0.70, 2.35, -4.15);
    stripe.rotation.x = 0.28;
    shop.add(stripe);
  }

  // Real Kenney 3D Coffee Cup sign on roof!
  const coffeeCup = spawnAsset('cup-coffee', { targetHeight: 1.35, edgeThreshold: 22 });
  coffeeCup.position.set(0, 5.0, -5.8);
  shop.add(coffeeCup);

  group.add(shop);

  // Real Kenney suburban trees & curved streetlight
  for (const [tx, type, h] of [[-4.8, 'tree-large', 3.4], [4.8, 'tree-small', 2.8], [-8.0, 'tree-small', 3.0]]) {
    const tree = spawnAsset(type, { targetHeight: h, edgeThreshold: 28 });
    tree.position.set(tx, 0.24, -4.0);
    group.add(tree);
  }
  const lamp = spawnAsset('light-curved', { targetHeight: 3.6 });
  lamp.position.set(3.4, 0.24, -2.8);
  group.add(lamp);

  // Real Kenney Taxi crawling along at 5 mph & pulling over!
  const loneCar = buildVehicle('taxi', true);
  loneCar.rotation.y = Math.PI / 2;
  group.add(loneCar);

  group.userData = { loneCar };
  return group;
}

export function buildIsometricMapDiorama() {
  const group = new THREE.Group();

  const mapPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 44),
    createToonMaterial(0xdfe5ec)
  );
  mapPlane.rotation.x = -Math.PI / 2;
  mapPlane.receiveShadow = true;
  group.add(mapPlane);

  const bPool = ['building-a', 'building-b', 'building-d', 'building-f', 'building-type-a', 'building-type-c'];
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      if (gx === 0) continue;
      const h = 1.4 + ((Math.abs(gx * 7 + gz * 11)) % 4) * 0.75;
      const b = spawnAsset(bPool[Math.abs(gx * 3 + gz) % bPool.length], { targetHeight: h, edgeThreshold: 26 });
      b.position.set(gx * 3.2, 0, gz * 3.2);
      group.add(b);
    }
  }

  const ribbonMat = createRoadRibbonMaterial();
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 28), ribbonMat);
  ribbon.rotation.x = -Math.PI / 2;
  ribbon.position.y = 0.06;
  group.add(ribbon);

  const pulseMat = createRadarRingMaterial('#E05246');
  const pulse = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), pulseMat);
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.08;
  group.add(pulse);

  group.userData = { ribbonMat, pulseMat };
  return group;
}

export function buildBerlinStreetAndWagon() {
  const group = new THREE.Group();

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 68),
    createToonMaterial(0x64748b)
  );
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  group.add(road);

  const walkMat = createToonMaterial(0xeae6dc);
  for (const sx of [-7.5, 7.5]) {
    const sw = addInk(new THREE.Mesh(new THREE.BoxGeometry(5, 0.22, 68), walkMat));
    sw.position.set(sx, 0.11, 0);
    group.add(sw);
  }

  // Real Kenney European/Commercial & Suburban buildings lining Berlin avenue + real trees + streetlamps!
  const berlinBldgs = ['building-type-a', 'building-a', 'building-type-c', 'building-b', 'building-type-e', 'building-d'];
  for (let i = 0; i < 8; i++) {
    const z = -22 + i * 6.5;
    for (const side of [-1, 1]) {
      const h = 5.4 + (i % 3) * 1.4;
      const b = spawnAsset(berlinBldgs[(i + (side > 0 ? 2 : 0)) % berlinBldgs.length], {
        targetHeight: h,
        edgeThreshold: 24,
      });
      b.position.set(side * 9.5, 0.22, z);
      b.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(b);

      if (i % 2 === 0) {
        const tree = spawnAsset(i % 4 === 0 ? 'tree-large' : 'tree-small', { targetHeight: 3.1, edgeThreshold: 28 });
        tree.position.set(side * 6.0, 0.22, z);
        group.add(tree);
      } else {
        const lamp = spawnAsset('light-curved', { targetHeight: 3.6 });
        lamp.position.set(side * 5.6, 0.22, z);
        lamp.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        group.add(lamp);
      }
    }
  }

  // Iconic Berlin TV Tower (Fernsehturm)
  const tower = new THREE.Group();
  const shaft = addInk(
    new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.65, 16, 20), createToonMaterial(0xeae6dc)),
    { edges: false, hull: true }
  );
  shaft.position.y = 8;
  tower.add(shaft);
  const sphere = addInk(
    new THREE.Mesh(new THREE.SphereGeometry(1.45, 24, 24), createToonMaterial(0xcbd5e1)),
    { edges: false, hull: true }
  );
  sphere.position.y = 14.2;
  tower.add(sphere);
  const spire = addInk(
    new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 6.5, 12), createToonMaterial(0xe05246)),
    { edges: false, hull: true }
  );
  spire.position.y = 18.6;
  tower.add(spire);
  tower.position.set(0, 0, -28);
  group.add(tower);

  const ghostRibbonMat = createRoadRibbonMaterial();
  ghostRibbonMat.uniforms.uRedProgress.value = 1.0;
  const ghostRibbon = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 58), ghostRibbonMat);
  ghostRibbon.rotation.x = -Math.PI / 2;
  ghostRibbon.position.y = 0.05;
  ghostRibbon.visible = false;
  group.add(ghostRibbon);

  // Hero Little Red Wagon packed with 99 ink-outlined smartphones + real Kenney Artist Character!
  const wagonGroup = new THREE.Group();
  const bed = addInk(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.52, 2.3), createToonMaterial(0xe05246)));
  bed.position.y = 0.58;
  wagonGroup.add(bed);

  const wGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.14, 18);
  wGeo.rotateZ(Math.PI / 2);
  const wMat = createToonMaterial(0x283344);
  for (const [wx, wz] of [[-0.82, 0.78], [0.82, 0.78], [-0.82, -0.78], [0.82, -0.78]]) {
    const wh = addInk(new THREE.Mesh(wGeo, wMat), { edges: false, hull: true, thinHull: true });
    wh.position.set(wx, 0.26, wz);
    wagonGroup.add(wh);
  }

  const handle = addInk(
    new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 10), createToonMaterial(0x283344)),
    { edges: false, hull: true, thinHull: true }
  );
  handle.position.set(0, 1.05, 1.75);
  handle.rotation.x = 0.65;
  wagonGroup.add(handle);

  const phoneGeo = new THREE.BoxGeometry(0.15, 0.055, 0.27);
  const phoneMat = createToonMaterial(0x7fd4ff);
  const phones99 = new THREE.InstancedMesh(phoneGeo, phoneMat, 99);
  const phones99Ink = new THREE.InstancedMesh(phoneGeo, INK_HULL_THIN, 99);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 99; i++) {
    const layer = Math.floor(i / 25);
    const idx = i % 25;
    const gx = (idx % 5) - 2;
    const gz = Math.floor(idx / 5) - 2;
    const jitterX = Math.sin(i * 12.9) * 0.06;
    const jitterZ = Math.cos(i * 7.3) * 0.08;
    const dome = (1.0 - (Math.abs(gx) + Math.abs(gz)) * 0.11) * 0.22;
    dummy.position.set(gx * 0.25 + jitterX, 0.86 + layer * 0.09 + dome, gz * 0.38 + jitterZ);
    dummy.rotation.set(Math.sin(i * 3.1) * 0.22, Math.cos(i * 5.7) * 0.6, Math.sin(i * 2.3) * 0.2);
    dummy.updateMatrix();
    phones99.setMatrixAt(i, dummy.matrix);
    phones99Ink.setMatrixAt(i, dummy.matrix);
  }
  phones99.castShadow = true;
  wagonGroup.add(phones99);
  wagonGroup.add(phones99Ink);

  const wagonRadarMat = createRadarRingMaterial('#E05246');
  const wagonRadar = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), wagonRadarMat);
  wagonRadar.rotation.x = -Math.PI / 2;
  wagonRadar.position.y = 1.45;
  wagonGroup.add(wagonRadar);

  // Real Kenney stylized 3D character pulling the wagon!
  const artist = spawnAsset('character-male-a', { targetHeight: 2.15, edgeThreshold: 28 });
  artist.position.set(0, 0, 2.55);
  wagonGroup.add(artist);

  group.add(wagonGroup);
  group.userData = { wagonGroup, ghostRibbon, ghostRibbonMat, wagonRadarMat, artist };
  return group;
}

export function buildRerouteIntersection() {
  const group = new THREE.Group();

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 46),
    createToonMaterial(0x7c97b8)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const roadMat = createToonMaterial(0x465468);
  const mainAve = addInk(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 36), roadMat));
  group.add(mainAve);
  const crossAve = addInk(new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 3.8), roadMat));
  crossAve.position.z = 4.0;
  group.add(crossAve);

  const redMat = createRoadRibbonMaterial();
  redMat.uniforms.uRedProgress.value = 1.0;
  const redZone = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 16), redMat);
  redZone.rotation.x = -Math.PI / 2;
  redZone.position.set(0, 0.10, -5.0);
  group.add(redZone);

  const crossPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({ map: makeComicCrossTexture(), transparent: true })
  );
  crossPlane.rotation.x = -Math.PI / 2;
  crossPlane.position.set(0, 0.25, -4.0);
  group.add(crossPlane);

  // Real Kenney corner buildings
  const corners = [
    [-6.2, -4.2, 'building-a'], [6.2, -4.2, 'building-b'],
    [-6.6, 10.8, 'building-d'], [6.6, 10.8, 'building-f'],
  ];
  for (const [bx, bz, type] of corners) {
    const b = spawnAsset(type, { targetHeight: 3.4, edgeThreshold: 24 });
    b.position.set(bx, 0, bz);
    group.add(b);
  }

  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x5cb868 });
  for (const dir of [-1, 1]) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(dir * 0.7, 0.25, 11.5),
      new THREE.Vector3(dir * 0.7, 0.25, 4.0),
      new THREE.Vector3(dir * 10.5, 0.25, 4.0)
    );
    group.add(addInk(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.14, 10, false), arrowMat), { edges: false, hull: true, thinHull: true }));
  }

  const rerouteCars = [];
  for (let i = 0; i < 6; i++) {
    const dir = i % 2 === 0 ? -1 : 1;
    const car = buildVehicle(VEHICLE_TYPES[i % VEHICLE_TYPES.length], false);
    group.add(car);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(dir * 0.7, 0.08, 12.5),
      new THREE.Vector3(dir * 0.7, 0.08, 4.0),
      new THREE.Vector3(dir * 12.5, 0.08, 4.0)
    );
    rerouteCars.push({ mesh: car, curve, offset: (i * 0.18) % 1.0 });
  }

  group.userData = { redMat, rerouteCars, crossPlane };
  return group;
}
