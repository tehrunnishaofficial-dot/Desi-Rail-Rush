import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CharacterRig, createDizzyStarsHalo, createJetpackRig, createSkateboard } from './models';
import { TextureLibrary } from './textures';
import { BoardId, NANCY_DRESS_COLORS, NancyDressColorId, NancyDressId } from './types';

export type CustomPoseState =
  | 'title'
  | 'run'
  | 'jump'
  | 'slide'
  | 'skateboard'
  | 'jetpack'
  | 'busted';

export interface CustomAnimParams {
  state: CustomPoseState;
  dt: number;
  runPhase: number;
  elapsed: number;
  playerVy: number;
  rollProgress: number;
  laneTilt: number;
  landingSquash: number;
}

export interface CustomModelController {
  mode: 'clips' | 'bones' | 'mesh';
  clipCount: number;
  boneCount: number;
  update: (params: CustomAnimParams) => void;
  dispose: () => void;
}

type BoneRole =
  | 'hips'
  | 'spine'
  | 'midSpine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftShoulder'
  | 'rightShoulder'
  | 'leftArm'
  | 'rightArm'
  | 'leftForeArm'
  | 'rightForeArm'
  | 'leftHand'
  | 'rightHand'
  | 'leftUpLeg'
  | 'rightUpLeg'
  | 'leftLeg'
  | 'rightLeg'
  | 'leftFoot'
  | 'rightFoot'
  | 'leftToe'
  | 'rightToe';

interface MappedBone {
  role: BoneRole;
  bone: THREE.Bone;
  restQuat: THREE.Quaternion;
  wRel: THREE.Quaternion;
  wRelInv: THREE.Quaternion;
  curRx: number;
  curRy: number;
  curRz: number;
}

const BONE_PATTERNS: Array<{ role: BoneRole; test: RegExp }> = [
  { role: 'hips', test: /^(hips?|pelvis|root_?jnt|bip\d*_?pelvis|mixamorig:?hips)$/i },
  { role: 'chest', test: /^(spine_?0?2|spine2|upper_?chest|chest|torso_?upper|mixamorig:?spine2)$/i },
  { role: 'midSpine', test: /^(spine_?0?1|spine1|mixamorig:?spine1)$/i },
  { role: 'spine', test: /^(spine|spine_?0?0|torso|abdomen|mixamorig:?spine)$/i },
  { role: 'neck', test: /^(neck(_?\d+)?|mixamorig:?neck)$/i },
  { role: 'head', test: /^(head|skull|mixamorig:?head)$/i },
  { role: 'leftShoulder', test: /^(left_?shoulder|clavicle_?l|shoulder_?l|l_?clavicle|mixamorig:?leftshoulder)$/i },
  { role: 'rightShoulder', test: /^(right_?shoulder|clavicle_?r|shoulder_?r|r_?clavicle|mixamorig:?rightshoulder)$/i },
  {
    role: 'leftUpLeg',
    test: /^(left_?up_?leg|up_?leg_?l|thigh_?l|upper_?leg_?l|l_?thigh|l_?upleg|left_?thigh|thigh\.l|leg_?upper_?l|mixamorig:?leftupleg)$/i,
  },
  {
    role: 'rightUpLeg',
    test: /^(right_?up_?leg|up_?leg_?r|thigh_?r|upper_?leg_?r|r_?thigh|r_?upleg|right_?thigh|thigh\.r|leg_?upper_?r|mixamorig:?rightupleg)$/i,
  },
  {
    role: 'leftLeg',
    test: /^(left_?leg|calf_?l|shin_?l|lower_?leg_?l|l_?calf|l_?shin|left_?shin|left_?calf|shin\.l|calf\.l|knee_?l|mixamorig:?leftleg)$/i,
  },
  {
    role: 'rightLeg',
    test: /^(right_?leg|calf_?r|shin_?r|lower_?leg_?r|r_?calf|r_?shin|right_?shin|right_?calf|shin\.r|calf\.r|knee_?r|mixamorig:?rightleg)$/i,
  },
  { role: 'leftFoot', test: /^(left_?foot|foot_?l|ankle_?l|l_?foot|foot\.l|mixamorig:?leftfoot)$/i },
  { role: 'rightFoot', test: /^(right_?foot|foot_?r|ankle_?r|r_?foot|foot\.r|mixamorig:?rightfoot)$/i },
  { role: 'leftToe', test: /^(left_?toe_?base|toe_?base_?l|left_?toe|toe_?l|mixamorig:?lefttoebase)$/i },
  { role: 'rightToe', test: /^(right_?toe_?base|toe_?base_?r|right_?toe|toe_?r|mixamorig:?righttoebase)$/i },
  {
    role: 'leftArm',
    test: /^(left_?arm|upper_?arm_?l|arm_?l|l_?upperarm|l_?arm|left_?upper_?arm|upperarm\.l|upper_arm\.l|mixamorig:?leftarm)$/i,
  },
  {
    role: 'rightArm',
    test: /^(right_?arm|upper_?arm_?r|arm_?r|r_?upperarm|r_?arm|right_?upper_?arm|upperarm\.r|upper_arm\.r|mixamorig:?rightarm)$/i,
  },
  {
    role: 'leftForeArm',
    test: /^(left_?forearm|forearm_?l|lower_?arm_?l|l_?forearm|l_?lowerarm|left_?lower_?arm|forearm\.l|lower_arm\.l|mixamorig:?leftforearm)$/i,
  },
  {
    role: 'rightForeArm',
    test: /^(right_?forearm|forearm_?r|lower_?arm_?r|r_?forearm|r_?lowerarm|right_?lower_?arm|forearm\.r|lower_arm\.r|mixamorig:?rightforearm)$/i,
  },
  { role: 'leftHand', test: /^(left_?hand|hand_?l|wrist_?l|l_?hand|mixamorig:?lefthand)$/i },
  { role: 'rightHand', test: /^(right_?hand|hand_?r|wrist_?r|r_?hand|mixamorig:?righthand)$/i },
];

function cleanBoneName(raw: string): string {
  return raw
    .replace(/^mixamorig\d*:?/i, '')
    .replace(/^armature\|/i, '')
    .replace(/^bip\d+\s+/i, '')
    .replace(/_?jnt$/i, '')
    .trim();
}

function classifyBone(name: string): BoneRole | null {
  const cleaned = cleanBoneName(name);
  for (const { role, test } of BONE_PATTERNS) {
    if (test.test(name) || test.test(cleaned)) {
      return role;
    }
  }
  const low = cleaned.toLowerCase();
  const isLeft = /(^|[_\-.])(l|left)([_\-.]|$)/i.test(low) || low.startsWith('left');
  const isRight = /(^|[_\-.])(r|right)([_\-.]|$)/i.test(low) || low.startsWith('right');
  if (!isLeft && !isRight) {
    if (/hip|pelvis/.test(low)) return 'hips';
    if (/head/.test(low) && !/top|end/.test(low)) return 'head';
    if (/neck/.test(low)) return 'neck';
    if (/spine1/.test(low)) return 'midSpine';
    if (/spine2|upperchest|chest/.test(low)) return 'chest';
    if (/spine|torso/.test(low)) return 'spine';
    return null;
  }
  const side = isLeft ? 'left' : 'right';
  if (/clavicle|shoulder/.test(low)) return `${side}Shoulder` as BoneRole;
  if (/thigh|upleg|upperleg/.test(low)) return `${side}UpLeg` as BoneRole;
  if (/calf|shin|lowerleg/.test(low) || (/\bleg\b/.test(low) && !/up/.test(low))) {
    return `${side}Leg` as BoneRole;
  }
  if (/toe/.test(low) && !/end/.test(low)) return `${side}Toe` as BoneRole;
  if (/foot|ankle/.test(low)) return `${side}Foot` as BoneRole;
  if (/forearm|lowerarm/.test(low)) return `${side}ForeArm` as BoneRole;
  if (/\bhand\b|wrist/.test(low) && !/thumb|index|middle|ring|pinky/.test(low)) {
    return `${side}Hand` as BoneRole;
  }
  if (/upperarm|\barm\b/.test(low) && !/finger/.test(low)) {
    return `${side}Arm` as BoneRole;
  }
  return null;
}

