import * as THREE from 'three';
import type { CustomModelController } from './customCharacter';
import { TextureLibrary } from './textures';
import {
  AVATARS,
  AvatarId,
  BOARDS,
  BoardId,
  NancyDressColorId,
  NancyDressId,
  ObstacleType,
  PowerupType,
  TrainVariant,
} from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftFoot?: THREE.Group;
  rightFoot?: THREE.Group;
  sprayCan?: THREE.Group;
  lathi?: THREE.Group;
  skateboard?: THREE.Group;
  jetpack?: THREE.Group;
  jetpackFlames?: THREE.Mesh[];
  dizzyStars?: THREE.Group;
  shadow: THREE.Mesh;
  customController?: CustomModelController;
  applyDressStyle?: (dressId: NancyDressId, colorId: NancyDressColorId) => void;
}

function createAthleticTorsoGeometry(): THREE.LatheGeometry {
  // Smooth organic tapered athletic upper body profile (pelvis seam -> waist -> chest -> deltoids -> collar)
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.175, 0.01),
    new THREE.Vector2(0.185, 0.12),
    new THREE.Vector2(0.162, 0.26), // athletic waist
    new THREE.Vector2(0.222, 0.44), // chest / lats
    new THREE.Vector2(0.232, 0.53), // broad shoulder line
    new THREE.Vector2(0.115, 0.59), // collarbone / neck base
    new THREE.Vector2(0.0, 0.6),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.scale(1.12, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

function createHumanHeadGeometry(): THREE.LatheGeometry {
  // Sculpted human skull + jawline + chin taper (no round lollipop ball!)
  const pts = [
    new THREE.Vector2(0.0, 0.065), // chin underside
    new THREE.Vector2(0.088, 0.085), // jawline
    new THREE.Vector2(0.145, 0.14), // lower cheeks
    new THREE.Vector2(0.172, 0.215), // cheekbones
    new THREE.Vector2(0.182, 0.295), // temples / brow
    new THREE.Vector2(0.168, 0.365), // upper forehead
    new THREE.Vector2(0.115, 0.415), // crown taper
    new THREE.Vector2(0.0, 0.43), // top of skull
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.scale(0.95, 1.0, 1.05);
  geo.computeVertexNormals();
  return geo;
}

function createHumanHand(skinMat: THREE.Material): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), skinMat);
  palm.scale.set(0.85, 1.15, 0.95);
  hand.add(palm);

  // Curled fingers mass + thumb so hand looks sculpted rather than a sphere
  const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.042, 6, 8), skinMat);
  fingers.position.set(0, -0.028, -0.015);
  fingers.rotation.z = Math.PI / 2;
  hand.add(fingers);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.028, 4, 8), skinMat);
  thumb.position.set(0.028, -0.01, -0.032);
  thumb.rotation.x = 0.6;
  hand.add(thumb);
  return hand;
}

export function createDizzyStarsHalo(): THREE.Group {
  const halo = new THREE.Group();
  const starShape = new THREE.Shape();
  const outerR = 0.072;
  const innerR = 0.032;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  starGeo.center();

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.65,
  });

  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.008, 6, 28),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.55 })
  );
  orbitRing.rotation.x = Math.PI / 2;
  halo.add(orbitRing);

  const count = 5;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.set(Math.cos(ang) * 0.32, Math.sin(ang * 2) * 0.025, Math.sin(ang) * 0.32);
    star.rotation.y = -ang;
    halo.add(star);
  }

  halo.position.set(0, 0.56, 0);
  halo.visible = false;
  return halo;
}

function createSneakerMesh(
  upperMat: THREE.Material,
  soleMat: THREE.Material,
  trimMat: THREE.Material
): THREE.Group {
  const shoe = new THREE.Group();

  const soleGeo = new THREE.CapsuleGeometry(0.064, 0.15, 8, 12);
  soleGeo.rotateX(Math.PI / 2);
  soleGeo.scale(1.12, 0.5, 1.0);
  const sole = new THREE.Mesh(soleGeo, soleMat);
  sole.position.set(0, 0.032, -0.042);
  sole.castShadow = true;
  shoe.add(sole);

  const upperGeo = new THREE.CapsuleGeometry(0.06, 0.125, 8, 12);
  upperGeo.rotateX(Math.PI / 2);
  upperGeo.scale(1.06, 0.85, 1.0);
  const upper = new THREE.Mesh(upperGeo, upperMat);
  upper.position.set(0, 0.07, -0.038);
  upper.castShadow = true;
  upper.receiveShadow = true;
  shoe.add(upper);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.075, 14), trimMat);
  cuff.position.set(0, 0.112, 0.012);
  cuff.castShadow = true;
  shoe.add(cuff);

  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), soleMat);
  toe.scale.set(1.04, 0.58, 0.85);
  toe.position.set(0, 0.052, -0.12);
  toe.castShadow = true;
  shoe.add(toe);

  return shoe;
}

export function createJetpackRig(): { group: THREE.Group; flames: THREE.Mesh[] } {
  const jet = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.25, metalness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.85 });
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.88 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf97316,
    emissiveIntensity: 2.5,
    roughness: 0.1,
  });

  const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.14), nozzleMat);
  manifold.position.set(0, 0.34, 0.22);
  jet.add(manifold);

  const flames: THREE.Mesh[] = [];
  [-0.11, 0.11].forEach((tx) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.36, 14), bodyMat);
    tank.position.set(tx, 0.33, 0.25);
    jet.add(tank);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), trimMat);
    cap.position.set(tx, 0.51, 0.25);
    jet.add(cap);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.062, 0.09, 12), nozzleMat);
    nozzle.position.set(tx, 0.12, 0.25);
    jet.add(nozzle);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.32, 10), flameMat);
    flame.rotation.x = Math.PI;
    flame.position.set(tx, -0.07, 0.25);
    jet.add(flame);
    flames.push(flame);
  });

  return { group: jet, flames };
}

