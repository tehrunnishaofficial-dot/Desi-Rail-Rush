import * as THREE from 'three';
import { TrainVariant, ZoneId } from './types';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface TextureLibrary {
  trackColor: THREE.CanvasTexture;
  trackBump: THREE.CanvasTexture;
  trainSides: Record<TrainVariant | 'icf_graffiti', THREE.CanvasTexture>;
  trainFronts: Record<TrainVariant, THREE.CanvasTexture>;
  trainRoof: THREE.CanvasTexture;
  barricade: THREE.CanvasTexture;
  gantrySign: THREE.CanvasTexture;
  platformTop: THREE.CanvasTexture;
  coinFace: THREE.CanvasTexture;
  khakiFabric: THREE.CanvasTexture;
  denimFabric: THREE.CanvasTexture;
  radialShadow: THREE.CanvasTexture;
  stationBoards: Record<ZoneId, THREE.CanvasTexture>;
  houseWalls: THREE.CanvasTexture[];
  villageWall: THREE.CanvasTexture;
  terracottaRoof: THREE.CanvasTexture;
  shopFront: THREE.CanvasTexture;
  riverWater: THREE.CanvasTexture;
  villageField: THREE.CanvasTexture;
  skyGradient: THREE.CanvasTexture;
  skateboardDeck: THREE.CanvasTexture;
  cloudSprites: THREE.CanvasTexture[];
  platformBump: THREE.CanvasTexture;
  riverBump: THREE.CanvasTexture;
  caveRock: THREE.CanvasTexture;
  caveRockBump: THREE.CanvasTexture;
  sunGlow: THREE.CanvasTexture;
  setAnisotropy: (anisotropy: number) => void;
  dispose: () => void;
}