const _qDelta = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _qEuler = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _footTmpA = new THREE.Vector3();
const _footTmpB = new THREE.Vector3();

type OutfitSlot = 'top' | 'bottom' | 'shoes';

interface CapturedOutfitMat {
  slot: OutfitSlot;
  mat: THREE.MeshStandardMaterial;
  origPixels: Uint8ClampedArray | null;
  origW: number;
  origH: number;
  origFlipY: boolean;
  origWrapS: THREE.Wrapping;
  origWrapT: THREE.Wrapping;
  origRoughness: number;
  origMetalness: number;
  activeTex: THREE.CanvasTexture | null;
}

function classifyOutfitSlot(meshName: string, matName: string): OutfitSlot | null {
  const combined = `${meshName} ${matName}`.toLowerCase();
  if (/outfit_top|top|jacket|shirt|dress|hoodie|kurti/.test(combined)) return 'top';
  if (/outfit_bottom|bottom|pant|skirt|trouser|jean/.test(combined)) return 'bottom';
  if (/footwear|shoe|boot|sneaker/.test(combined)) return 'shoes';
  return null;
}

function snapshotTexturePixels(tex: THREE.Texture | null | undefined): {
  pixels: Uint8ClampedArray;
  w: number;
  h: number;
  flipY: boolean;
  wrapS: THREE.Wrapping;
  wrapT: THREE.Wrapping;
} | null {
  if (!tex || !tex.image) return null;
  const img = tex.image as { width?: number; height?: number; videoWidth?: number; videoHeight?: number };
  const rawW = img.width || img.videoWidth || 0;
  const rawH = img.height || img.videoHeight || 0;
  if (rawW <= 0 || rawH <= 0) return null;

  const targetSize = 256;
  const w = Math.min(targetSize, rawW);
  const h = Math.min(targetSize, rawH);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  try {
    ctx.drawImage(tex.image as CanvasImageSource, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    return {
      pixels: new Uint8ClampedArray(data),
      w,
      h,
      flipY: tex.flipY,
      wrapS: tex.wrapS,
      wrapT: tex.wrapT,
    };
  } catch {
    return null;
  }
}

function buildRecoloredTexture(
  entry: CapturedOutfitMat,
  targetRgb: [number, number, number],
  trimRgb: [number, number, number],
  dressId: NancyDressId
): THREE.CanvasTexture | null {
  if (!entry.origPixels) return null;
  const { origPixels, origW: w, origH: h } = entry;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(w, h);
  const out = imgData.data;
  const [tr, tg, tb] = targetRgb;
  const [ar, ag, ab] = trimRgb;
  const isDarkTarget = tr + tg + tb < 140;

  for (let i = 0; i < origPixels.length; i += 4) {
    const r = origPixels[i];
    const g = origPixels[i + 1];
    const b = origPixels[i + 2];
    const a = origPixels[i + 3];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Normalize contrast around midtones so dark jackets still take bright colors cleanly
    const shade = isDarkTarget ? 0.25 + lum * 0.65 : 0.42 + lum * 0.92;
    const highlight = Math.max(0, lum - 0.78) * 1.15;

    let nr = tr * shade + 255 * highlight * 0.45;
    let ng = tg * shade + 255 * highlight * 0.45;
    let nb = tb * shade + 255 * highlight * 0.45;

    // Style-specific subtle woven/pattern accents synced cleanly with dress style
    if (entry.slot === 'top') {
      const py = Math.floor((i / 4) / w);
      const px = (i / 4) % w;
      if (dressId === 'cyber_racer' && (Math.abs(px - py) % 48 < 4 || Math.abs(px + py) % 64 < 3)) {
        nr = nr * 0.45 + ar * 0.72;
        ng = ng * 0.45 + ag * 0.72;
        nb = nb * 0.45 + ab * 0.72;
      } else if (dressId === 'desi_kurti' && (py % 32 < 2 || px % 32 < 2)) {
        nr = nr * 0.8 + ar * 0.28;
        ng = ng * 0.8 + ag * 0.28;
        nb = nb * 0.8 + ab * 0.28;
      } else if (dressId === 'party_lehenga' && (px + py) % 24 < 3) {
        nr = nr * 0.72 + ar * 0.36;
        ng = ng * 0.72 + ag * 0.36;
        nb = nb * 0.72 + ab * 0.36;
      }
    } else if (entry.slot === 'shoes') {
      if (lum > 0.62) {
        nr = 248 * (0.6 + lum * 0.4);
        ng = 250 * (0.6 + lum * 0.4);
        nb = 252 * (0.6 + lum * 0.4);
      } else {
        nr = tr * (0.45 + lum * 0.8);
        ng = tg * (0.45 + lum * 0.8);
        nb = tb * (0.45 + lum * 0.8);
      }
    }

    out[i] = Math.max(0, Math.min(255, Math.round(nr)));
    out[i + 1] = Math.max(0, Math.min(255, Math.round(ng)));
    out[i + 2] = Math.max(0, Math.min(255, Math.round(nb)));
    out[i + 3] = a;
  }

  ctx.putImageData(imgData, 0, 0);
  const newTex = new THREE.CanvasTexture(canvas);
  newTex.colorSpace = THREE.SRGBColorSpace;
  newTex.flipY = entry.origFlipY;
  newTex.wrapS = entry.origWrapS;
  newTex.wrapT = entry.origWrapT;
  newTex.needsUpdate = true;
  return newTex;
}

export async function createCustomHeroFromBuffer(
  buffer: ArrayBuffer,
  tex: TextureLibrary,
  boardId: BoardId = 'desi_surf',
  flipFacing = true,
  initialDressId: NancyDressId = 'street_hoodie',
  initialColorId: NancyDressColorId = 'ruby'
): Promise<CharacterRig> {
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(buffer, '');
  const modelScene = gltf.scene;

  const root = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.radialShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.48), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const modelWrapper = new THREE.Group();
  modelWrapper.rotation.y = flipFacing ? Math.PI : 0;
  bodyPivot.add(modelWrapper);

  // Measure and normalize model to 2.02m height standing cleanly at y=0
  modelScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(modelScene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const safeHeight = Math.max(0.05, size.y);
  const scale = 2.02 / safeHeight;

  modelScene.scale.multiplyScalar(scale);
  modelScene.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale
  );

  let boneCount = 0;
  const bonesMap = new Map<BoneRole, MappedBone>();
  const outfitMaterials: CapturedOutfitMat[] = [];

  modelScene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const slot = classifyOutfitSlot(mesh.name, m.name);
        if (!slot) return m;
        const cloned = m.clone();
        const snap = snapshotTexturePixels(cloned.map);
        outfitMaterials.push({
          slot,
          mat: cloned,
          origPixels: snap ? snap.pixels : null,
          origW: snap ? snap.w : 0,
          origH: snap ? snap.h : 0,
          origFlipY: snap ? snap.flipY : false,
          origWrapS: snap ? snap.wrapS : THREE.RepeatWrapping,
          origWrapT: snap ? snap.wrapT : THREE.RepeatWrapping,
          origRoughness: cloned.roughness,
          origMetalness: cloned.metalness,
          activeTex: null,
        });
        return cloned;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    }
    if ((obj as THREE.Bone).isBone) {
      boneCount++;
      const role = classifyBone(obj.name);
      if (role && !bonesMap.has(role)) {
        bonesMap.set(role, {
          role,
          bone: obj as THREE.Bone,
          restQuat: obj.quaternion.clone(),
          wRel: new THREE.Quaternion(),
          wRelInv: new THREE.Quaternion(),
          curRx: 0,
          curRy: 0,
          curRz: 0,
        });
      }
    }
  });

  modelWrapper.add(modelScene);

  // Compute bone world-relative rest frames for pose-independent additive humanoid animation
  bodyPivot.updateMatrixWorld(true);
  const pivotInv = bodyPivot.matrixWorld.clone().invert();
  const tmpMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();

  bonesMap.forEach((mb) => {
    tmpMat.multiplyMatrices(pivotInv, mb.bone.matrixWorld);
    tmpMat.decompose(tmpPos, mb.wRel, tmpScale);
    mb.wRelInv.copy(mb.wRel).invert();
  });

  const getPivotBonePos = (role: BoneRole): THREE.Vector3 | null => {
    const mb = bonesMap.get(role);
    if (!mb) return null;
    const p = new THREE.Vector3();
    mb.bone.getWorldPosition(p);
    return p.applyMatrix4(pivotInv);
  };

  // Measure rest foot height above sole (y=0) so running stance feet plant cleanly on the track!
  const lFootRest = getPivotBonePos('leftToe') || getPivotBonePos('leftFoot');
  const rFootRest = getPivotBonePos('rightToe') || getPivotBonePos('rightFoot');
  const restSoleOffsetY = Math.max(
    0.02,
    Math.min(lFootRest?.y ?? 0.08, rFootRest?.y ?? 0.08)
  );

  // Measure exact A-pose / T-pose outward angles on BOTH upper arm AND forearm so hands track chest line
  let leftArmRestDropZ = 0;
  let rightArmRestDropZ = 0;
  let leftForeInwardZ = 0;
  let rightForeInwardZ = 0;
  let leftForeRestPitchX = 0;
  let rightForeRestPitchX = 0;

  const lArmPos = getPivotBonePos('leftArm');
  const lForePos = getPivotBonePos('leftForeArm');
  const lHandPos = getPivotBonePos('leftHand');
  if (lArmPos && lForePos) {
    const dir = lForePos.clone().sub(lArmPos).normalize();
    const angleFromDown = Math.acos(THREE.MathUtils.clamp(-dir.y, -1, 1));
    const needed = Math.max(0, angleFromDown - 0.14);
    leftArmRestDropZ = dir.x <= 0 ? needed : -needed;
  }
  if (lForePos && lHandPos) {
    const dir = lHandPos.clone().sub(lForePos).normalize();
    // How much forearm points outward (-X) vs forward (-Z) in bind pose
    const outwardAngle = Math.atan2(-dir.x, Math.max(0.15, -dir.y));
    leftForeInwardZ = THREE.MathUtils.clamp(outwardAngle - 0.12, -0.35, 0.55);
    leftForeRestPitchX = Math.atan2(-dir.z, Math.max(0.15, -dir.y));
  }

  const rArmPos = getPivotBonePos('rightArm');
  const rForePos = getPivotBonePos('rightForeArm');
  const rHandPos = getPivotBonePos('rightHand');
  if (rArmPos && rForePos) {
    const dir = rForePos.clone().sub(rArmPos).normalize();
    const angleFromDown = Math.acos(THREE.MathUtils.clamp(-dir.y, -1, 1));
    const needed = Math.max(0, angleFromDown - 0.14);
    rightArmRestDropZ = dir.x >= 0 ? -needed : needed;
  }
  if (rForePos && rHandPos) {
    const dir = rHandPos.clone().sub(rForePos).normalize();
    const outwardAngle = Math.atan2(dir.x, Math.max(0.15, -dir.y));
    rightForeInwardZ = -THREE.MathUtils.clamp(outwardAngle - 0.12, -0.35, 0.55);
    rightForeRestPitchX = Math.atan2(-dir.z, Math.max(0.15, -dir.y));
  }

  // Attach spray can directly to RightHand bone so Title screen graffiti tagging looks authentic
  let sprayCan: THREE.Group | undefined;
  const rHandBone = bonesMap.get('rightHand')?.bone;
  if (rHandBone) {
    sprayCan = new THREE.Group();
    const canBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.15, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.28, metalness: 0.25 })
    );
    canBody.rotation.x = Math.PI / 2;
    sprayCan.add(canBody);
    const canCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.028, 0.034, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    canCap.rotation.x = Math.PI / 2;
    canCap.position.z = -0.09;
    sprayCan.add(canCap);
    sprayCan.position.set(0, 0.06, 0.03);
    rHandBone.add(sprayCan);
  }

  // Bone-attached 3D Dress Accessories (Lehenga flare skirt, Kurti tunic hem + sash, Cyber reactor, Street trim)
  const hipsBone = bonesMap.get('hips')?.bone;
  const chestBone = bonesMap.get('chest')?.bone || bonesMap.get('midSpine')?.bone;

  const dressFabricMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.48,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const dressTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    roughness: 0.25,
    metalness: 0.65,
  });
  const dressDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.4,
    metalness: 0.35,
  });
  const dressGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.4,
  });

  let lehengaGroup: THREE.Group | undefined;
  let kurtiGroup: THREE.Group | undefined;
  let streetHipGroup: THREE.Group | undefined;
  let cyberChestGroup: THREE.Group | undefined;
  let kurtiChestGroup: THREE.Group | undefined;
  let streetChestGroup: THREE.Group | undefined;

  if (hipsBone) {
    // 1. Party Lehenga: pleated flared waist skirt + ornate kamarbandh + golden embroidered border
    lehengaGroup = new THREE.Group();
    const skirtPts = [
      new THREE.Vector2(0.145, 0.02),
      new THREE.Vector2(0.18, -0.06),
      new THREE.Vector2(0.235, -0.17),
      new THREE.Vector2(0.285, -0.29),
      new THREE.Vector2(0.305, -0.34),
    ];
    const lehengaGeo = new THREE.LatheGeometry(skirtPts, 20);
    lehengaGeo.scale(1.1, 1.0, 0.88);
    lehengaGeo.computeVertexNormals();
    const lehengaSkirt = new THREE.Mesh(lehengaGeo, dressFabricMat);
    lehengaSkirt.castShadow = true;
    lehengaGroup.add(lehengaSkirt);

    const lehengaBorderGeo = new THREE.TorusGeometry(0.298, 0.014, 10, 24);
    lehengaBorderGeo.rotateX(Math.PI / 2);
    lehengaBorderGeo.scale(1.1, 1.0, 0.88);
    const lehengaBorder = new THREE.Mesh(lehengaBorderGeo, dressTrimMat);
    lehengaBorder.position.y = -0.335;
    lehengaGroup.add(lehengaBorder);

    const lehengaBeltGeo = new THREE.TorusGeometry(0.15, 0.015, 10, 24);
    lehengaBeltGeo.rotateX(Math.PI / 2);
    lehengaBeltGeo.scale(1.1, 1.0, 0.82);
    const lehengaBelt = new THREE.Mesh(lehengaBeltGeo, dressTrimMat);
    lehengaBelt.position.y = 0.022;
    lehengaGroup.add(lehengaBelt);
    hipsBone.add(lehengaGroup);

    // 2. Desi Kurti: flared ethnic tunic hem + golden waist zari sash + front stole panel
    kurtiGroup = new THREE.Group();
    const kurtiPts = [
      new THREE.Vector2(0.142, 0.025),
      new THREE.Vector2(0.168, -0.05),
      new THREE.Vector2(0.195, -0.14),
      new THREE.Vector2(0.212, -0.21),
    ];
    const kurtiGeo = new THREE.LatheGeometry(kurtiPts, 20);
    kurtiGeo.scale(1.12, 1.0, 0.86);
    kurtiGeo.computeVertexNormals();
    const kurtiHem = new THREE.Mesh(kurtiGeo, dressFabricMat);
    kurtiHem.castShadow = true;
    kurtiGroup.add(kurtiHem);

    const kurtiTrimGeo = new THREE.TorusGeometry(0.208, 0.011, 10, 24);
    kurtiTrimGeo.rotateX(Math.PI / 2);
    kurtiTrimGeo.scale(1.12, 1.0, 0.86);
    const kurtiTrim = new THREE.Mesh(kurtiTrimGeo, dressTrimMat);
    kurtiTrim.position.y = -0.206;
    kurtiGroup.add(kurtiTrim);

    const kurtiBeltGeo = new THREE.TorusGeometry(0.148, 0.014, 10, 24);
    kurtiBeltGeo.rotateX(Math.PI / 2);
    kurtiBeltGeo.scale(1.12, 1.0, 0.82);
    const kurtiBelt = new THREE.Mesh(kurtiBeltGeo, dressTrimMat);
    kurtiBelt.position.y = 0.024;
    kurtiGroup.add(kurtiBelt);

    const frontSash = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.21, 0.012), dressTrimMat);
    frontSash.position.set(0.045, -0.075, 0.145);
    frontSash.rotation.x = -0.12;
    kurtiGroup.add(frontSash);
    hipsBone.add(kurtiGroup);

    // 3. Street Hoodie & Cyber Racer waist belt + buckle
    streetHipGroup = new THREE.Group();
    const beltGeo = new THREE.TorusGeometry(0.146, 0.012, 8, 22);
    beltGeo.rotateX(Math.PI / 2);
    beltGeo.scale(1.12, 1.0, 0.82);
    const beltMesh = new THREE.Mesh(beltGeo, dressDarkMat);
    beltMesh.position.y = 0.018;
    streetHipGroup.add(beltMesh);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.026, 0.016), dressTrimMat);
    buckle.position.set(0, 0.018, 0.128);
    streetHipGroup.add(buckle);
    hipsBone.add(streetHipGroup);
  }

  if (chestBone) {
    // Cyber Racer chest reactor + twin glowing shoulder accents
    cyberChestGroup = new THREE.Group();
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 6), dressDarkMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(0, 0.035, 0.128);
    cyberChestGroup.add(bezel);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 6), dressGlowMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.035, 0.13);
    cyberChestGroup.add(core);
    const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.014), dressGlowMat);
    stripeL.position.set(0.09, 0.05, 0.115);
    stripeL.rotation.z = -0.25;
    cyberChestGroup.add(stripeL);
    const stripeR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.014), dressGlowMat);
    stripeR.position.set(-0.09, 0.05, 0.115);
    stripeR.rotation.z = 0.25;
    cyberChestGroup.add(stripeR);
    chestBone.add(cyberChestGroup);

    // Desi Kurti & Lehenga neckline gold zari necklace / pendant trim
    kurtiChestGroup = new THREE.Group();
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.009, 8, 20), dressTrimMat);
    neckRing.rotation.x = Math.PI / 2 + 0.35;
    neckRing.position.set(0, 0.095, 0.048);
    kurtiChestGroup.add(neckRing);
    const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), dressTrimMat);
    pendant.position.set(0, 0.05, 0.122);
    kurtiChestGroup.add(pendant);
    chestBone.add(kurtiChestGroup);

    // Street Hoodie chest badge
    streetChestGroup = new THREE.Group();
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.012), dressTrimMat);
    crest.position.set(0.055, 0.055, 0.126);
    crest.rotation.z = Math.PI / 4;
    streetChestGroup.add(crest);
    chestBone.add(streetChestGroup);
  }

  const hexToRgb = (hex: number): [number, number, number] => [
    (hex >> 16) & 255,
    (hex >> 8) & 255,
    hex & 255,
  ];

  const applyDressStyle = (dressId: NancyDressId, colorId: NancyDressColorId) => {
    const colorCfg =
      NANCY_DRESS_COLORS.find((c) => c.id === colorId) || NANCY_DRESS_COLORS[0];
    const mainRgb = hexToRgb(colorCfg.threeHex);
    const trimRgb = hexToRgb(colorCfg.trimHex);

    const bottomHex =
      dressId === 'party_lehenga'
        ? colorCfg.threeHex
        : dressId === 'desi_kurti'
          ? 0xf1f5f9
          : dressId === 'cyber_racer'
            ? 0x0f172a
            : 0x1e293b;
    const bottomRgb = hexToRgb(bottomHex);

    dressFabricMat.color.setHex(colorCfg.threeHex);
    dressFabricMat.roughness = dressId === 'party_lehenga' ? 0.34 : 0.54;
    dressFabricMat.metalness = dressId === 'party_lehenga' ? 0.16 : 0.06;

    const accentHex =
      dressId === 'desi_kurti' || dressId === 'party_lehenga' ? 0xfacc15 : colorCfg.trimHex;
    dressTrimMat.color.setHex(accentHex);
    dressGlowMat.color.setHex(colorCfg.threeHex);
    dressGlowMat.emissive.setHex(colorCfg.threeHex);

    if (lehengaGroup) lehengaGroup.visible = dressId === 'party_lehenga';
    if (kurtiGroup) kurtiGroup.visible = dressId === 'desi_kurti';
    if (streetHipGroup) {
      streetHipGroup.visible = dressId === 'street_hoodie' || dressId === 'cyber_racer';
    }
    if (cyberChestGroup) cyberChestGroup.visible = dressId === 'cyber_racer';
    if (kurtiChestGroup) {
      kurtiChestGroup.visible = dressId === 'desi_kurti' || dressId === 'party_lehenga';
    }
    if (streetChestGroup) streetChestGroup.visible = dressId === 'street_hoodie';

    for (const entry of outfitMaterials) {
      const slotRgb =
        entry.slot === 'top' ? mainRgb : entry.slot === 'bottom' ? bottomRgb : mainRgb;
      const newTex = buildRecoloredTexture(entry, slotRgb, trimRgb, dressId);
      if (newTex) {
        if (entry.activeTex) entry.activeTex.dispose();
        entry.activeTex = newTex;
        entry.mat.map = newTex;
        entry.mat.color.setHex(0xffffff);
      } else {
        entry.mat.color.setHex(
          entry.slot === 'top' ? colorCfg.threeHex : entry.slot === 'bottom' ? bottomHex : colorCfg.threeHex
        );
      }

      if (dressId === 'cyber_racer') {
        entry.mat.roughness = 0.28;
        entry.mat.metalness = 0.24;
        entry.mat.emissive.setHex(entry.slot === 'top' ? colorCfg.threeHex : 0x000000);
        entry.mat.emissiveIntensity = entry.slot === 'top' ? 0.16 : 0;
      } else if (dressId === 'party_lehenga') {
        entry.mat.roughness = 0.36;
        entry.mat.metalness = 0.16;
        entry.mat.emissive.setHex(0x000000);
        entry.mat.emissiveIntensity = 0;
      } else if (dressId === 'desi_kurti') {
        entry.mat.roughness = 0.56;
        entry.mat.metalness = 0.08;
        entry.mat.emissive.setHex(0x000000);
        entry.mat.emissiveIntensity = 0;
      } else {
        entry.mat.roughness = Math.max(0.68, entry.origRoughness);
        entry.mat.metalness = 0.04;
        entry.mat.emissive.setHex(0x000000);
        entry.mat.emissiveIntensity = 0;
      }
      entry.mat.needsUpdate = true;
    }
  };

  applyDressStyle(initialDressId, initialColorId);

  // Skateboard, Jetpack & Dizzy Stars attached at 2.02m runner proportions
  const skateboard = createSkateboard(tex, boardId);
  skateboard.scale.setScalar(1.12);
  skateboard.visible = false;
  root.add(skateboard);

  const jetRig = createJetpackRig();
  jetRig.group.position.set(0, 1.04, 0.11);
  jetRig.group.scale.setScalar(1.16);
  jetRig.group.visible = false;
  bodyPivot.add(jetRig.group);

  const dizzyStars = createDizzyStarsHalo();
  dizzyStars.position.set(0, 2.24, 0);
  dizzyStars.scale.setScalar(1.12);
  dizzyStars.visible = false;
  bodyPivot.add(dizzyStars);

  // Dummy placeholder groups so legacy rig references remain safe
  const dummy = () => new THREE.Group();
  const torso = dummy();
  const head = dummy();
  const leftArm = dummy();
  const rightArm = dummy();
  const leftForearm = dummy();
  const rightForearm = dummy();
  const leftLeg = dummy();
  const rightLeg = dummy();
  const leftShin = dummy();
  const rightShin = dummy();

  const animations = gltf.animations || [];
  let mode: 'clips' | 'bones' | 'mesh' = 'mesh';
  let mixer: THREE.AnimationMixer | null = null;
  let activeAction: THREE.AnimationAction | null = null;
  const clipActions: Partial<Record<'idle' | 'run' | 'jump' | 'slide', THREE.AnimationAction>> = {};

  if (animations.length > 0) {
    mode = 'clips';
    mixer = new THREE.AnimationMixer(modelScene);

    const findClip = (rx: RegExp) => animations.find((a) => rx.test(a.name));
    const runClip = findClip(/run|sprint|jog/i) || animations[0];
    const idleClip = findClip(/idle|stand|breath|wait/i) || runClip;
    const jumpClip = findClip(/jump|leap|air|fly/i);
    const slideClip = findClip(/slide|roll|crouch|duck/i);

    clipActions.run = mixer.clipAction(runClip);
    clipActions.idle = mixer.clipAction(idleClip);
    if (jumpClip) clipActions.jump = mixer.clipAction(jumpClip);
    if (slideClip) clipActions.slide = mixer.clipAction(slideClip);

    activeAction = clipActions.idle;
    activeAction.play();
  } else if (bonesMap.size >= 4) {
    mode = 'bones';
  }

  const dampBone = (
    role: BoneRole,
    rx: number,
    ry: number,
    rz: number,
    rate: number,
    dt: number
  ) => {
    const mb = bonesMap.get(role);
    if (!mb) return;
    if (dt <= 0) {
      mb.curRx = rx;
      mb.curRy = ry;
      mb.curRz = rz;
    } else {
      mb.curRx = THREE.MathUtils.damp(mb.curRx, rx, rate, dt);
      mb.curRy = THREE.MathUtils.damp(mb.curRy, ry, rate, dt);
      mb.curRz = THREE.MathUtils.damp(mb.curRz, rz, rate, dt);
    }
    _euler.set(mb.curRx, mb.curRy, mb.curRz, 'YXZ');
    _qEuler.setFromEuler(_euler);
    _qDelta.copy(mb.wRelInv).multiply(_qEuler).multiply(mb.wRel);
    _qTarget.copy(mb.restQuat).multiply(_qDelta);
    mb.bone.quaternion.copy(_qTarget);
  };

  const dampPivot = (
    px: number,
    py: number,
    pz: number,
    rx: number,
    ry: number,
    rz: number,
    rate: number,
    dt: number
  ) => {
    if (dt <= 0) {
      bodyPivot.position.set(px, py, pz);
      bodyPivot.rotation.set(rx, ry, rz);
      return;
    }
    bodyPivot.position.x = THREE.MathUtils.damp(bodyPivot.position.x, px, rate, dt);
    bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, py, rate, dt);
    bodyPivot.position.z = THREE.MathUtils.damp(bodyPivot.position.z, pz, rate, dt);
    bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, rx, rate, dt);
    bodyPivot.rotation.y = THREE.MathUtils.damp(bodyPivot.rotation.y, ry, rate, dt);
    bodyPivot.rotation.z = THREE.MathUtils.damp(bodyPivot.rotation.z, rz, rate, dt);
  };

  const switchClip = (target: THREE.AnimationAction | undefined, timeScale = 1) => {
    if (!target) return;
    target.timeScale = timeScale;
    if (activeAction !== target) {
      target.reset().play();
      if (activeAction) {
        activeAction.crossFadeTo(target, 0.14, true);
      }
      activeAction = target;
    }
  };

  // Ground-contact solver: keeps stance foot/toe (and sliding knees) planted cleanly on the track!
  const snapLowestFootToTargetY = (
    targetMinFootY: number,
    dt: number,
    rate = 34,
    includeKnees = false
  ) => {
    const lf = bonesMap.get('leftFoot')?.bone;
    const rf = bonesMap.get('rightFoot')?.bone;
    const lt = bonesMap.get('leftToe')?.bone;
    const rt = bonesMap.get('rightToe')?.bone;
    if (!lf && !rf) return;

    const prevY = bodyPivot.position.y;
    bodyPivot.position.y = 0;
    bodyPivot.updateMatrixWorld(true);
    let minWorldY = Infinity;

    const checkBone = (b?: THREE.Bone) => {
      if (!b) return;
      b.getWorldPosition(_footTmpA);
      // Convert out of root's world translation (playerY) into local root height
      _footTmpB.copy(_footTmpA);
      root.worldToLocal(_footTmpB);
      if (_footTmpB.y < minWorldY) minWorldY = _footTmpB.y;
    };
    checkBone(lf);
    checkBone(rf);
    checkBone(lt);
    checkBone(rt);
    if (includeKnees) {
      checkBone(bonesMap.get('leftLeg')?.bone);
      checkBone(bonesMap.get('rightLeg')?.bone);
    }

    if (!Number.isFinite(minWorldY)) {
      bodyPivot.position.y = prevY;
      return;
    }
    const desiredPivotY = targetMinFootY + restSoleOffsetY - minWorldY;
    bodyPivot.position.y =
      dt <= 0 ? desiredPivotY : THREE.MathUtils.damp(prevY, desiredPivotY, rate, dt);
  };

  const controller: CustomModelController = {
    mode,
    clipCount: animations.length,
    boneCount,
    update(params: CustomAnimParams) {
      const { state, dt, runPhase, elapsed, playerVy, rollProgress, landingSquash } = params;

      if (mode === 'clips' && mixer) {
        if (state === 'title') {
          switchClip(clipActions.idle || clipActions.run, 0.9);
          dampPivot(0, 0, 0, -0.05, 0, 0, 12, dt);
        } else if (state === 'jetpack') {
          switchClip(clipActions.jump || clipActions.idle || clipActions.run, 0.7);
          const bob = Math.sin(elapsed * 7.5) * 0.08;
          dampPivot(0, bob, 0, -0.45, 0, 0, 14, dt);
        } else if (state === 'skateboard') {
          switchClip(clipActions.idle || clipActions.run, 0.5);
          const hover = 0.22 + Math.sin(elapsed * 9) * 0.04;
          dampPivot(0, hover, 0, -0.08, 0.56, 0, 16, dt);
        } else if (state === 'slide') {
          const ease = Math.min(1, rollProgress * 5.0, (1 - rollProgress) * 4.5);
          if (clipActions.slide) {
            switchClip(clipActions.slide, 1.15);
            dampPivot(0, -0.15 * ease, 0, 0, 0, 0, 22, dt);
          } else {
            switchClip(clipActions.run, 0.2);
            dampPivot(0, -0.35 * ease, 0, 0.85 * ease, -0.25 * ease, 0, 24, dt);
          }
        } else if (state === 'jump') {
          const pitch = THREE.MathUtils.clamp(-playerVy * 0.015, -0.18, 0.18);
          if (clipActions.jump) {
            switchClip(clipActions.jump, 1.0);
            dampPivot(0, 0, 0, pitch, 0, 0, 18, dt);
          } else {
            switchClip(clipActions.run, 0.35);
            dampPivot(0, 0.05, 0, pitch - 0.12, 0, 0, 18, dt);
          }
        } else if (state === 'busted') {
          switchClip(clipActions.idle || clipActions.run, 0.35);
          dampPivot(0, -0.28, 0, -0.28, Math.sin(elapsed * 3.1) * 0.12, Math.cos(elapsed * 2.8) * 0.08, 12, dt);
        } else {
          switchClip(clipActions.run, 1.05);
          dampPivot(0, -landingSquash * 0.12, 0, -0.06, 0, 0, 20, dt);
        }
        mixer.update(dt);
        return;
      }

      if (mode === 'bones') {
        const sL = Math.sin(runPhase);
        const cL = Math.cos(runPhase);
        const sR = Math.sin(runPhase + Math.PI);
        const cR = Math.cos(runPhase + Math.PI);

        if (state === 'title') {
          const breath = Math.sin(elapsed * 2.1);
          dampPivot(0, 0, 0, 0, 0, 0, 14, dt);
          dampBone('hips', 0.02, -0.1, 0.03, 14, dt);
          dampBone('spine', -0.05, -0.06, -0.02, 14, dt);
          dampBone('midSpine', -0.04 + breath * 0.015, -0.04, 0, 14, dt);
          dampBone('chest', -0.03 + breath * 0.015, -0.03, 0, 14, dt);
          dampBone('neck', 0.02, Math.sin(elapsed * 1.35) * 0.08, 0, 14, dt);
          dampBone('head', 0.04, Math.sin(elapsed * 1.55) * 0.16, 0, 14, dt);
          dampBone('leftShoulder', 0, 0, 0, 14, dt);
          dampBone('rightShoulder', 0, 0.08, 0, 14, dt);
          dampBone('leftUpLeg', 0.08, 0, 0.03, 14, dt);
          dampBone('rightUpLeg', -0.08, 0, -0.03, 14, dt);
          dampBone('leftLeg', -0.14, 0, 0, 14, dt);
          dampBone('rightLeg', -0.08, 0, 0, 14, dt);
          dampBone('leftFoot', 0.04, 0, 0, 14, dt);
          dampBone('rightFoot', 0.02, 0, 0, 14, dt);
          dampBone('leftToe', 0, 0, 0, 14, dt);
          dampBone('rightToe', 0, 0, 0, 14, dt);
          dampBone('leftArm', -0.08, 0.05, leftArmRestDropZ - 0.03, 14, dt);
          dampBone('leftForeArm', 0.25, 0, leftForeInwardZ * 0.5, 14, dt);
          dampBone(
            'rightArm',
            1.15 + Math.sin(elapsed * 6.5) * 0.2,
            -0.12,
            rightArmRestDropZ + Math.cos(elapsed * 4.2) * 0.14,
            16,
            dt
          );
          dampBone('rightForeArm', Math.max(0.2, 0.42 - rightForeRestPitchX * 0.5), 0, rightForeInwardZ * 0.6, 16, dt);
          snapLowestFootToTargetY(0, dt, 18);
          return;
        }

        if (state === 'jetpack') {
          const bob = Math.sin(elapsed * 7.5) * 0.07;
          dampPivot(0, bob, 0, -0.38, 0, 0, 16, dt);
          dampBone('hips', 0, 0, 0, 16, dt);
          dampBone('spine', -0.12, 0, 0, 16, dt);
          dampBone('midSpine', -0.08, 0, 0, 16, dt);
          dampBone('chest', -0.06, 0, 0, 16, dt);
          dampBone('neck', 0.16, 0, 0, 16, dt);
          dampBone('head', 0.28, 0, 0, 16, dt);
          dampBone('leftShoulder', 0, 0, 0, 16, dt);
          dampBone('rightShoulder', 0, 0, 0, 16, dt);
          dampBone('leftUpLeg', -0.14, 0, 0.04, 16, dt);
          dampBone('rightUpLeg', -0.24, 0, -0.04, 16, dt);
          dampBone('leftLeg', -0.44, 0, 0, 16, dt);
          dampBone('rightLeg', -0.26, 0, 0, 16, dt);
          dampBone('leftFoot', -0.35, 0, 0, 16, dt);
          dampBone('rightFoot', -0.35, 0, 0, 16, dt);
          dampBone('leftToe', 0, 0, 0, 16, dt);
          dampBone('rightToe', 0, 0, 0, 16, dt);
          dampBone('leftArm', 0.72, 0, leftArmRestDropZ - 0.16, 16, dt);
          dampBone('rightArm', 0.72, 0, rightArmRestDropZ + 0.16, 16, dt);
          dampBone('leftForeArm', 0.35, 0, leftForeInwardZ, 16, dt);
          dampBone('rightForeArm', 0.35, 0, rightForeInwardZ, 16, dt);
          return;
        }

        if (state === 'skateboard') {
          const hover = 0.22 + Math.sin(elapsed * 9) * 0.04;
          dampPivot(0, 0, 0, 0, 0.58, 0, 18, dt);
          dampBone('hips', 0.04, 0, 0, 18, dt);
          dampBone('spine', -0.08, 0, 0, 18, dt);
          dampBone('midSpine', -0.06, 0, 0, 18, dt);
          dampBone('chest', -0.04, 0, 0, 18, dt);
          dampBone('neck', 0.04, -0.15, 0, 18, dt);
          dampBone('head', 0.04, -0.35, 0, 18, dt);
          dampBone('leftShoulder', 0, 0, 0, 18, dt);
          dampBone('rightShoulder', 0, 0, 0, 18, dt);
          dampBone('leftUpLeg', 0.34, 0, 0.04, 18, dt);
          dampBone('rightUpLeg', -0.28, 0, -0.04, 18, dt);
          dampBone('leftLeg', -0.46, 0, 0, 18, dt);
          dampBone('rightLeg', -0.38, 0, 0, 18, dt);
          dampBone('leftFoot', 0.08, 0, 0, 18, dt);
          dampBone('rightFoot', 0.08, 0, 0, 18, dt);
          dampBone('leftToe', 0, 0, 0, 18, dt);
          dampBone('rightToe', 0, 0, 0, 18, dt);
          dampBone('leftArm', -0.28, 0, leftArmRestDropZ - 0.24, 18, dt);
          dampBone('rightArm', 0.28, 0, rightArmRestDropZ + 0.24, 18, dt);
          dampBone('leftForeArm', 0.4, 0, leftForeInwardZ, 18, dt);
          dampBone('rightForeArm', 0.4, 0, rightForeInwardZ, 18, dt);
          snapLowestFootToTargetY(hover + 0.05, dt, 24);
          return;
        }

        if (state === 'slide') {
          // PUBG Mobile Tactical Sprint Slide: low pelvis, backward torso recline, lead leg extended, trail knee tucked
          const ease = Math.min(1, rollProgress * 6.5, (1 - rollProgress) * 4.5);
          dampPivot(0, bodyPivot.position.y, 0, 0, 0, 0, 28, dt);
          dampBone('hips', 0.44 * ease, -0.26 * ease, 0.06 * ease, 28, dt);
          dampBone('spine', 0.24 * ease, 0.1 * ease, -0.04 * ease, 28, dt);
          dampBone('midSpine', 0.18 * ease, 0.08 * ease, 0, 28, dt);
          dampBone('chest', 0.12 * ease, 0.06 * ease, 0, 28, dt);
          dampBone('neck', -0.28 * ease, 0.1 * ease, 0, 28, dt);
          dampBone('head', -0.36 * ease, 0.12 * ease, 0, 28, dt);
          dampBone('leftShoulder', 0, 0.06 * ease, 0, 28, dt);
          dampBone('rightShoulder', 0, -0.06 * ease, 0, 28, dt);
          dampBone('leftUpLeg', 0.98 * ease, 0.2 * ease, 0.05, 30, dt);
          dampBone('leftLeg', -0.16 * ease, 0, 0, 30, dt);
          dampBone('rightUpLeg', -0.54 * ease, -0.18 * ease, -0.18 * ease, 30, dt);
          dampBone('rightLeg', -1.52 * ease, 0, 0, 30, dt);
          dampBone('leftFoot', 0.28 * ease, 0, 0, 30, dt);
          dampBone('rightFoot', -0.35 * ease, 0, 0, 30, dt);
          dampBone('leftToe', 0, 0, 0, 30, dt);
          dampBone('rightToe', 0, 0, 0, 30, dt);
          dampBone('leftArm', 0.86 * ease, 0.14 * ease, leftArmRestDropZ - 0.24 * ease, 30, dt);
          dampBone('leftForeArm', 1.12 * ease, -0.12 * ease, leftForeInwardZ * 0.2, 30, dt);
          dampBone('rightArm', -0.82 * ease, 0.15 * ease, rightArmRestDropZ + 0.36 * ease, 30, dt);
          dampBone('rightForeArm', 0.34 * ease, 0, rightForeInwardZ * 0.15, 30, dt);
          snapLowestFootToTargetY(0.03, dt, 34, true);
          return;
        }

        if (state === 'jump') {
          const rising = playerVy > 0;
          const airPitch = THREE.MathUtils.clamp(-playerVy * 0.014, -0.16, 0.16);
          dampPivot(0, 0, 0, airPitch, 0, 0, 20, dt);
          dampBone('hips', 0.04, 0, 0, 20, dt);
          dampBone('spine', rising ? -0.08 : -0.1, 0, 0, 20, dt);
          dampBone('midSpine', -0.06, 0, 0, 20, dt);
          dampBone('chest', -0.04, 0, 0, 20, dt);
          dampBone('neck', 0.06, 0, 0, 20, dt);
          dampBone('head', 0.08, 0, 0, 20, dt);
          dampBone('leftShoulder', 0, 0, 0, 20, dt);
          dampBone('rightShoulder', 0, 0, 0, 20, dt);
          if (rising) {
            dampBone('leftUpLeg', 0.98, 0, 0.04, 22, dt);
            dampBone('leftLeg', -1.42, 0, 0, 22, dt);
            dampBone('rightUpLeg', -0.34, 0, -0.04, 22, dt);
            dampBone('rightLeg', -0.68, 0, 0, 22, dt);
            dampBone('leftArm', 0.96, 0.06, leftArmRestDropZ - 0.08, 22, dt);
            dampBone('rightArm', -0.44, -0.06, rightArmRestDropZ + 0.08, 22, dt);
          } else {
            dampBone('leftUpLeg', 0.52, 0, 0.04, 18, dt);
            dampBone('leftLeg', -0.54, 0, 0, 18, dt);
            dampBone('rightUpLeg', 0.2, 0, -0.04, 18, dt);
            dampBone('rightLeg', -0.38, 0, 0, 18, dt);
            dampBone('leftArm', 0.54, 0.05, leftArmRestDropZ - 0.14, 18, dt);
            dampBone('rightArm', 0.44, -0.05, rightArmRestDropZ + 0.14, 18, dt);
          }
          dampBone('leftForeArm', Math.max(0.25, 0.85 - leftForeRestPitchX * 0.5), 0, leftForeInwardZ, 20, dt);
          dampBone('rightForeArm', Math.max(0.25, 0.85 - rightForeRestPitchX * 0.5), 0, rightForeInwardZ, 20, dt);
          dampBone('leftFoot', -0.18, 0, 0, 20, dt);
          dampBone('rightFoot', -0.28, 0, 0, 20, dt);
          dampBone('leftToe', 0, 0, 0, 20, dt);
          dampBone('rightToe', 0, 0, 0, 20, dt);
          return;
        }

        if (state === 'busted') {
          dampPivot(0, 0, 0, 0, 0, 0, 14, dt);
          dampBone('hips', 0.08, 0, 0, 14, dt);
          dampBone('spine', -0.18, Math.sin(elapsed * 3.1) * 0.08, Math.cos(elapsed * 2.8) * 0.05, 14, dt);
          dampBone('midSpine', -0.12, 0, 0, 14, dt);
          dampBone('chest', -0.08, 0, 0, 14, dt);
          dampBone('neck', -0.06, Math.sin(elapsed * 3.4) * 0.1, 0, 16, dt);
          dampBone(
            'head',
            -0.12 + Math.sin(elapsed * 5.0) * 0.08,
            Math.sin(elapsed * 3.4) * 0.24,
            Math.cos(elapsed * 4.2) * 0.14,
            16,
            dt
          );
          dampBone('leftShoulder', 0, 0, 0, 14, dt);
          dampBone('rightShoulder', 0, 0, 0, 14, dt);
          dampBone('leftUpLeg', 0.72, 0, 0.06, 16, dt);
          dampBone('leftLeg', -1.42, 0, 0, 16, dt);
          dampBone('rightUpLeg', -0.32, 0, -0.06, 16, dt);
          dampBone('rightLeg', -1.48, 0, 0, 16, dt);
          dampBone('leftFoot', 0.25, 0, 0, 16, dt);
          dampBone('rightFoot', -0.18, 0, 0, 16, dt);
          dampBone('leftArm', 0.24, 0, leftArmRestDropZ - 0.12, 16, dt);
          dampBone('rightArm', 0.24, 0, rightArmRestDropZ + 0.12, 16, dt);
          dampBone('leftForeArm', 0.55, 0, leftForeInwardZ, 16, dt);
          dampBone('rightForeArm', 0.55, 0, rightForeInwardZ, 16, dt);
          snapLowestFootToTargetY(0.0, dt, 18);
          return;
        }

        // Default 'run' state: Realistic Human Sprint Biomechanics + Exact Ground-Locked Pelvis!
        // Only hips handles pelvic twist & lateral hip drop (no double-twist on bodyPivot!)
        dampPivot(0, bodyPivot.position.y, 0, 0, 0, 0, 28, dt);

        // Pelvis: slight forward tilt, rhythmic counter-twist, subtle Trendelenburg lateral drop on swing side
        dampBone('hips', 0.05, -sL * 0.11, cL * 0.042, 30, dt);

        // Distributed spinal forward sprint lean (~11.5 deg) & smooth thoracic counter-rotation opposing hips
        const spineCompress = Math.abs(cL) * 0.015 + landingSquash * 0.06;
        dampBone('spine', -0.08 - spineCompress, sL * 0.08, -cL * 0.025, 28, dt);
        dampBone('midSpine', -0.07 - spineCompress * 0.6, sL * 0.09, -cL * 0.02, 28, dt);
        dampBone('chest', -0.05, sL * 0.1, 0, 28, dt);

        // Gaze-stabilized neck & head
        dampBone('neck', 0.08, -sL * 0.06, cL * 0.015, 26, dt);
        dampBone('head', 0.11 + Math.abs(cL) * 0.02, -sL * 0.11, cL * 0.018, 26, dt);

        // Clavicle protraction/retraction adds fluid natural shoulder motion
        dampBone('leftShoulder', 0, -sL * 0.09, Math.max(0, sL) * 0.04, 30, dt);
        dampBone('rightShoulder', 0, sR * 0.09, -Math.max(0, sR) * 0.04, 30, dt);

        // Asymmetric Sprint Hip Drive: quick knee lift forward (+0.96), forceful rear toe-off (-0.56)
        const thighL = 0.16 + sL * 0.74 + 0.14 * Math.sin(2 * runPhase - 0.55);
        const thighR = 0.16 + sR * 0.74 + 0.14 * Math.sin(2 * (runPhase + Math.PI) - 0.55);
        dampBone('leftUpLeg', thighL, 0, 0.025, 36, dt);
        dampBone('rightUpLeg', thighR, 0, -0.025, 36, dt);

        // True Human Knee Curve:
        // - Deep heel-to-glute tuck during forward swing recovery (c > 0): up to -1.72 rad
        // - Controlled weight-absorption bend during mid-stance (c < 0, s near 0): ~ -0.44 rad
        // - Smooth pre-strike extension (s -> +1) and rear push-off snap (s -> -1)
        const recoverL = 1.48 * Math.pow(Math.max(0, cL + 0.12) / 1.12, 1.15);
        const stanceBendL = 0.36 * Math.max(0, -cL) * Math.max(0, 1 - Math.abs(sL) * 0.7);
        const recoverR = 1.48 * Math.pow(Math.max(0, cR + 0.12) / 1.12, 1.15);
        const stanceBendR = 0.36 * Math.max(0, -cR) * Math.max(0, 1 - Math.abs(sR) * 0.7);

        dampBone(
          'leftLeg',
          -Math.max(0.12, 0.12 + recoverL + stanceBendL + landingSquash * 0.28),
          0,
          0,
          36,
          dt
        );
        dampBone(
          'rightLeg',
          -Math.max(0.12, 0.12 + recoverR + stanceBendR + landingSquash * 0.28),
          0,
          0,
          36,
          dt
        );

        // Ankle dorsiflexion before footstrike & snappy plantarflexion on toe-off
        const ankleL = Math.max(0, sL) * 0.24 - Math.max(0, -sL) * 0.52;
        const ankleR = Math.max(0, sR) * 0.24 - Math.max(0, -sR) * 0.52;
        dampBone('leftFoot', ankleL, 0, 0, 36, dt);
        dampBone('rightFoot', ankleR, 0, 0, 36, dt);

        // Natural toe bend right at push-off
        dampBone('leftToe', Math.max(0, -sL - 0.25) * 0.42, 0, 0, 36, dt);
        dampBone('rightToe', Math.max(0, -sR - 0.25) * 0.42, 0, 0, 36, dt);

        // Clean Straight Forward-and-Back Sprinter Arm Swing (elbow & hand stay aligned clear of body)
        const armSwingL = -sL * 0.88 + 0.06;
        const armSwingR = -sR * 0.88 + 0.06;
        dampBone('leftArm', armSwingL, -0.02, leftArmRestDropZ - 0.11, 34, dt);
        dampBone('rightArm', armSwingR, 0.02, rightArmRestDropZ + 0.11, 34, dt);

        // Forearm stays in vertical forward-back plane (~90 deg drive forward, opening smoothly back)
        const foreBendL = Math.max(0.58, 0.92 - leftForeRestPitchX * 0.55 + Math.max(0, -sL) * 0.42);
        const foreBendR = Math.max(0.58, 0.92 - rightForeRestPitchX * 0.55 + Math.max(0, -sR) * 0.42);
        dampBone('leftForeArm', foreBendL, -0.14, leftForeInwardZ * 0.56, 34, dt);
        dampBone('rightForeArm', foreBendR, 0.14, rightForeInwardZ * 0.56, 34, dt);

        // Ground-contact pelvis height: stance foot kisses ground (y=0) while brief mid-stride flight lifts ~5.5cm
        const flightClearance = Math.pow(Math.max(0, Math.abs(sL) - 0.58) / 0.42, 1.35) * 0.055;
        snapLowestFootToTargetY(flightClearance, dt, 38);
        return;
      }

      // Mode 'mesh' fallback
      bodyPivot.scale.set(1, 1, 1);
      if (state === 'title') {
        dampPivot(0, Math.sin(elapsed * 2.2) * 0.02, 0, -0.06, Math.sin(elapsed * 1.5) * 0.08, 0, 12, dt);
      } else if (state === 'jetpack') {
        dampPivot(0, Math.sin(elapsed * 7.5) * 0.08, 0, -0.48, 0, 0, 16, dt);
      } else if (state === 'skateboard') {
        dampPivot(0, 0.22 + Math.sin(elapsed * 9) * 0.04, 0, -0.1, 0.56, 0, 18, dt);
      } else if (state === 'slide') {
        const ease = Math.min(1, rollProgress * 5.0, (1 - rollProgress) * 4.5);
        bodyPivot.scale.set(1 + 0.12 * ease, 1 - 0.38 * ease, 1 + 0.12 * ease);
        dampPivot(0, 0, 0, 0.65 * ease, -0.25 * ease, 0, 24, dt);
      } else if (state === 'jump') {
        const airPitch = THREE.MathUtils.clamp(-playerVy * 0.018, -0.22, 0.22);
        dampPivot(0, 0, 0, airPitch - 0.1, 0, 0, 20, dt);
      } else if (state === 'busted') {
        dampPivot(0, -0.22, 0, -0.35, Math.sin(elapsed * 3.1) * 0.16, Math.cos(elapsed * 2.8) * 0.12, 14, dt);
      } else {
        const bounce = Math.abs(Math.sin(runPhase)) * 0.1;
        const swayZ = Math.cos(runPhase) * 0.06;
        const twistY = -Math.sin(runPhase) * 0.12;
        dampPivot(0, bounce - landingSquash * 0.1, 0, -0.2, twistY, swayZ, 26, dt);
      }
    },
    dispose() {
      if (mixer) {
        mixer.stopAllAction();
      }
      for (const entry of outfitMaterials) {
        if (entry.activeTex) {
          entry.activeTex.dispose();
          entry.activeTex = null;
        }
      }
    },
  };

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    sprayCan,
    skateboard,
    jetpack: jetRig.group,
    jetpackFlames: jetRig.flames,
    dizzyStars,
    shadow,
    customController: controller,
    applyDressStyle,
  };
}