export function createSkateboard(tex: TextureLibrary, boardId: BoardId = 'desi_surf'): THREE.Group {
  const cfg = BOARDS.find((b) => b.id === boardId) || BOARDS[0];
  const board = new THREE.Group();

  const deckMat = new THREE.MeshPhysicalMaterial({
    color: boardId === 'desi_surf' ? 0xffffff : cfg.deckHex,
    map: boardId === 'desi_surf' ? tex.skateboardDeck : null,
    roughness: 0.28,
    metalness: 0.28,
    clearcoat: 0.75,
    clearcoatRoughness: 0.16,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: cfg.trimHex, roughness: 0.24, metalness: 0.72 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: cfg.glowHex,
    emissive: cfg.glowHex,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });

  const centerDeck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.96), deckMat);
  centerDeck.position.y = 0.16;
  centerDeck.castShadow = true;
  board.add(centerDeck);

  [-0.22, 0.22].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.052, 0.94), trimMat);
    rail.position.set(rx, 0.16, 0);
    board.add(rail);
  });

  [-0.52, 0.52].forEach((zOff) => {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.042, 16), deckMat);
    tip.position.set(0, 0.2, zOff);
    tip.rotation.x = zOff < 0 ? -0.26 : 0.26;
    board.add(tip);
  });

  [-0.36, 0.36].forEach((tz) => {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 10), metalMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.095, tz);
    board.add(axle);

    [-0.22, 0.22].forEach((wx) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 14), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.095, tz);
      board.add(wheel);
    });
  });

  return board;
}