export function createTextureLibrary(maxAnisotropy: number): TextureLibrary {
  const disposables: THREE.Texture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    disposables.push(t);
    return t;
  };

  // 1. Track Ballast + Concrete Sleepers + Brushed Steel Rails
  const [trackCanvas, tctx] = makeCanvas(1024, 1024);
  const [bumpCanvas, bctx] = makeCanvas(1024, 1024);

  tctx.fillStyle = '#534d47';
  tctx.fillRect(0, 0, 1024, 1024);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const sz = 2 + Math.random() * 5;
    const lum = 56 + Math.floor(Math.random() * 52);
    tctx.fillStyle = `rgb(${lum + 8}, ${lum + 3}, ${lum - 2})`;
    tctx.fillRect(x, y, sz, sz);
    const bVal = 70 + Math.floor(Math.random() * 90);
    bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bctx.fillRect(x, y, sz, sz);
  }

  const laneCenters = [170, 512, 854];
  const sleeperCount = 12;
  const sleeperStep = 1024 / sleeperCount;

  laneCenters.forEach((cx) => {
    const grad = tctx.createLinearGradient(cx - 120, 0, cx + 120, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(20,16,12,0.4)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    tctx.fillStyle = grad;
    tctx.fillRect(cx - 120, 0, 240, 1024);

    for (let s = 0; s < sleeperCount; s++) {
      const sy = s * sleeperStep + 14;
      tctx.fillStyle = '#78736d';
      tctx.fillRect(cx - 128, sy, 256, 34);
      tctx.fillStyle = '#5a5652';
      tctx.fillRect(cx - 128, sy + 26, 256, 8);
      bctx.fillStyle = '#c8c8c8';
      bctx.fillRect(cx - 128, sy, 256, 34);

      tctx.fillStyle = '#2d241f';
      tctx.fillRect(cx - 88, sy + 4, 24, 26);
      tctx.fillRect(cx + 64, sy + 4, 24, 26);
    }

    [-76, 76].forEach((offset) => {
      const rx = cx + offset;
      tctx.fillStyle = '#633c29';
      tctx.fillRect(rx - 10, 0, 20, 1024);
      const railGrad = tctx.createLinearGradient(rx - 6, 0, rx + 6, 0);
      railGrad.addColorStop(0, '#6a727c');
      railGrad.addColorStop(0.5, '#e8eff7');
      railGrad.addColorStop(1, '#58606a');
      tctx.fillStyle = railGrad;
      tctx.fillRect(rx - 5, 0, 10, 1024);
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(rx - 6, 0, 12, 1024);
    });
  });

  const trackColor = track(finalizeColorTexture(trackCanvas, maxAnisotropy, 1, 5));
  const trackBump = track(finalizeDataTexture(bumpCanvas, maxAnisotropy, 1, 5));

  // 2. Train Side Textures (Tejas Saffron-Maroon, Garib Rath Emerald-Yellow, ICF Blue, LHB Red, Freight)
  function buildTrainSide(variant: TrainVariant | 'icf_graffiti'): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(1024, 512);

    if (variant === 'tejas_orange') {
      // Iconic Tejas Express Saffron-Orange & Deep Maroon Livery (Zero White!)
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(0, 0, 1024, 512);

      // Deep Maroon-Plum upper & lower bands
      ctx.fillStyle = '#581c2b';
      ctx.fillRect(0, 0, 1024, 78);
      ctx.fillRect(0, 360, 1024, 152);

      // Sweeping Gold-Yellow Tejas Sunburst Ribbon
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, 320);
      ctx.bezierCurveTo(280, 290, 680, 370, 1024, 320);
      ctx.lineTo(1024, 360);
      ctx.lineTo(0, 360);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 82, 1024, 12);

      // Continuous Smoked-Black Panoramic Windows
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(108, 120, 808, 134);
      for (let i = 0; i < 8; i++) {
        const wx = 120 + i * 100;
        const wGrad = ctx.createLinearGradient(wx, 126, wx, 246);
        wGrad.addColorStop(0, '#1e293b');
        wGrad.addColorStop(0.4, '#334155');
        wGrad.addColorStop(1, '#090d16');
        ctx.fillStyle = wGrad;
        ctx.fillRect(wx, 126, 86, 120);

        ctx.fillStyle = 'rgba(254, 240, 138, 0.2)';
        ctx.beginPath();
        ctx.moveTo(wx + 6, 130);
        ctx.lineTo(wx + 38, 130);
        ctx.lineTo(wx + 16, 242);
        ctx.lineTo(wx + 6, 242);
        ctx.closePath();
        ctx.fill();
      }

      // Maroon & Saffron Plug Doors
      [28, 930].forEach((dx) => {
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(dx, 92, 68, 390);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.strokeRect(dx + 2, 94, 64, 386);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(dx + 16, 126, 36, 122);
      });

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TEJAS EXPRESS · तेजस एक्सप्रेस', 512, 290);

      return track(finalizeColorTexture(c, maxAnisotropy));
    }

    const palettes: Record<
      Exclude<TrainVariant | 'icf_graffiti', 'tejas_orange'>,
      { upper: string; mid: string; lower: string; stripe: string; winFrame: string }
    > = {
      icf_blue: {
        upper: '#14448c',
        mid: '#2366ba',
        lower: '#10356d',
        stripe: '#facc15',
        winFrame: '#9ab0c7',
      },
      icf_graffiti: {
        upper: '#14448c',
        mid: '#2366ba',
        lower: '#10356d',
        stripe: '#facc15',
        winFrame: '#9ab0c7',
      },
      lhb_red: {
        upper: '#8d1924',
        mid: '#b9202e',
        lower: '#6f141d',
        stripe: '#cbd5e1',
        winFrame: '#4a5568',
      },
      garib_green: {
        upper: '#14532d',
        mid: '#15803d',
        lower: '#0f3d21',
        stripe: '#facc15',
        winFrame: '#d9f99d',
      },
      cargo_olive: {
        upper: '#4b593c',
        mid: '#5a6b48',
        lower: '#3a422f',
        stripe: '#d97706',
        winFrame: '#2d3326',
      },
    };

    const p = palettes[variant];
    ctx.fillStyle = p.upper;
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = p.lower;
    ctx.fillRect(0, 340, 1024, 172);
    ctx.fillStyle = p.mid;
    ctx.fillRect(0, 130, 1024, 210);
    ctx.fillStyle = p.stripe;
    ctx.fillRect(0, 96, 1024, 24);
    ctx.fillRect(0, 324, 1024, 16);

    for (let x = 0; x < 1024; x += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, 344, 4, 160);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x + 4, 344, 3, 160);
    }

    if (variant !== 'cargo_olive') {
      [40, 914].forEach((dx) => {
        ctx.fillStyle = p.lower;
        ctx.fillRect(dx, 90, 72, 410);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 4;
        ctx.strokeRect(dx + 2, 92, 68, 406);
        ctx.fillStyle = '#1b2636';
        ctx.fillRect(dx + 16, 132, 40, 88);
      });

      for (let i = 0; i < 6; i++) {
        const wx = 152 + i * 124;
        ctx.fillStyle = p.winFrame;
        ctx.fillRect(wx - 4, 140, 92, 98);
        const wGrad = ctx.createLinearGradient(wx, 144, wx, 234);
        wGrad.addColorStop(0, '#131d2b');
        wGrad.addColorStop(0.5, '#253952');
        wGrad.addColorStop(1, '#0d1520');
        ctx.fillStyle = wGrad;
        ctx.fillRect(wx, 144, 84, 90);

        if (variant === 'icf_blue' || variant === 'icf_graffiti' || variant === 'garib_green') {
          ctx.fillStyle = '#9aa8b8';
          ctx.fillRect(wx, 168, 84, 4);
          ctx.fillRect(wx, 188, 84, 4);
          ctx.fillRect(wx, 208, 84, 4);
        }
      }

      ctx.fillStyle = '#facc15';
      ctx.fillRect(410, 268, 204, 34);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('भारतीय रेल · INDIAN RAIL', 512, 291);
    } else {
      for (let x = 30; x < 994; x += 64) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(x, 60, 14, 390);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + 14, 60, 4, 390);
      }
      ctx.fillStyle = '#404c33';
      ctx.fillRect(390, 90, 240, 340);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 6;
      ctx.strokeRect(390, 90, 240, 340);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('WR 48291', 510, 270);
    }

    if (variant === 'icf_graffiti') {
      const splashes = [
        { x: 310, y: 390, r: 95, col: 'rgba(249, 115, 22, 0.85)' },
        { x: 450, y: 360, r: 105, col: 'rgba(6, 182, 212, 0.85)' },
        { x: 610, y: 400, r: 90, col: 'rgba(250, 204, 21, 0.88)' },
        { x: 740, y: 370, r: 80, col: 'rgba(236, 72, 153, 0.82)' },
      ];
      splashes.forEach((s) => {
        const g = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, s.r);
        g.addColorStop(0, s.col);
        g.addColorStop(0.65, s.col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.save();
      ctx.translate(520, 395);
      ctx.rotate(-0.06);
      ctx.font = '900 92px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText('DESI RUSH', 0, 0);
      const tagGrad = ctx.createLinearGradient(-220, -40, 220, 20);
      tagGrad.addColorStop(0, '#facc15');
      tagGrad.addColorStop(0.5, '#fb923c');
      tagGrad.addColorStop(1, '#22d3ee');
      ctx.fillStyle = tagGrad;
      ctx.fillText('DESI RUSH', 0, 0);
      ctx.restore();

      for (let d = 0; d < 28; d++) {
        const dx = 220 + Math.random() * 580;
        const dy = 380 + Math.random() * 50;
        ctx.fillStyle = ['#f97316', '#22d3ee', '#facc15', '#ec4899'][d % 4];
        ctx.fillRect(dx, dy, 4 + Math.random() * 5, 25 + Math.random() * 55);
      }
    }

    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, 488, 1024, 24);
    return track(finalizeColorTexture(c, maxAnisotropy));
  }

  function buildTrainFront(variant: TrainVariant): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(512, 512);

    if (variant === 'tejas_orange') {
      // Tejas Saffron-Orange & Deep Maroon Nose Livery
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(0, 0, 512, 512);

      ctx.fillStyle = '#581c2b';
      ctx.beginPath();
      ctx.moveTo(0, 250);
      ctx.lineTo(256, 330);
      ctx.lineTo(512, 250);
      ctx.lineTo(512, 445);
      ctx.lineTo(256, 485);
      ctx.lineTo(0, 445);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 232, 512, 18);

      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.moveTo(46, 95);
      ctx.lineTo(466, 95);
      ctx.lineTo(440, 226);
      ctx.lineTo(72, 226);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
      ctx.beginPath();
      ctx.moveTo(64, 106);
      ctx.lineTo(200, 106);
      ctx.lineTo(135, 214);
      ctx.lineTo(78, 214);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#111827';
      ctx.fillRect(148, 36, 216, 38);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 19px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TEJAS EXPRESS', 256, 62);

      return track(finalizeColorTexture(c, maxAnisotropy));
    }

    const bodyColors: Record<Exclude<TrainVariant, 'tejas_orange'>, string> = {
      icf_blue: '#164b99',
      lhb_red: '#a31c29',
      garib_green: '#15803d',
      cargo_olive: '#4b593c',
    };
    ctx.fillStyle = bodyColors[variant];
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 255, 512, 34);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(58, 92, 165, 118);
    ctx.fillRect(289, 92, 165, 118);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(58, 92, 165, 118);
    ctx.strokeRect(289, 92, 165, 118);

    ctx.fillStyle = 'rgba(148, 197, 255, 0.25)';
    ctx.beginPath();
    ctx.moveTo(68, 102);
    ctx.lineTo(155, 102);
    ctx.lineTo(95, 200);
    ctx.lineTo(68, 200);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.fillRect(156, 28, 200, 42);
    ctx.fillStyle = '#f97316';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('12951 EXPRESS', 256, 56);

    for (let x = 0; x < 512; x += 48) {
      ctx.fillStyle = (x / 48) % 2 === 0 ? '#dc2626' : '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(x, 425);
      ctx.lineTo(x + 48, 425);
      ctx.lineTo(x + 28, 512);
      ctx.lineTo(x - 20, 512);
      ctx.closePath();
      ctx.fill();
    }

    return track(finalizeColorTexture(c, maxAnisotropy));
  }

  // Train roof corrugated metal
  const [roofC, roofCtx] = makeCanvas(512, 512);
  roofCtx.fillStyle = '#6c7682';
  roofCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 16) {
    roofCtx.fillStyle = 'rgba(0,0,0,0.16)';
    roofCtx.fillRect(0, y, 512, 4);
    roofCtx.fillStyle = 'rgba(255,255,255,0.08)';
    roofCtx.fillRect(0, y + 4, 512, 3);
  }
  const trainRoof = track(finalizeColorTexture(roofC, maxAnisotropy, 1, 3));

  // 3. Barricade & Gantry Sign
  const [barC, barCtx] = makeCanvas(512, 128);
  barCtx.fillStyle = '#facc15';
  barCtx.fillRect(0, 0, 512, 128);
  barCtx.fillStyle = '#18181b';
  for (let x = -128; x < 640; x += 64) {
    barCtx.beginPath();
    barCtx.moveTo(x, 0);
    barCtx.lineTo(x + 32, 0);
    barCtx.lineTo(x + 96, 128);
    barCtx.lineTo(x + 64, 128);
    barCtx.closePath();
    barCtx.fill();
  }
  barCtx.fillStyle = '#18181b';
  barCtx.fillRect(156, 36, 200, 56);
  barCtx.fillStyle = '#facc15';
  barCtx.font = '900 28px sans-serif';
  barCtx.textAlign = 'center';
  barCtx.fillText('सावधान · STOP', 256, 74);
  const barricade = track(finalizeColorTexture(barC, maxAnisotropy));

  const [ganC, ganCtx] = makeCanvas(512, 128);
  ganCtx.fillStyle = '#b91c1c';
  ganCtx.fillRect(0, 0, 512, 128);
  ganCtx.strokeStyle = '#f8fafc';
  ganCtx.lineWidth = 8;
  ganCtx.strokeRect(8, 8, 496, 112);
  ganCtx.fillStyle = '#facc15';
  ganCtx.font = '900 32px sans-serif';
  ganCtx.textAlign = 'center';
  ganCtx.fillText('25000V · DUCK!', 256, 76);
  const gantrySign = track(finalizeColorTexture(ganC, maxAnisotropy));

  // 4. Platform Top
  const [platC, platCtx] = makeCanvas(512, 512);
  const [platBumpC, platBumpCtx] = makeCanvas(512, 512);
  platCtx.fillStyle = '#a39c93';
  platCtx.fillRect(0, 0, 512, 512);
  platBumpCtx.fillStyle = '#b0b0b0';
  platBumpCtx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) {
    for (let y = 0; y < 512; y += 64) {
      const shade = 148 + Math.floor(Math.random() * 20);
      platCtx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 9})`;
      platCtx.fillRect(x + 2, y + 2, 60, 60);
      platBumpCtx.fillStyle = '#e2e2e2';
      platBumpCtx.fillRect(x + 3, y + 3, 58, 58);
      platBumpCtx.fillStyle = '#383838';
      platBumpCtx.fillRect(x, y, 64, 2);
      platBumpCtx.fillRect(x, y, 2, 64);
    }
  }
  for (let i = 0; i < 2500; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    platCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    platCtx.fillRect(gx, gy, 2, 2);
  }
  platCtx.fillStyle = '#eab308';
  platCtx.fillRect(0, 0, 44, 512);
  // Tactile yellow warning dots along platform edge
  for (let y = 10; y < 512; y += 16) {
    platBumpCtx.fillStyle = '#ffffff';
    platBumpCtx.fillRect(10, y, 8, 8);
    platBumpCtx.fillRect(26, y + 6, 8, 8);
  }
  platCtx.fillStyle = '#f8fafc';
  platCtx.fillRect(54, 0, 10, 512);
  const platformTop = track(finalizeColorTexture(platC, maxAnisotropy, 1, 6));
  const platformBump = track(finalizeDataTexture(platBumpC, maxAnisotropy, 1, 6));

  // 5. Rupee Coin Face
  const [coinC, coinCtx] = makeCanvas(256, 256);
  const coinGrad = coinCtx.createRadialGradient(128, 128, 12, 128, 128, 128);
  coinGrad.addColorStop(0, '#fef08a');
  coinGrad.addColorStop(0.6, '#f59e0b');
  coinGrad.addColorStop(1, '#b45309');
  coinCtx.fillStyle = coinGrad;
  coinCtx.fillRect(0, 0, 256, 256);
  coinCtx.strokeStyle = '#78350f';
  coinCtx.lineWidth = 10;
  coinCtx.beginPath();
  coinCtx.arc(128, 128, 104, 0, Math.PI * 2);
  coinCtx.stroke();
  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2;
    coinCtx.fillStyle = '#fef08a';
    coinCtx.beginPath();
    coinCtx.arc(128 + Math.cos(ang) * 90, 128 + Math.sin(ang) * 90, 4, 0, Math.PI * 2);
    coinCtx.fill();
  }
  coinCtx.fillStyle = '#78350f';
  coinCtx.font = '900 116px sans-serif';
  coinCtx.textAlign = 'center';
  coinCtx.textBaseline = 'middle';
  coinCtx.fillText('₹', 128, 134);
  const coinFace = track(finalizeColorTexture(coinC, maxAnisotropy));

  // 6. Khaki, Denim, Shadow
  const [khC, khCtx] = makeCanvas(128, 128);
  khCtx.fillStyle = '#b49463';
  khCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1600; i++) {
    const v = 155 + Math.floor(Math.random() * 35);
    khCtx.fillStyle = `rgb(${v}, ${Math.floor(v * 0.82)}, ${Math.floor(v * 0.55)})`;
    khCtx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const khakiFabric = track(finalizeColorTexture(khC, maxAnisotropy, 2, 2));

  const [dnC, dnCtx] = makeCanvas(128, 128);
  dnCtx.fillStyle = '#243b55';
  dnCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1600; i++) {
    const v = 28 + Math.floor(Math.random() * 30);
    dnCtx.fillStyle = `rgb(${v}, ${v + 18}, ${v + 44})`;
    dnCtx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const denimFabric = track(finalizeColorTexture(dnC, maxAnisotropy, 2, 2));

  const [shC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.65)');
  shGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const radialShadow = track(finalizeColorTexture(shC, maxAnisotropy));

  // 7. Indian Station Boards
  function buildStationBoard(english: string, hindi: string): THREE.CanvasTexture {
    const [sbC, sbCtx] = makeCanvas(512, 224);
    sbCtx.fillStyle = '#facc15';
    sbCtx.fillRect(0, 0, 512, 224);
    sbCtx.strokeStyle = '#18181b';
    sbCtx.lineWidth = 10;
    sbCtx.strokeRect(10, 10, 492, 204);
    sbCtx.fillStyle = '#18181b';
    sbCtx.font = 'bold 52px sans-serif';
    sbCtx.textAlign = 'center';
    sbCtx.fillText(hindi, 256, 94);
    sbCtx.font = '900 38px sans-serif';
    sbCtx.fillText(english.toUpperCase(), 256, 166);
    return track(finalizeColorTexture(sbC, maxAnisotropy));
  }

  const stationBoards: Record<ZoneId, THREE.CanvasTexture> = {
    station: buildStationBoard('CENTRAL JN.', 'सेंट्रल जंक्शन'),
    village: buildStationBoard('GRAMIN HALT', 'हरित गाँव'),
    city: buildStationBoard('METRO BAZAAR', 'शहर बाज़ार'),
    river: buildStationBoard('GANGA BRIDGE', 'गंगा ब्रिज'),
    cave: buildStationBoard('SAHYADRI TUNNEL', 'पहाड़ी सुरंग'),
  };

  // 8. Indian City House Facade Textures (3 colorful textured stucco + balconies + shuttered windows!)
  function buildCityHouseWall(wallHex: string, trimHex: string, shutterHex: string): THREE.CanvasTexture {
    const [hc, hctx] = makeCanvas(512, 512);
    hctx.fillStyle = wallHex;
    hctx.fillRect(0, 0, 512, 512);

    // Subtle plaster texture speckles
    for (let i = 0; i < 2000; i++) {
      hctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
      hctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
    }

    // Horizontal decorative floor cornices
    hctx.fillStyle = trimHex;
    hctx.fillRect(0, 0, 512, 24);
    hctx.fillRect(0, 166, 512, 18);
    hctx.fillRect(0, 338, 512, 18);

    // Windows across 3 floors
    for (let row = 0; row < 3; row++) {
      const wy = 44 + row * 170;
      for (let col = 0; col < 3; col++) {
        const wx = 44 + col * 152;
        // Window overhang chhajja
        hctx.fillStyle = trimHex;
        hctx.fillRect(wx - 10, wy - 12, 120, 12);
        // Wooden shutters on sides
        hctx.fillStyle = shutterHex;
        hctx.fillRect(wx - 4, wy, 22, 86);
        hctx.fillRect(wx + 82, wy, 22, 86);
        // Dark window glass + iron grill bars
        hctx.fillStyle = '#1e293b';
        hctx.fillRect(wx + 18, wy, 64, 86);
        hctx.fillStyle = '#94a3b8';
        for (let b = 1; b <= 3; b++) {
          hctx.fillRect(wx + 18, wy + b * 22, 64, 3);
        }
        // Balcony railing on middle floor
        if (row === 1) {
          hctx.fillStyle = '#334155';
          hctx.fillRect(wx - 12, wy + 72, 124, 6);
          for (let r = 0; r < 6; r++) {
            hctx.fillRect(wx - 8 + r * 22, wy + 76, 4, 24);
          }
        }
      }
    }
    return track(finalizeColorTexture(hc, maxAnisotropy));
  }

  const houseWalls = [
    buildCityHouseWall('#f4b97b', '#fff5e6', '#0f766e'),
    buildCityHouseWall('#f28482', '#fef2f2', '#1d4ed8'),
    buildCityHouseWall('#8ecae6', '#f8fafc', '#b45309'),
  ];

  // 9. Indian Village Mud / Lime-Washed Cottage Wall
  const [vc, vctx] = makeCanvas(512, 256);
  vctx.fillStyle = '#f5e6c8';
  vctx.fillRect(0, 0, 512, 256);
  // Terracotta / red-ochre Geru lower border band (classic Indian village house!)
  vctx.fillStyle = '#b45309';
  vctx.fillRect(0, 184, 512, 72);
  vctx.fillStyle = '#f8fafc';
  // Decorative white folk geometric dots/triangles along border
  for (let x = 16; x < 512; x += 32) {
    vctx.beginPath();
    vctx.moveTo(x, 184);
    vctx.lineTo(x + 12, 166);
    vctx.lineTo(x + 24, 184);
    vctx.closePath();
    vctx.fill();
  }
  // Wooden double door in center
  vctx.fillStyle = '#5c3317';
  vctx.fillRect(206, 86, 100, 170);
  vctx.strokeStyle = '#3b1e0a';
  vctx.lineWidth = 6;
  vctx.strokeRect(206, 86, 100, 170);
  vctx.beginPath();
  vctx.moveTo(256, 86);
  vctx.lineTo(256, 256);
  vctx.stroke();
  // Two wooden shuttered windows
  [66, 366].forEach((wx) => {
    vctx.fillStyle = '#0f766e';
    vctx.fillRect(wx, 74, 80, 74);
    vctx.fillStyle = '#1e293b';
    vctx.fillRect(wx + 14, 84, 52, 54);
    vctx.fillStyle = '#f8fafc';
    vctx.fillRect(wx + 38, 84, 4, 54);
  });
  const villageWall = track(finalizeColorTexture(vc, maxAnisotropy));

  // 10. Clay Terracotta Khaprel Roof Texture
  const [rc, rctx] = makeCanvas(256, 256);
  rctx.fillStyle = '#b94a28';
  rctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 24) {
      rctx.fillStyle = (x / 24 + y / 32) % 2 === 0 ? '#c85531' : '#a13e20';
      rctx.fillRect(x + 1, y + 1, 22, 30);
      rctx.fillStyle = 'rgba(0,0,0,0.22)';
      rctx.fillRect(x, y + 28, 24, 4);
    }
  }
  const terracottaRoof = track(finalizeColorTexture(rc, maxAnisotropy, 2, 2));

  // 11. Indian Bazaar Shopfront Texture
  const [sc, sctx] = makeCanvas(512, 256);
  sctx.fillStyle = '#fef3c7';
  sctx.fillRect(0, 0, 512, 256);
  // Colorful striped awning
  for (let x = 0; x < 512; x += 32) {
    sctx.fillStyle = (x / 32) % 2 === 0 ? '#dc2626' : '#f8fafc';
    sctx.fillRect(x, 68, 32, 42);
  }
  // Shop signboard
  sctx.fillStyle = '#1e3a8a';
  sctx.fillRect(24, 12, 464, 52);
  sctx.fillStyle = '#facc15';
  sctx.font = '900 28px sans-serif';
  sctx.textAlign = 'center';
  sctx.fillText('चाय · चायनाश्ता · BAZAAR', 256, 48);
  // Open shop counter & shutter
  sctx.fillStyle = '#334155';
  sctx.fillRect(36, 114, 180, 142);
  sctx.fillStyle = '#94a3b8';
  for (let y = 124; y < 248; y += 16) {
    sctx.fillRect(36, y, 180, 4);
  }
  sctx.fillStyle = '#0f172a';
  sctx.fillRect(240, 114, 236, 142);
  sctx.fillStyle = '#f97316';
  sctx.fillRect(240, 200, 236, 56);
  const shopFront = track(finalizeColorTexture(sc, maxAnisotropy));

  // 12. Shimmering Blue River Water Color + Ripple Bump
  const [wc, wctx] = makeCanvas(512, 512);
  const [wbc, wbctx] = makeCanvas(512, 512);
  const wGrad = wctx.createLinearGradient(0, 0, 512, 0);
  wGrad.addColorStop(0, '#0284c7');
  wGrad.addColorStop(0.5, '#0ea5e9');
  wGrad.addColorStop(1, '#0284c7');
  wctx.fillStyle = wGrad;
  wctx.fillRect(0, 0, 512, 512);
  wbctx.fillStyle = '#808080';
  wbctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 450; i++) {
    const wx = Math.random() * 512;
    const wy = Math.random() * 512;
    const rw = 28 + Math.random() * 44;
    const rh = 5 + Math.random() * 4;
    wctx.fillStyle = i % 3 === 0 ? 'rgba(224, 242, 254, 0.35)' : 'rgba(3, 105, 161, 0.4)';
    wctx.fillRect(wx, wy, rw, rh);
    wbctx.fillStyle = i % 2 === 0 ? '#d8d8d8' : '#404040';
    wbctx.fillRect(wx, wy, rw, rh);
  }
  const riverWater = track(finalizeColorTexture(wc, maxAnisotropy, 4, 8));
  const riverBump = track(finalizeDataTexture(wbc, maxAnisotropy, 4, 8));

  // 13. Lush Green Village Field Texture
  const [fc, fctx] = makeCanvas(256, 256);
  fctx.fillStyle = '#4d8b31';
  fctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    fctx.fillStyle = (y / 32) % 2 === 0 ? '#5ca138' : '#3f7827';
    fctx.fillRect(0, y, 256, 32);
  }
  for (let i = 0; i < 1000; i++) {
    fctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
    fctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  const villageField = track(finalizeColorTexture(fc, maxAnisotropy, 6, 8));

  // 14. Vivid Blue Sky Gradient Dome Texture
  const [skyC, skyCtx] = makeCanvas(64, 512);
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0, '#0f5ad6');
  skyGrad.addColorStop(0.45, '#2b88f5');
  skyGrad.addColorStop(0.78, '#7cc6fc');
  skyGrad.addColorStop(1, '#bce6ff');
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 64, 512);
  const skyGradient = track(finalizeColorTexture(skyC, maxAnisotropy));

  // 15. Desi Skateboard Deck Texture
  const [skC, skCtx] = makeCanvas(256, 512);
  const skGrad = skCtx.createLinearGradient(0, 0, 0, 512);
  skGrad.addColorStop(0, '#f97316');
  skGrad.addColorStop(0.5, '#facc15');
  skGrad.addColorStop(1, '#ec4899');
  skCtx.fillStyle = skGrad;
  skCtx.fillRect(0, 0, 256, 512);
  skCtx.strokeStyle = '#0f172a';
  skCtx.lineWidth = 14;
  skCtx.strokeRect(10, 10, 236, 492);
  skCtx.fillStyle = '#0f172a';
  skCtx.beginPath();
  skCtx.arc(128, 256, 62, 0, Math.PI * 2);
  skCtx.fill();
  skCtx.fillStyle = '#38bdf8';
  skCtx.beginPath();
  skCtx.arc(128, 256, 38, 0, Math.PI * 2);
  skCtx.fill();
  const skateboardDeck = track(finalizeColorTexture(skC, maxAnisotropy));

  // 16. Real-Life Soft Volumetric Cumulus Cloud Sprites (2 natural shapes)
  function buildCloudSprite(seedOffset: number): THREE.CanvasTexture {
    const [cc, cctx] = makeCanvas(512, 256);
    cctx.clearRect(0, 0, 512, 256);

    const drawSoftPuff = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      topColor: string,
      midColor: string
    ) => {
      cctx.save();
      cctx.translate(cx, cy);
      cctx.scale(1, ry / rx);
      const g = cctx.createRadialGradient(0, -rx * 0.15, rx * 0.08, 0, 0, rx);
      g.addColorStop(0, topColor);
      g.addColorStop(0.5, midColor);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      cctx.fillStyle = g;
      cctx.beginPath();
      cctx.arc(0, 0, rx, 0, Math.PI * 2);
      cctx.fill();
      cctx.restore();
    };

    // Subtle cool sky-shadow belly puffs along the bottom
    const baseY = 165;
    for (let i = 0; i < 6; i++) {
      const x = 110 + i * 58 + Math.sin(seedOffset + i) * 14;
      drawSoftPuff(x, baseY + 12, 72, 42, 'rgba(205, 224, 245, 0.72)', 'rgba(186, 212, 240, 0.35)');
    }

    // Layered sunlit bright cumulus puffs building natural billowing height
    const puffs = [
      { x: 120, y: 150, rx: 75, ry: 52 },
      { x: 188, y: 112, rx: 92, ry: 68 },
      { x: 266, y: 94, rx: 105, ry: 78 },
      { x: 344, y: 118, rx: 88, ry: 62 },
      { x: 400, y: 152, rx: 68, ry: 48 },
      { x: 230, y: 142, rx: 95, ry: 56 },
      { x: 305, y: 146, rx: 88, ry: 54 },
    ];
    puffs.forEach((p, idx) => {
      const jx = p.x + Math.cos(seedOffset * 3 + idx * 1.7) * 12;
      const jy = p.y + Math.sin(seedOffset * 2 + idx * 1.3) * 8;
      drawSoftPuff(jx, jy, p.rx, p.ry, 'rgba(255, 255, 255, 0.96)', 'rgba(245, 250, 255, 0.55)');
    });

    return track(finalizeColorTexture(cc, maxAnisotropy));
  }

  const cloudSprites = [buildCloudSprite(1.2), buildCloudSprite(3.7)];

  // 17. Warm Atmospheric Sun Bloom Sprite
  const [sunC, sunCtx] = makeCanvas(256, 256);
  const sGrad = sunCtx.createRadialGradient(128, 128, 8, 128, 128, 126);
  sGrad.addColorStop(0, 'rgba(255, 253, 240, 1)');
  sGrad.addColorStop(0.18, 'rgba(254, 243, 199, 0.85)');
  sGrad.addColorStop(0.45, 'rgba(253, 224, 71, 0.28)');
  sGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
  sunCtx.fillStyle = sGrad;
  sunCtx.fillRect(0, 0, 256, 256);
  const sunGlow = track(finalizeColorTexture(sunC, maxAnisotropy));

  // 18. Chiseled Sahyadri Mountain Cave Basalt Rock + Tactile Bump Relief
  const [crC, crCtx] = makeCanvas(512, 512);
  const [crbC, crbCtx] = makeCanvas(512, 512);
  crCtx.fillStyle = '#292524';
  crCtx.fillRect(0, 0, 512, 512);
  crbCtx.fillStyle = '#505050';
  crbCtx.fillRect(0, 0, 512, 512);

  // Horizontal stratified rock layers & dark chiseled granite blocks
  for (let row = 0; row < 8; row++) {
    const ry = row * 64;
    const cols = 4 + (row % 2);
    const colW = 512 / cols;
    for (let c = 0; c < cols; c++) {
      const rx = c * colW;
      const shade = 34 + ((row * 13 + c * 29) % 28);
      crCtx.fillStyle = `rgb(${shade + 6}, ${shade + 2}, ${shade - 2})`;
      crCtx.fillRect(rx + 3, ry + 3, colW - 6, 58);

      const bumpLum = 120 + ((row * 23 + c * 41) % 95);
      crbCtx.fillStyle = `rgb(${bumpLum}, ${bumpLum}, ${bumpLum})`;
      crbCtx.fillRect(rx + 4, ry + 4, colW - 8, 56);
    }
    crCtx.fillStyle = 'rgba(12, 10, 9, 0.65)';
    crCtx.fillRect(0, ry, 512, 4);
    crbCtx.fillStyle = '#181818';
    crbCtx.fillRect(0, ry, 512, 5);
  }
  for (let i = 0; i < 4200; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const sz = 2 + Math.random() * 4;
    crCtx.fillStyle = i % 3 === 0 ? 'rgba(120, 113, 108, 0.2)' : 'rgba(10, 10, 12, 0.25)';
    crCtx.fillRect(gx, gy, sz, sz);
    const bVal = i % 2 === 0 ? 185 : 35;
    crbCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.45)`;
    crbCtx.fillRect(gx, gy, sz, sz);
  }
  const caveRock = track(finalizeColorTexture(crC, maxAnisotropy, 2, 3));
  const caveRockBump = track(finalizeDataTexture(crbC, maxAnisotropy, 2, 3));

  return {
    trackColor,
    trackBump,
    trainSides: {
      icf_blue: buildTrainSide('icf_blue'),
      icf_graffiti: buildTrainSide('icf_graffiti'),
      lhb_red: buildTrainSide('lhb_red'),
      garib_green: buildTrainSide('garib_green'),
      cargo_olive: buildTrainSide('cargo_olive'),
      tejas_orange: buildTrainSide('tejas_orange'),
    },
    trainFronts: {
      icf_blue: buildTrainFront('icf_blue'),
      lhb_red: buildTrainFront('lhb_red'),
      garib_green: buildTrainFront('garib_green'),
      cargo_olive: buildTrainFront('cargo_olive'),
      tejas_orange: buildTrainFront('tejas_orange'),
    },
    trainRoof,
    barricade,
    gantrySign,
    platformTop,
    coinFace,
    khakiFabric,
    denimFabric,
    radialShadow,
    stationBoards,
    houseWalls,
    villageWall,
    terracottaRoof,
    shopFront,
    riverWater,
    villageField,
    skyGradient,
    skateboardDeck,
    cloudSprites,
    platformBump,
    riverBump,
    caveRock,
    caveRockBump,
    sunGlow,
    setAnisotropy: (anisotropy: number) => {
      const clamped = Math.max(1, Math.min(maxAnisotropy, anisotropy));
      disposables.forEach((t) => {
        t.anisotropy = clamped;
        t.needsUpdate = true;
      });
    },
    dispose: () => {
      disposables.forEach((t) => t.dispose());
    },
  };
}