export function createHeroRunner(
  tex: TextureLibrary,
  avatarId: AvatarId = 'nancy',
  boardId: BoardId = 'desi_surf'
): CharacterRig {
  const cfg = AVATARS.find((a) => a.id === avatarId) || AVATARS[0];
  const root = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.radialShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(1.06);
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skinHex, roughness: 0.52, metalness: 0.02 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: cfg.jacketHex, roughness: 0.62, metalness: 0.06 });
  const accentMat = new THREE.MeshStandardMaterial({ color: cfg.accentHex, roughness: 0.56, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: cfg.pantsColor,
    map: tex.denimFabric,
    roughness: 0.76,
    metalness: 0.04,
  });
  const sneakerWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36, metalness: 0.05 });
  const sneakerAccent = new THREE.MeshStandardMaterial({ color: cfg.shoeHex, roughness: 0.32, metalness: 0.14 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x16161b, roughness: 0.65, metalness: 0.08 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.15 });

  // Seamless Torso + Pelvis Bridge (zero gap between torso and legs!)
  const torso = new THREE.Group();
  torso.position.y = 0.9;
  bodyPivot.add(torso);

  const torsoMesh = new THREE.Mesh(createAthleticTorsoGeometry(), jacketMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  // Pelvis / Shorts hip bridge smoothly blending waist into thigh sockets
  const pelvisGeo = new THREE.CylinderGeometry(0.185, 0.165, 0.16, 18);
  pelvisGeo.scale(1.12, 1.0, 0.74);
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.position.y = -0.02;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  torso.add(pelvis);

  // Jacket lower waist hem trim
  const waistHem = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.188, 0.045, 20), accentMat);
  waistHem.scale.set(1.12, 1, 0.74);
  waistHem.position.y = 0.045;
  torso.add(waistHem);

  // Smooth Shoulder Yoke & Hoodie Collar
  const yokeGeo = new THREE.SphereGeometry(0.24, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45);
  yokeGeo.scale(1.1, 0.52, 0.76);
  const yoke = new THREE.Mesh(yokeGeo, accentMat);
  yoke.position.set(0, 0.46, 0);
  torso.add(yoke);

  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.052, 12, 20, Math.PI * 1.4), accentMat);
  hood.position.set(0, 0.56, 0.05);
  hood.rotation.x = Math.PI * 0.48;
  hood.rotation.z = Math.PI * 0.8;
  torso.add(hood);

  const zipper = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.44, 4, 8), metalMat);
  zipper.position.set(0, 0.3, -0.158);
  torso.add(zipper);

  // Contoured Backpack resting flush against back
  const packGeo = new THREE.CapsuleGeometry(0.135, 0.2, 8, 14);
  packGeo.scale(1.12, 1.0, 0.62);
  const pack = new THREE.Mesh(packGeo, darkMat);
  pack.position.set(0, 0.32, 0.19);
  pack.castShadow = true;
  torso.add(pack);

  const sideCan1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.19, 12),
    new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.26, metalness: 0.7 })
  );
  sideCan1.position.set(-0.15, 0.33, 0.2);
  sideCan1.rotation.z = 0.14;
  torso.add(sideCan1);

  const sideCan2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.19, 12),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.26, metalness: 0.7 })
  );
  sideCan2.position.set(0.15, 0.33, 0.2);
  sideCan2.rotation.z = -0.14;
  torso.add(sideCan2);

  // End torso accessories

  // Sculpted Human Head + Seamless Neck
  const head = new THREE.Group();
  head.position.set(0, 0.58, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.095, 0.16, 16), skinMat);
  neck.position.y = 0.045;
  head.add(neck);

  const cranium = new THREE.Mesh(createHumanHeadGeometry(), skinMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Recessed Natural Almond Eyes + Eyebrows
  const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x1c1410 });
  const lashMat = new THREE.MeshBasicMaterial({ color: 0x16161b });
  [-0.06, 0.06].forEach((ex) => {
    const lash = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), lashMat);
    lash.position.set(ex, 0.236, -0.167);
    lash.scale.set(1.12, 0.92, 0.45);
    head.add(lash);

    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), eyeWhite);
    ew.position.set(ex, 0.234, -0.172);
    ew.scale.set(1.05, 0.85, 0.45);
    head.add(ew);

    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), irisMat);
    ep.position.set(ex, 0.234, -0.181);
    head.add(ep);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), eyeWhite);
    glint.position.set(ex + 0.005, 0.24, -0.193);
    head.add(glint);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.044, 4, 6), hairMat);
    brow.rotation.z = Math.PI / 2 + (ex < 0 ? 0.08 : -0.08);
    brow.position.set(ex, 0.275, -0.173);
    head.add(brow);
  });

  // Sculpted Nose Bridge, Mouth & Tucked Ears
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.036, 6, 8), skinMat);
  noseBridge.position.set(0, 0.205, -0.186);
  noseBridge.rotation.x = 0.25;
  head.add(noseBridge);

  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.03, 0.006, 6, 12, Math.PI * 0.72),
    new THREE.MeshBasicMaterial({ color: 0x7c2d12 })
  );
  smile.position.set(0, 0.145, -0.162);
  smile.rotation.z = Math.PI * 1.14;
  head.add(smile);

  [-0.172, 0.172].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), skinMat);
    ear.position.set(ex, 0.21, 0.01);
    ear.scale.set(0.45, 0.92, 0.72);
    head.add(ear);
  });

  // Avatar-Specific Hair & Headwear fitted tightly to the sculpted skull
  if (cfg.headwear === 'cap') {
    const hairFront = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), hairMat);
    hairFront.position.set(0, 0.31, -0.075);
    hairFront.scale.set(1.08, 0.5, 0.85);
    head.add(hairFront);

    const capMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 });
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capMat
    );
    capCrown.position.set(0, 0.26, 0.015);
    capCrown.scale.set(0.96, 0.98, 1.06);
    capCrown.rotation.x = 0.14;
    head.add(capCrown);

    const capBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.195, 0.02, 18, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
      sneakerWhite
    );
    capBrim.position.set(0, 0.255, 0.13);
    capBrim.rotation.x = 0.18;
    capBrim.rotation.y = Math.PI;
    head.add(capBrim);
  } else if (cfg.headwear === 'ponytail') {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.6),
      hairMat
    );
    hairCap.position.set(0, 0.255, 0.015);
    hairCap.scale.set(0.96, 1.0, 1.05);
    head.add(hairCap);

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.015, 8, 14), accentMat);
    band.position.set(0, 0.295, 0.185);
    head.add(band);

    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.22, 8, 12), hairMat);
    tail.position.set(0, 0.21, 0.25);
    tail.rotation.x = 0.65;
    head.add(tail);
  } else if (cfg.headwear === 'shades') {
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.192, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat
    );
    hairTop.position.set(0, 0.265, 0.015);
    hairTop.scale.set(0.98, 1.15, 1.06);
    head.add(hairTop);

    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 });
    [-0.062, 0.062].forEach((sx) => {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.02, 14), shadeMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(sx, 0.236, -0.186);
      head.add(lens);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.018), metalMat);
    bridge.position.set(0, 0.248, -0.19);
    head.add(bridge);
  } else if (cfg.headwear === 'turban') {
    const turbanMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 });
    const turbanCrown = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), turbanMat);
    turbanCrown.position.set(0, 0.32, 0.015);
    turbanCrown.scale.set(1.02, 0.82, 1.08);
    head.add(turbanCrown);

    const wrap1 = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.044, 10, 22), turbanMat);
    wrap1.position.set(0, 0.3, -0.005);
    wrap1.rotation.x = Math.PI / 2 + 0.18;
    wrap1.rotation.y = 0.18;
    head.add(wrap1);

    const wrap2 = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.044, 10, 22), turbanMat);
    wrap2.position.set(0, 0.3, -0.005);
    wrap2.rotation.x = Math.PI / 2 + 0.18;
    wrap2.rotation.y = -0.18;
    head.add(wrap2);

    const kalgiPin = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), metalMat);
    kalgiPin.position.set(0, 0.35, -0.215);
    head.add(kalgiPin);

    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.44),
      hairMat
    );
    beard.position.set(0, 0.2, -0.018);
    beard.scale.set(0.92, 1.02, 1.02);
    head.add(beard);
  }

  // Spinning 3D Dizzy Stars Halo attached above head (hidden until crash!)
  const dizzyStars = createDizzyStarsHalo();
  head.add(dizzyStars);

  // Seamless Connected Human Arms (Shoulder nested inside Torso + Tapered Sleeve + Elbow Ball + Tapered Forearm + Sculpted Hand!)
  function makeArm(side: -1 | 1) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.23, 0.495, 0);
    torso.add(shoulder);

    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), accentMat);
    shoulderBall.castShadow = true;
    shoulder.add(shoulderBall);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.24, 14), accentMat);
    upper.position.y = -0.12;
    upper.castShadow = true;
    upper.receiveShadow = true;
    shoulder.add(upper);

    const sleeveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.034, 14), jacketMat);
    sleeveCuff.position.y = -0.228;
    shoulder.add(sleeveCuff);

    const forearm = new THREE.Group();
    forearm.position.y = -0.24;
    shoulder.add(forearm);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), skinMat);
    forearm.add(elbowBall);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.039, 0.22, 14), skinMat);
    lower.position.y = -0.11;
    lower.castShadow = true;
    forearm.add(lower);

    const sweatband = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.042, 0.044, 12), sneakerAccent);
    sweatband.position.y = -0.192;
    forearm.add(sweatband);

    const hand = createHumanHand(skinMat);
    hand.position.y = -0.235;
    forearm.add(hand);

    return { shoulder, forearm, hand };
  }

  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);

  const sprayCan = new THREE.Group();
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.15, 12), sneakerAccent);
  canBody.rotation.x = Math.PI / 2;
  sprayCan.add(canBody);
  const canCap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.034, 10), sneakerWhite);
  canCap.rotation.x = Math.PI / 2;
  canCap.position.z = -0.09;
  sprayCan.add(canCap);
  sprayCan.position.set(0, -0.02, -0.05);
  rightArmRig.hand.add(sprayCan);

  // Seamless Connected Human Legs (Nested Hip Ball + Tapered Thigh + Same-Cloth Knee Ball + Tapered Calf + Sneaker!)
  function makeLeg(side: -1 | 1) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.112, 0.87, 0);
    bodyPivot.add(hip);

    const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.094, 14, 12), pantsMat);
    hip.add(hipBall);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.075, 0.41, 16), pantsMat);
    thigh.position.y = -0.205;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    const shin = new THREE.Group();
    shin.position.y = -0.41;
    hip.add(shin);

    // Matching pants knee sphere keeps leg silhouette completely continuous at any bend angle
    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), pantsMat);
    kneeJoint.castShadow = true;
    shin.add(kneeJoint);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.053, 0.4, 16), pantsMat);
    calf.position.y = -0.2;
    calf.castShadow = true;
    calf.receiveShadow = true;
    shin.add(calf);

    const foot = new THREE.Group();
    foot.position.y = -0.4;
    shin.add(foot);

    const shoe = createSneakerMesh(sneakerAccent, sneakerWhite, sneakerWhite);
    shoe.position.y = -0.06;
    foot.add(shoe);

    return { hip, shin, foot };
  }

  const leftLegRig = makeLeg(-1);
  const rightLegRig = makeLeg(1);

  const skateboard = createSkateboard(tex, boardId);
  skateboard.visible = false;
  root.add(skateboard);

  const jetRig = createJetpackRig();
  jetRig.group.visible = false;
  torso.add(jetRig.group);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm: leftArmRig.shoulder,
    rightArm: rightArmRig.shoulder,
    leftForearm: leftArmRig.forearm,
    rightForearm: rightArmRig.forearm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftShin: leftLegRig.shin,
    rightShin: rightLegRig.shin,
    leftFoot: leftLegRig.foot,
    rightFoot: rightLegRig.foot,
    sprayCan,
    skateboard,
    jetpack: jetRig.group,
    jetpackFlames: jetRig.flames,
    dizzyStars,
    shadow,
  };
}

export function createIndianPolice(tex: TextureLibrary): CharacterRig {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({
      map: tex.radialShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb97848, roughness: 0.56, metalness: 0.02 });
  const khakiMat = new THREE.MeshStandardMaterial({ map: tex.khakiFabric, roughness: 0.76, metalness: 0.04 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2b1b12, roughness: 0.34, metalness: 0.14 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.26, metalness: 0.22 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.2, metalness: 0.92 });
  const redRibbonMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55, metalness: 0.08 });
  const navyBandMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6, metalness: 0.05 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72, metalness: 0.05 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x784822, roughness: 0.55, metalness: 0.05 });

  // Seamless Broad-Shouldered Khaki Torso + Pelvis Bridge
  const torso = new THREE.Group();
  torso.position.y = 0.92;
  bodyPivot.add(torso);

  const torsoGeo = createAthleticTorsoGeometry();
  torsoGeo.scale(1.12, 1.04, 1.15);
    const shirt = new THREE.Mesh(torsoGeo, khakiMat);
  shirt.castShadow = true;
  shirt.receiveShadow = true;
  torso.add(shirt);

  const pelvisGeo = new THREE.CylinderGeometry(0.205, 0.185, 0.16, 18);
  pelvisGeo.scale(1.15, 1.0, 0.8);
  const pelvis = new THREE.Mesh(pelvisGeo, khakiMat);
  pelvis.position.y = -0.02;
  pelvis.castShadow = true;
  torso.add(pelvis);

  [0.2, 0.33, 0.46].forEach((by) => {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), brassMat);
    btn.position.set(0, by, -0.195);
    torso.add(btn);
  });

  [-0.22, 0.22].forEach((ex) => {
    const ep = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.085, 6, 8), navyBandMat);
    ep.rotation.x = Math.PI / 2;
    ep.position.set(ex, 0.6, 0);
    torso.add(ep);
    const star = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 6), brassMat);
    star.position.set(ex, 0.625, 0);
    torso.add(star);
  });

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.08, 20), leatherMat);
  belt.scale.set(1.15, 1, 0.82);
  belt.position.y = 0.06;
  torso.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.03), brassMat);
  buckle.position.set(0, 0.06, -0.19);
  torso.add(buckle);

  const crossStrap = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.026, 8, 22), leatherMat);
  crossStrap.position.set(0, 0.34, 0);
  crossStrap.rotation.y = Math.PI / 2;
  crossStrap.rotation.x = 0.62;
  crossStrap.scale.set(0.75, 1.15, 1);
  torso.add(crossStrap);

  const whistle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.068, 10),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
  );
  whistle.rotation.z = Math.PI / 2;
  whistle.position.set(-0.08, 0.46, -0.19);
  torso.add(whistle);

  // Sculpted Head + Peaked Cap + Handlebar Moustache
  const head = new THREE.Group();
  head.position.set(0, 0.61, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.105, 0.15, 14), skinMat);
  neck.position.y = 0.045;
  head.add(neck);

  const skullGeo = createHumanHeadGeometry();
  skullGeo.scale(1.06, 1.02, 1.04);
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.castShadow = true;
  head.add(skull);

  [-0.068, 0.068].forEach((ex) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.022, 14), bootMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(ex, 0.24, -0.19);
    head.add(lens);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.018), brassMat);
  bridge.position.set(0, 0.252, -0.195);
  head.add(bridge);

  [-1, 1].forEach((side) => {
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.07, 6, 8), hairMat);
    stache.position.set(side * 0.05, 0.155, -0.188);
    stache.rotation.z = side * 1.15;
    head.add(stache);
  });

  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.2, 0.08, 20), redRibbonMat);
  capBand.position.set(0, 0.35, 0.01);
  head.add(capBand);

  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.205, 0.105, 20), khakiMat);
  capCrown.position.set(0, 0.435, 0.025);
  capCrown.rotation.x = -0.1;
  capCrown.castShadow = true;
  head.add(capCrown);

  const capVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.215, 0.225, 0.02, 18, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
    bootMat
  );
  capVisor.position.set(0, 0.32, -0.085);
  capVisor.rotation.x = 0.2;
  head.add(capVisor);

  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.024, 12), brassMat);
  crest.rotation.x = Math.PI / 2;
  crest.position.set(0, 0.405, -0.21);
  head.add(crest);

  // Seamless Connected Police Arms
  function makeArm(side: -1 | 1) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.265, 0.515, 0);
    torso.add(shoulder);

    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), khakiMat);
    shoulder.add(shoulderBall);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.064, 0.24, 14), khakiMat);
    sleeve.position.y = -0.12;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const forearm = new THREE.Group();
    forearm.position.y = -0.24;
    shoulder.add(forearm);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), skinMat);
    forearm.add(elbowBall);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.22, 14), skinMat);
    lower.position.y = -0.11;
    lower.castShadow = true;
    forearm.add(lower);

    const hand = createHumanHand(skinMat);
    hand.position.y = -0.235;
    forearm.add(hand);

    return { shoulder, forearm, hand };
  }

  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);

  const lathi = new THREE.Group();
  const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.92, 10), woodMat);
  baton.rotation.x = Math.PI / 2;
  baton.position.z = -0.26;
  baton.castShadow = true;
  lathi.add(baton);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.09, 10), brassMat);
  ferrule.rotation.x = Math.PI / 2;
  ferrule.position.z = -0.7;
  lathi.add(ferrule);
  rightArmRig.hand.add(lathi);

  // Seamless Connected Police Legs + Boots
  function makeLeg(side: -1 | 1) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125, 0.89, 0);
    bodyPivot.add(hip);

    const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.102, 14, 12), khakiMat);
    hip.add(hipBall);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.082, 0.42, 16), khakiMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    const shin = new THREE.Group();
    shin.position.y = -0.42;
    hip.add(shin);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), khakiMat);
    kneeJoint.castShadow = true;
    shin.add(kneeJoint);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.06, 0.4, 16), khakiMat);
    calf.position.y = -0.2;
    calf.castShadow = true;
    calf.receiveShadow = true;
    shin.add(calf);

    const foot = new THREE.Group();
    foot.position.y = -0.4;
    shin.add(foot);

    const boot = createSneakerMesh(bootMat, bootMat, bootMat);
    boot.position.y = -0.06;
    foot.add(boot);

    return { hip, shin, foot };
  }

  const leftLegRig = makeLeg(-1);
  const rightLegRig = makeLeg(1);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm: leftArmRig.shoulder,
    rightArm: rightArmRig.shoulder,
    leftForearm: leftArmRig.forearm,
    rightForearm: rightArmRig.forearm,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftShin: leftLegRig.shin,
    rightShin: rightLegRig.shin,
    leftFoot: leftLegRig.foot,
    rightFoot: rightLegRig.foot,
    lathi,
    shadow,
  };
}

export const TRAIN_WIDTH = 2.58;
export const TRAIN_HEIGHT = 3.35;
export const TRAIN_LENGTH = 14.4;

export function createTrainCar(
  tex: TextureLibrary,
  variant: TrainVariant,
  hasRamp: boolean,
  hasGraffiti = false
): THREE.Group {
  const group = new THREE.Group();

  const sideTex = hasGraffiti ? tex.trainSides.icf_graffiti : tex.trainSides[variant];
  const frontTex = tex.trainFronts[variant];

  const sideMat = new THREE.MeshPhysicalMaterial({
    map: sideTex,
    roughness: 0.28,
    metalness: 0.42,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.55,
  });
  const frontMat = new THREE.MeshPhysicalMaterial({
    map: frontTex,
    roughness: 0.26,
    metalness: 0.44,
    clearcoat: 0.76,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.55,
  });
  const roofMat = new THREE.MeshPhysicalMaterial({
    map: tex.trainRoof,
    roughness: 0.36,
    metalness: 0.62,
    clearcoat: 0.45,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.35,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.82 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 2.35,
    roughness: 0.1,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.85,
    roughness: 0.16,
  });

  if (variant === 'tejas_orange') {
    // Vibrant Tejas Express Saffron-Orange & Deep Maroon Aerodynamic Coach (Zero White!)
    const hullLen = TRAIN_LENGTH - 2.6;
    const hullHeight = TRAIN_HEIGHT - 0.58;
    const saffronMat = new THREE.MeshPhysicalMaterial({
      color: 0xea580c,
      roughness: 0.26,
      metalness: 0.28,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.55,
    });
    const maroonMat = new THREE.MeshPhysicalMaterial({
      color: 0x581c2b,
      roughness: 0.3,
      metalness: 0.25,
      clearcoat: 0.8,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.45,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.18, metalness: 0.85 });
    const darkGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x090d16,
      roughness: 0.06,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.8,
    });

    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(TRAIN_WIDTH, hullHeight, hullLen),
      [sideMat, sideMat, maroonMat, steelMat, frontMat, frontMat]
    );
    hull.position.y = 0.48 + hullHeight / 2;
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    // Sleek Maroon-Gold Roof Fairing
    const roofCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(TRAIN_WIDTH * 0.47, TRAIN_WIDTH * 0.5, hullLen - 0.2, 16, 1, false, -Math.PI / 2, Math.PI),
      maroonMat
    );
    roofCrown.rotation.x = Math.PI / 2;
    roofCrown.scale.set(1, 1, 0.24);
    roofCrown.position.y = 0.48 + hullHeight - 0.02;
    roofCrown.castShadow = true;
    roofCrown.receiveShadow = true;
    group.add(roofCrown);

    // Aerodynamic Slanted Nose Cone at Front (+Z) & Rear (-Z)
    const noseShape = new THREE.Shape();
    noseShape.moveTo(0, 0);
    noseShape.lineTo(1.75, 0);
    noseShape.quadraticCurveTo(1.85, 0.65, 1.25, 1.35);
    noseShape.lineTo(0.25, hullHeight);
    noseShape.lineTo(0, hullHeight);
    noseShape.closePath();

    const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
      depth: TRAIN_WIDTH - 0.08,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 4,
    });
    noseGeo.translate(0, 0, -(TRAIN_WIDTH - 0.08) / 2);
    noseGeo.rotateY(-Math.PI / 2);

    const frontNose = new THREE.Mesh(noseGeo, saffronMat);
    frontNose.position.set(0, 0.48, hullLen / 2 - 0.04);
    frontNose.castShadow = true;
    frontNose.receiveShadow = true;
    group.add(frontNose);

    // Maroon Nose Apron & Gold Sunburst Trim
    const maroonApron = new THREE.Mesh(
      new THREE.BoxGeometry(TRAIN_WIDTH - 0.04, 0.62, 1.45),
      maroonMat
    );
    maroonApron.position.set(0, 0.96, hullLen / 2 + 0.72);
    maroonApron.rotation.x = 0.28;
    maroonApron.castShadow = true;
    group.add(maroonApron);

    const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(TRAIN_WIDTH, 0.1, 1.38), goldMat);
    goldTrim.position.set(0, 1.34, hullLen / 2 + 0.62);
    goldTrim.rotation.x = 0.28;
    group.add(goldTrim);

    // Wraparound Smoked-Black Aerodynamic Windshield
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(TRAIN_WIDTH - 0.24, 0.92, 0.85),
      darkGlassMat
    );
    visor.position.set(0, 2.38, hullLen / 2 + 0.36);
    visor.rotation.x = -0.62;
    group.add(visor);

    [-0.78, 0.78].forEach((hx) => {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.14), headlightMat);
      slit.position.set(hx, 1.32, hullLen / 2 + 1.46);
      slit.rotation.y = hx < 0 ? 0.18 : -0.18;
      group.add(slit);
    });

    const topLed = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.15), headlightMat);
    topLed.position.set(0, 3.05, hullLen / 2 + 0.12);
    group.add(topLed);

    const rearNose = new THREE.Mesh(noseGeo, saffronMat);
    rearNose.rotation.y = Math.PI;
    rearNose.position.set(0, 0.48, -hullLen / 2 + 0.04);
    rearNose.castShadow = true;
    rearNose.receiveShadow = true;
    group.add(rearNose);
  } else {
    // Classic Indian Railways ICF / LHB / Freight Coach
    const hullHeight = TRAIN_HEIGHT - 0.58;
    const hullGeo = new THREE.BoxGeometry(TRAIN_WIDTH, hullHeight, TRAIN_LENGTH);
    const hull = new THREE.Mesh(hullGeo, [sideMat, sideMat, roofMat, steelMat, frontMat, frontMat]);
    hull.position.y = 0.48 + hullHeight / 2;
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    const roofCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(TRAIN_WIDTH * 0.48, TRAIN_WIDTH * 0.5, TRAIN_LENGTH - 0.2, 12, 1, false, -Math.PI / 2, Math.PI),
      roofMat
    );
    roofCrown.rotation.x = Math.PI / 2;
    roofCrown.scale.set(1, 1, 0.22);
    roofCrown.position.y = 0.48 + hullHeight - 0.02;
    roofCrown.castShadow = true;
    roofCrown.receiveShadow = true;
    group.add(roofCrown);

    [-4.2, 0, 4.2].forEach((vz) => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.5), steelMat);
      vent.position.set(0, TRAIN_HEIGHT + 0.04, vz);
      vent.castShadow = true;
      vent.receiveShadow = true;
      group.add(vent);
    });

    const zFront = TRAIN_LENGTH / 2 + 0.03;
    [-0.78, 0.78].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12), headlightMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(hx, 1.55, zFront);
      group.add(hl);

      const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), tailLightMat);
      tl.rotation.x = Math.PI / 2;
      tl.position.set(hx, 1.55, -zFront);
      group.add(tl);
    });

    const topLight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.1), headlightMat);
    topLight.position.set(0, 3.08, zFront);
    group.add(topLight);
  }

  // Bogies & Steel Wheels underneath
  [-4.4, 4.4].forEach((bz) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.36, 2.7), steelMat);
    frame.position.set(0, 0.32, bz);
    group.add(frame);

    [-1.02, 1.02].forEach((wx) => {
      [-0.8, 0.8].forEach((wz) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 14), steelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.28, bz + wz);
        group.add(wheel);
      });
    });
  });

  // Climbable Ramp
  if (hasRamp) {
    const rampLen = 6.0;
    const rampHeight = TRAIN_HEIGHT;
    const rampAngle = Math.atan2(rampHeight, rampLen);
    const hyp = Math.hypot(rampLen, rampHeight);

    const rampGroup = new THREE.Group();
    const rampDeckMat = new THREE.MeshStandardMaterial({
      map: tex.barricade,
      roughness: 0.55,
      metalness: 0.2,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(TRAIN_WIDTH * 0.92, 0.22, hyp), rampDeckMat);
    deck.rotation.x = rampAngle;
    deck.position.set(0, rampHeight / 2 - 0.05, TRAIN_LENGTH / 2 + rampLen / 2);
    deck.castShadow = true;
    deck.receiveShadow = true;
    rampGroup.add(deck);

    [-1.12, 1.12].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, hyp), steelMat);
      rail.rotation.x = rampAngle;
      rail.position.set(rx, rampHeight / 2 + 0.08, TRAIN_LENGTH / 2 + rampLen / 2);
      rampGroup.add(rail);
    });

    group.add(rampGroup);
  }

  return group;
}

export function createObstacle(tex: TextureLibrary, type: ObstacleType): THREE.Group {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.05 });

  if (type === 'low_barricade') {
    const boardMat = new THREE.MeshStandardMaterial({ map: tex.barricade, roughness: 0.5, metalness: 0.15 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.72, 0.22), boardMat);
    board.position.y = 0.88;
    board.castShadow = true;
    board.receiveShadow = true;
    group.add(board);

    [-0.95, 0.95].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.75, 0.18), steelMat);
      leg.position.set(lx, 0.38, 0);
      leg.castShadow = true;
      group.add(leg);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.55), concreteMat);
      foot.position.set(lx, 0.07, 0);
      group.add(foot);
    });
  } else if (type === 'high_gantry') {
    [-1.18, 1.18].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.1, 10), steelMat);
      post.position.set(px, 1.55, 0);
      post.castShadow = true;
      group.add(post);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.36), concreteMat);
      base.position.set(px, 0.11, 0);
      group.add(base);
    });

    const signMat = new THREE.MeshStandardMaterial({ map: tex.gantrySign, roughness: 0.4, metalness: 0.2 });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.28), signMat);
    beam.position.set(0, 2.05, 0);
    beam.castShadow = true;
    group.add(beam);

    [-0.7, 0, 0.7].forEach((cx) => {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.35, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
      );
      strip.position.set(cx, 1.48, 0);
      group.add(strip);
    });
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.15), concreteMat);
    base.position.y = 0.475;
    base.castShadow = true;
    group.add(base);

    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.8, 0.38), steelMat);
    mast.position.y = 2.35;
    mast.castShadow = true;
    group.add(mast);

    const signalHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 1.25, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.4 })
    );
    signalHousing.position.set(0, 3.1, 0.18);
    group.add(signalHousing);

    const redLamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2 })
    );
    redLamp.rotation.x = Math.PI / 2;
    redLamp.position.set(0, 3.38, 0.43);
    group.add(redLamp);

    const amberLamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.45 })
    );
    amberLamp.rotation.x = Math.PI / 2;
    amberLamp.position.set(0, 2.86, 0.43);
    group.add(amberLamp);
  }

  return group;
}

export function createCoinMesh(tex: TextureLibrary): THREE.Group {
  const group = new THREE.Group();
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.2, metalness: 0.94 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex.coinFace,
    roughness: 0.16,
    metalness: 0.9,
    emissive: 0xb45309,
    emissiveIntensity: 0.36,
  });

  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 20), [edgeMat, faceMat, faceMat]);
  coin.rotation.x = Math.PI / 2;
  group.add(coin);

  return group;
}

export function createPowerupMesh(type: PowerupType): THREE.Group {
  const group = new THREE.Group();

  if (type === 'magnet') {
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.68,
    });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.16, metalness: 0.92 });

    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.11, 10, 20, Math.PI), redMat);
    arc.rotation.z = Math.PI;
    group.add(arc);

    [-0.34, 0.34].forEach((tx) => {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 10), silverMat);
      tip.position.set(tx, 0.1, 0);
      group.add(tip);
    });
  } else if (type === 'jetpack') {
    const tankMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.7,
      roughness: 0.24,
      metalness: 0.75,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.85,
    });
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.9,
    });

    [-0.17, 0.17].forEach((tx) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 14), tankMat);
      tank.position.set(tx, 0.04, 0);
      group.add(tank);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), goldMat);
      cap.position.set(tx, 0.3, 0);
      group.add(cap);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 10), flameMat);
      flame.rotation.x = Math.PI;
      flame.position.set(tx, -0.34, 0);
      group.add(flame);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.16), goldMat);
    bridge.position.set(0, 0.08, 0);
    group.add(bridge);
  } else if (type === 'sneakers') {
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.35,
    });
    const springMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.9,
    });
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.56), bootMat);
    shoe.position.set(0, 0.14, 0);
    group.add(shoe);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.22, 12), bootMat);
    cuff.position.set(0, 0.32, 0.12);
    group.add(cuff);
    const spring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 18), springMat);
    spring.rotation.x = Math.PI / 2;
    spring.position.set(0, -0.06, 0);
    group.add(spring);
    const spring2 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 18), springMat);
    spring2.rotation.x = Math.PI / 2;
    spring2.position.set(0, -0.18, 0);
    group.add(spring2);
  } else if (type === 'mystery_box') {
    const boxMat = new THREE.MeshPhysicalMaterial({
      color: 0x7c3aed,
      emissive: 0x5b21b6,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.45,
      clearcoat: 0.85,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.18,
      metalness: 0.88,
    });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.66), boxMat);
    group.add(crate);
    const bandA = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.7), ribbonMat);
    group.add(bandA);
    const bandB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.7, 0.7), ribbonMat);
    group.add(bandB);
    const topGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), ribbonMat);
    topGem.position.y = 0.44;
    group.add(topGem);
  } else {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.25,
      roughness: 0.18,
      metalness: 0.82,
    });
    const oct = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat);
    group.add(oct);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.055, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.05 })
    );
    group.add(ring);
  }

  return group;
}

export function createOheGantry(): THREE.Group {
  const group = new THREE.Group();
  const galvMat = new THREE.MeshStandardMaterial({ color: 0x7c8794, roughness: 0.45, metalness: 0.72 });
  const insulatorMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.3, metalness: 0.15 });

  [-5.1, 5.1].forEach((mx) => {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.8, 0.24), galvMat);
    mast.position.set(mx, 3.4, 0);
    mast.castShadow = true;
    group.add(mast);
  });

  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.24, 0.22), galvMat);
  crossBeam.position.set(0, 6.2, 0);
  crossBeam.castShadow = true;
  group.add(crossBeam);

  [-3.0, 0, 3.0].forEach((lx) => {
    const dropper = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8), insulatorMat);
    dropper.position.set(lx, 5.85, 0);
    group.add(dropper);
  });

  return group;
}

// Real-Life Soft Volumetric Cumulus Cloud Layer
export function createCloudCluster(tex: TextureLibrary, variantIdx = 0): THREE.Group {
  const group = new THREE.Group();
  const spriteTex = tex.cloudSprites[variantIdx % tex.cloudSprites.length];
  const cloudMat = new THREE.MeshBasicMaterial({
    map: spriteTex,
    transparent: true,
    depthWrite: false,
    fog: false,
    opacity: 0.94,
  });

  // Layered overlapping soft planes give realistic atmospheric depth & parallax
  const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), cloudMat);
  group.add(frontPlane);

  const depthPlane = new THREE.Mesh(new THREE.PlaneGeometry(19, 9.5), cloudMat);
  depthPlane.position.set(3.2, 1.1, -2.5);
  group.add(depthPlane);

  return group;
}

// Textured Multi-Story Indian City Apartment / Bazaar Building + Rooftop Water Tank!
export function createIndianCityHouse(tex: TextureLibrary, variantIdx: number, facingSide: -1 | 1): THREE.Group {
  const group = new THREE.Group();
  const wallTex = tex.houseWalls[variantIdx % tex.houseWalls.length];
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 });
  const shopMat = new THREE.MeshStandardMaterial({ map: tex.shopFront, roughness: 0.72 });

  const width = 6.2;
  const height = 8.4 + (variantIdx % 2) * 2.4;
  const depth = 11.5;

  // Upper residential floors with textured Indian balconies & shuttered windows
  const upper = new THREE.Mesh(new THREE.BoxGeometry(width, height - 2.8, depth), wallMat);
  upper.position.y = 2.8 + (height - 2.8) / 2;
  upper.castShadow = true;
  upper.receiveShadow = true;
  group.add(upper);

  // Ground-floor colorful Indian Bazaar shopfront
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.15, 2.8, depth),
    [shopMat, shopMat, roofMat, roofMat, wallMat, wallMat]
  );
  ground.position.y = 1.4;
  ground.castShadow = true;
  ground.receiveShadow = true;
  group.add(ground);

  // Rooftop parapet wall
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.55, depth + 0.3), roofMat);
  parapet.position.y = height + 0.25;
  parapet.castShadow = true;
  group.add(parapet);

  // Iconic Indian Black Sintex-style Overhead Water Tank on roof!
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.35, 14), tankMat);
  tank.position.set(facingSide * 1.1, height + 1.15, -1.8);
  tank.castShadow = true;
  group.add(tank);

  return group;
}

// Textured Indian Village Cottage with Terracotta Khaprel Sloped Roof!
export function createVillageCottage(tex: TextureLibrary): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: tex.villageWall, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.terracottaRoof, roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.3, 7.6), wallMat);
  body.position.y = 1.65;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Pitched Indian Khaprel Roof (4-sided pyramid/gable)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.4, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.45;
  roof.castShadow = true;
  group.add(roof);

  return group;
}

export function createLushTree(isPalm: boolean): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a35, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: isPalm ? 0x22c55e : 0x16a34a,
    roughness: 0.78,
  });

  if (isPalm) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 5.8, 10), trunkMat);
    trunk.position.y = 2.9;
    trunk.rotation.z = 0.08;
    trunk.castShadow = true;
    group.add(trunk);

    for (let f = 0; f < 6; f++) {
      const frond = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.5), leafMat);
      frond.position.set(-0.2, 5.75, 0);
      frond.rotation.y = (f / 6) * Math.PI * 2;
      frond.rotation.z = 0.28;
      frond.castShadow = true;
      group.add(frond);
    }
  } else {
    // Lush Neem / Mango village tree with multi-cluster rounded canopy
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 3.2, 10), trunkMat);
    trunk.position.y = 1.6;
    trunk.castShadow = true;
    group.add(trunk);

    const puffs = [
      { x: 0, y: 3.9, z: 0, r: 1.65 },
      { x: -1.0, y: 3.4, z: 0.6, r: 1.15 },
      { x: 1.0, y: 3.5, z: -0.5, r: 1.2 },
    ];
    puffs.forEach((p) => {
      const c = new THREE.Mesh(new THREE.SphereGeometry(p.r, 12, 10), leafMat);
      c.position.set(p.x, p.y, p.z);
      c.castShadow = true;
      group.add(c);
    });
  }

  return group;
}
