import * as THREE from 'three';
import {
  GOAL_DEPTH,
  GOAL_HALF_W,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  HALF_L,
  HALF_W,
  PITCH_LENGTH,
  PITCH_WIDTH,
} from '../matchSim';
import type { Club, WeatherType } from '../../types/game';

export interface StadiumBuildResult {
  group: THREE.Group;
  crowdMesh: THREE.InstancedMesh;
  crowdBaseY: Float32Array;
  crowdCount: number;
  crowdDummy: THREE.Object3D;
  crowdPositions: Float32Array;
  adTexture: THREE.CanvasTexture;
  cornerFlags: THREE.Mesh[];
  goalNetGroups: [THREE.Group, THREE.Group];
  rainMesh: THREE.InstancedMesh | null;
  rainPositions: Float32Array | null;
  skyColor: number;
  fogDensity: number;
  disposables: { dispose(): void }[];
}

function createSkyDomeTexture(weather: WeatherType): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);

  if (weather === 'Dusk') {
    grad.addColorStop(0.0, '#090F1E');
    grad.addColorStop(0.32, '#172540');
    grad.addColorStop(0.52, '#3B324A');
    grad.addColorStop(0.64, '#7C4B42');
    grad.addColorStop(0.74, '#2A2838');
    grad.addColorStop(1.0, '#0B0F17');
  } else if (weather === 'Overcast') {
    grad.addColorStop(0.0, '#18222F');
    grad.addColorStop(0.45, '#2A394A');
    grad.addColorStop(0.66, '#3B4C5E');
    grad.addColorStop(1.0, '#141B24');
  } else if (weather === 'Rain') {
    grad.addColorStop(0.0, '#0B111A');
    grad.addColorStop(0.42, '#15202D');
    grad.addColorStop(0.66, '#233242');
    grad.addColorStop(1.0, '#0C1219');
  } else {
    // Clear Night with subtle illuminated stadium atmosphere glow near horizon
    grad.addColorStop(0.0, '#04070E');
    grad.addColorStop(0.36, '#0A1324');
    grad.addColorStop(0.56, '#13243E');
    grad.addColorStop(0.68, '#1E334D');
    grad.addColorStop(1.0, '#070B12');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPitchTexture(maxAnisotropy: number, weather: WeatherType): THREE.CanvasTexture {
  const w = 2048;
  const h = 1326;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isNight = weather === 'Clear Night';
  const isDusk = weather === 'Dusk';
  // Authentic broadcast turf tones (rich emerald contrast, never washed-out or neon)
  const baseLight = isNight ? '#267335' : isDusk ? '#2C7A39' : '#267035';
  const baseDark = isNight ? '#1C5B28' : isDusk ? '#21612C' : '#1D5929';

  // Mowing stripes (18 longitudinal bands)
  const stripes = 18;
  const stripeW = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? baseLight : baseDark;
    ctx.fillRect(i * stripeW, 0, stripeW + 1, h);
  }

  // Subtle cross-cut mow sheen
  ctx.fillStyle = 'rgba(255,255,255,0.022)';
  for (let i = 0; i < 14; i += 2) {
    ctx.fillRect(0, (i * h) / 14, w, h / 14);
  }

  // Fine directional grass blade micro-grain
  for (let i = 0; i < 11000; i++) {
    const gx = (i * 1973) % w;
    const gy = (i * 4211) % h;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(8,26,12,0.11)' : i % 3 === 1 ? 'rgba(135,205,130,0.055)' : 'rgba(22,60,28,0.08)';
    ctx.fillRect(gx, gy, 3, 2);
  }

  // Natural wear around penalty spots, 6-yard boxes, center circle & touchlines
  const wear = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
    grad.addColorStop(0, `rgba(92, 82, 50, ${alpha})`);
    grad.addColorStop(1, 'rgba(92, 82, 50, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  wear(w * 0.032, h * 0.5, 48, 72, 0.2);
  wear(w * 0.968, h * 0.5, 48, 72, 0.2);
  wear(w * 0.11, h * 0.5, 22, 22, 0.16);
  wear(w * 0.89, h * 0.5, 22, 22, 0.16);
  wear(w * 0.5, h * 0.5, 36, 36, 0.12);

  // Crisp FIFA-proportioned chalk lines (105m x 68m)
  const sx = w / PITCH_LENGTH;
  const sy = h / PITCH_WIDTH;
  const pad = 18;
  const px = (m: number) => pad + (m / PITCH_LENGTH) * (w - pad * 2);
  const py = (m: number) => pad + (m / PITCH_WIDTH) * (h - pad * 2);
  const pw = (m: number) => (m / PITCH_LENGTH) * (w - pad * 2);
  const ph = (m: number) => (m / PITCH_WIDTH) * (h - pad * 2);

  ctx.strokeStyle = 'rgba(246, 250, 252, 0.94)';
  ctx.lineWidth = Math.max(3.2, 0.17 * sx);
  ctx.lineJoin = 'miter';

  ctx.strokeRect(px(0), py(0), pw(PITCH_LENGTH), ph(PITCH_WIDTH));

  ctx.beginPath();
  ctx.moveTo(px(HALF_L), py(0));
  ctx.lineTo(px(HALF_L), py(PITCH_WIDTH));
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(px(HALF_L), py(HALF_W), 9.15 * sx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(246, 250, 252, 0.96)';
  ctx.beginPath();
  ctx.arc(px(HALF_L), py(HALF_W), 5, 0, Math.PI * 2);
  ctx.fill();

  const drawBox = (left: boolean) => {
    const x0 = left ? 0 : PITCH_LENGTH - 16.5;
    ctx.strokeRect(px(x0), py((PITCH_WIDTH - 40.32) / 2), pw(16.5), ph(40.32));
    const gx0 = left ? 0 : PITCH_LENGTH - 5.5;
    ctx.strokeRect(px(gx0), py((PITCH_WIDTH - 18.32) / 2), pw(5.5), ph(18.32));
    const spotX = left ? 11 : PITCH_LENGTH - 11;
    ctx.beginPath();
    ctx.arc(px(spotX), py(HALF_W), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    if (left) ctx.arc(px(11), py(HALF_W), 9.15 * sx, -0.65, 0.65);
    else ctx.arc(px(PITCH_LENGTH - 11), py(HALF_W), 9.15 * sx, Math.PI - 0.65, Math.PI + 0.65);
    ctx.stroke();
  };
  drawBox(true);
  drawBox(false);

  const cr = 1.4 * sy;
  const corners: [number, number, number, number][] = [
    [px(0), py(0), 0, Math.PI / 2],
    [px(PITCH_LENGTH), py(0), Math.PI / 2, Math.PI],
    [px(PITCH_LENGTH), py(PITCH_WIDTH), Math.PI, Math.PI * 1.5],
    [px(0), py(PITCH_WIDTH), Math.PI * 1.5, Math.PI * 2],
  ];
  corners.forEach(([cx, cy, a0, a1]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, cr, a0, a1);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createPitchRoughnessTexture(weather: WeatherType): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const isRain = weather === 'Rain';
  const rA = isRain ? 148 : 206;
  const rB = isRain ? 184 : 230;
  const stripes = 18;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    const v = i % 2 === 0 ? rA : rB;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(i * sw, 0, sw + 1, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createGrassBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 104 + ((i * 2654435761) >>> 26);
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 16);
  return tex;
}

function createNetTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(244,248,252,0.82)';
  ctx.lineWidth = 2.6;
  // Crisp diamond/hex pro match net pattern
  const step = 16;
  for (let i = -size; i <= size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 3);
  return tex;
}

function createAdBoardTexture(homeClub: Club): THREE.CanvasTexture {
  const w = 1024;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const brands = [
    { bg: '#090D16', fg: '#F8FAFC', accent: '#10B981', text: 'FOOTBALL DYNASTY 26' },
    { bg: homeClub.primaryColor, fg: '#FFFFFF', accent: homeClub.accentColor, text: homeClub.name.toUpperCase() },
    { bg: '#0C111C', fg: '#E5C158', accent: '#D4AF37', text: 'APEX TELECOM' },
    { bg: '#111A2B', fg: '#F8FAFC', accent: '#38BDF8', text: 'NORDIC AIRWAYS' },
  ];
  const seg = w / brands.length;
  brands.forEach((b, i) => {
    ctx.fillStyle = b.bg;
    ctx.fillRect(i * seg, 0, seg, h);
    ctx.fillStyle = b.accent;
    ctx.fillRect(i * seg, 0, 10, h);
    ctx.fillRect(i * seg, h - 5, seg, 5);
    ctx.fillStyle = b.fg;
    ctx.font = '800 22px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, i * seg + seg / 2 + 4, h / 2);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

function createJumbotronTexture(homeClub: Club, awayClub: Club): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#070A10';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = homeClub.primaryColor;
  ctx.fillRect(0, 0, 16, h);
  ctx.fillStyle = awayClub.primaryColor;
  ctx.fillRect(w - 16, 0, 16, h);
  ctx.fillStyle = '#10B981';
  ctx.fillRect(16, 0, w - 32, 6);
  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 18px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MATCHDAY LIVE · ' + homeClub.stadiumName.toUpperCase(), w / 2, 34);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 54px "Barlow Condensed", sans-serif';
  ctx.fillText(`${homeClub.shortName}   VS   ${awayClub.shortName}`, w / 2, 102);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 16px "Barlow Condensed", sans-serif';
  ctx.fillText('FOOTBALL DYNASTY 26', w / 2, 138);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBallTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, size, size);

  // Subtle panel seam grid
  ctx.strokeStyle = 'rgba(15,23,42,0.22)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 128, 0);
    ctx.lineTo(i * 128, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * 128);
    ctx.lineTo(size, i * 128);
    ctx.stroke();
  }

  // Modern geometric match ball panels with emerald/gold trim
  const patches = [
    [128, 128], [384, 128], [256, 256], [128, 384], [384, 384], [0, 256], [512, 256], [256, 0], [256, 512],
  ];
  patches.forEach(([x, y], idx) => {
    ctx.fillStyle = '#0B1120';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6 - Math.PI / 2;
      const px = x + Math.cos(a) * 52;
      const py = y + Math.sin(a) * 52;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = idx % 2 === 0 ? '#10B981' : '#D4AF37';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6 - Math.PI / 2;
      const px = x + Math.cos(a) * 40;
      const py = y + Math.sin(a) * 40;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildStadium(
  homeClub: Club,
  awayClub: Club,
  weather: WeatherType,
  maxAnisotropy: number,
  crowdQuality: 'Low' | 'Medium' | 'High',
  stadiumDetail: 'Standard' | 'High' = 'High'
): StadiumBuildResult {
  const group = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const skyColor =
    weather === 'Clear Night' ? 0x0b1526 : weather === 'Dusk' ? 0x20273d : weather === 'Rain' ? 0x131d28 : 0x263547;
  const fogDensity = weather === 'Rain' ? 0.0046 : weather === 'Overcast' ? 0.0036 : 0.0022;

  // Gradient atmospheric sky dome
  const skyTex = track(createSkyDomeTexture(weather));
  const skyDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(280, 20, 14)),
    track(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }))
  );
  group.add(skyDome);

  // Outer dark stadium grounds plane extending into fog
  const outer = new THREE.Mesh(
    track(new THREE.PlaneGeometry(540, 540)),
    track(new THREE.MeshStandardMaterial({ color: 0x0b1018, roughness: 0.95, metalness: 0.05 }))
  );
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.1;
  group.add(outer);

  // Dark synthetic perimeter apron & inner concrete track lip
  const apron = new THREE.Mesh(
    track(new THREE.PlaneGeometry(PITCH_LENGTH + 26, PITCH_WIDTH + 24)),
    track(new THREE.MeshStandardMaterial({ color: 0x123221, roughness: 0.88, metalness: 0.04 }))
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.025;
  apron.receiveShadow = true;
  group.add(apron);

  // Main pitch surface with high-res striped grass, roughness sheen, and micro-bump
  const pitchTex = track(createPitchTexture(maxAnisotropy, weather));
  const roughTex = track(createPitchRoughnessTexture(weather));
  const bumpTex = track(createGrassBumpTexture());
  const pitch = new THREE.Mesh(
    track(new THREE.PlaneGeometry(PITCH_LENGTH + 2.4, PITCH_WIDTH + 2.4)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: pitchTex,
        roughnessMap: roughTex,
        bumpMap: bumpTex,
        bumpScale: 0.055,
        roughness: 1.0,
        metalness: weather === 'Rain' ? 0.05 : 0.02,
      })
    )
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0;
  pitch.receiveShadow = true;
  group.add(pitch);

  // Technical area chalk outline markers in front of dugouts
  const techLineMat = track(new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55 }));
  [-14, 14].forEach((dx) => {
    const line = new THREE.Mesh(track(new THREE.PlaneGeometry(9.6, 0.12)), techLineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(dx, 0.012, -(HALF_W + 1.4));
    group.add(line);
  });

  // Pro Composite 3D Goals with ripple-capable net groups
  const postMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.58 }));
  const stanchionMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.65 }));
  const netTex = track(createNetTexture());
  const netMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: netTex,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      roughness: 0.85,
    })
  );
  const postGeo = track(new THREE.CylinderGeometry(0.085, 0.085, GOAL_HEIGHT, 10));
  const barGeo = track(new THREE.CylinderGeometry(0.085, 0.085, GOAL_WIDTH + 0.17, 10));
  const backGeo = track(new THREE.PlaneGeometry(GOAL_WIDTH, GOAL_HEIGHT));
  const sideGeo = track(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HEIGHT));
  const topGeo = track(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_WIDTH));
  const stanchionGeo = track(new THREE.CylinderGeometry(0.042, 0.042, GOAL_HEIGHT * 1.4, 8));
  const rearBarGeo = track(new THREE.CylinderGeometry(0.045, 0.045, GOAL_WIDTH, 8));
  const goalNetGroupsList: THREE.Group[] = [];

  const addGoal = (sign: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(sign * HALF_L, 0, 0);

    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(0, GOAL_HEIGHT / 2, -GOAL_HALF_W);
    leftPost.castShadow = true;
    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(0, GOAL_HEIGHT / 2, GOAL_HALF_W);
    rightPost.castShadow = true;
    const bar = new THREE.Mesh(barGeo, postMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, GOAL_HEIGHT, 0);
    bar.castShadow = true;

    const netGroup = new THREE.Group();
    const backNet = new THREE.Mesh(backGeo, netMat);
    backNet.position.set(sign * GOAL_DEPTH, GOAL_HEIGHT / 2, 0);
    backNet.rotation.y = Math.PI / 2;

    const sideA = new THREE.Mesh(sideGeo, netMat);
    sideA.position.set(sign * (GOAL_DEPTH / 2), GOAL_HEIGHT / 2, -GOAL_HALF_W);
    const sideB = new THREE.Mesh(sideGeo, netMat);
    sideB.position.set(sign * (GOAL_DEPTH / 2), GOAL_HEIGHT / 2, GOAL_HALF_W);

    const topNet = new THREE.Mesh(topGeo, netMat);
    topNet.position.set(sign * (GOAL_DEPTH / 2), GOAL_HEIGHT, 0);
    topNet.rotation.x = Math.PI / 2;

    netGroup.add(backNet, sideA, sideB, topNet);
    goalNetGroupsList.push(netGroup);

    // Weighted rear ground bar + angled support stanchions
    const rearGround = new THREE.Mesh(rearBarGeo, stanchionMat);
    rearGround.rotation.x = Math.PI / 2;
    rearGround.position.set(sign * GOAL_DEPTH, 0.045, 0);
    g.add(rearGround);

    [-GOAL_HALF_W, GOAL_HALF_W].forEach((z) => {
      const st = new THREE.Mesh(stanchionGeo, stanchionMat);
      st.position.set(sign * (GOAL_DEPTH * 0.58), GOAL_HEIGHT * 0.5, z);
      st.rotation.z = sign * 0.58;
      g.add(st);
    });

    g.add(leftPost, rightPost, bar, netGroup);
    group.add(g);
  };
  addGoal(-1);
  addGoal(1);

  // Corner flags
  const cornerFlags: THREE.Mesh[] = [];
  const poleGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 6));
  const flagGeo = track(new THREE.PlaneGeometry(0.6, 0.38));
  const flagMat = track(new THREE.MeshStandardMaterial({ color: homeClub.accentColor, roughness: 0.62, side: THREE.DoubleSide }));
  [
    [-HALF_L, -HALF_W], [HALF_L, -HALF_W], [-HALF_L, HALF_W], [HALF_L, HALF_W],
  ].forEach(([cx, cz]) => {
    const pole = new THREE.Mesh(poleGeo, postMat);
    pole.position.set(cx, 0.77, cz);
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(cx + 0.3, 1.36, cz);
    group.add(pole, flag);
    cornerFlags.push(flag);
  });

  // Perimeter LED Advertising Boards
  const adTexture = track(createAdBoardTexture(homeClub));
  const adMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: adTexture,
      emissive: 0x3f4e63,
      emissiveMap: adTexture,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    })
  );
  const longAdGeo = track(new THREE.BoxGeometry(PITCH_LENGTH + 8, 1.1, 0.3));
  const shortAdGeo = track(new THREE.BoxGeometry(0.3, 1.1, PITCH_WIDTH + 8));
  const adNorth = new THREE.Mesh(longAdGeo, adMat);
  adNorth.position.set(0, 0.55, -(HALF_W + 4.4));
  const adSouth = new THREE.Mesh(longAdGeo, adMat);
  adSouth.position.set(0, 0.55, HALF_W + 4.4);
  const adWest = new THREE.Mesh(shortAdGeo, adMat);
  adWest.position.set(-(HALF_L + 5.2), 0.55, 0);
  const adEast = new THREE.Mesh(shortAdGeo, adMat);
  adEast.position.set(HALF_L + 5.2, 0.55, 0);
  group.add(adNorth, adSouth, adWest, adEast);

  // Architectural Materials
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x202836, roughness: 0.86, metalness: 0.1 }));
  const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x131923, roughness: 0.38, metalness: 0.76 }));
  const steelTrussMat = track(new THREE.MeshStandardMaterial({ color: 0x455368, roughness: 0.34, metalness: 0.8 }));
  const canopyMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4d66, transparent: true, opacity: 0.48, roughness: 0.14, metalness: 0.25 }));
  // Textured stadium seating tier backdrop (eliminates flat gaps between 3D spectators)
  const seatCanvas = document.createElement('canvas');
  seatCanvas.width = 256;
  seatCanvas.height = 64;
  const sctx = seatCanvas.getContext('2d')!;
  sctx.fillStyle = '#11161F';
  sctx.fillRect(0, 0, 256, 64);
  const homeBase = new THREE.Color(homeClub.primaryColor).multiplyScalar(0.32).getStyle();
  for (let i = 0; i < 420; i++) {
    const sx = (i * 53) % 256;
    const sy = (i * 29) % 64;
    sctx.fillStyle =
      i % 5 === 0 ? homeBase : i % 3 === 0 ? '#1E2736' : i % 7 === 0 ? '#2D3748' : '#161D29';
    sctx.fillRect(sx, sy, 6, 8);
  }
  const seatTex = track(new THREE.CanvasTexture(seatCanvas));
  seatTex.colorSpace = THREE.SRGBColorSpace;
  seatTex.wrapS = THREE.RepeatWrapping;
  seatTex.wrapT = THREE.RepeatWrapping;
  seatTex.repeat.set(18, 1);

  const seatTierMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: seatTex, roughness: 0.9, metalness: 0.04 }));
  const clubTrimMat = track(new THREE.MeshStandardMaterial({ color: homeClub.primaryColor, roughness: 0.52, metalness: 0.18 }));
  const ledRibbonMat = track(
    new THREE.MeshStandardMaterial({
      color: homeClub.accentColor,
      emissive: homeClub.accentColor,
      emissiveIntensity: 0.58,
      roughness: 0.36,
    })
  );
  const roofMat = track(new THREE.MeshStandardMaterial({ color: 0x202938, roughness: 0.48, metalness: 0.6 }));

  // Sleek Player Tunnel with Dark Architectural Overhang & Thin Club Fascia
  const tunnelArch = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 3.2, 4.6)), darkMetalMat);
  tunnelArch.position.set(0, 1.6, -(HALF_W + 7.2));
  const tunnelVoid = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.0, 2.5, 1.4)),
    track(new THREE.MeshStandardMaterial({ color: 0x040609, roughness: 0.96 }))
  );
  tunnelVoid.position.set(0, 1.25, -(HALF_W + 5.2));
  const tunnelCanopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.6, 0.18, 2.4)),
    darkMetalMat
  );
  tunnelCanopy.position.set(0, 2.68, -(HALF_W + 3.9));
  const tunnelTrim = new THREE.Mesh(track(new THREE.BoxGeometry(5.9, 0.22, 0.35)), clubTrimMat);
  tunnelTrim.position.set(0, 3.12, -(HALF_W + 4.95));
  group.add(tunnelArch, tunnelVoid, tunnelCanopy, tunnelTrim);

  // Framed Glass-Sided Technical Area Dugouts
  const postGeoDug = track(new THREE.BoxGeometry(0.1, 1.95, 0.1));
  const sideGlassGeo = track(new THREE.BoxGeometry(0.08, 1.85, 1.85));
  [-14, 14].forEach((dx, idx) => {
    const dugout = new THREE.Group();
    dugout.position.set(dx, 0, -(HALF_W + 2.8));
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 0.42, 1.75)), concreteMat);
    base.position.y = 0.21;
    const seat = new THREE.Mesh(
      track(new THREE.BoxGeometry(9.0, 0.56, 0.68)),
      track(new THREE.MeshStandardMaterial({ color: idx === 0 ? homeClub.primaryColor : awayClub.primaryColor, roughness: 0.56 }))
    );
    seat.position.set(0, 0.72, -0.22);
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(9.8, 0.1, 1.95)), canopyMat);
    roof.position.set(0, 2.15, -0.02);
    const back = new THREE.Mesh(track(new THREE.BoxGeometry(9.8, 1.95, 0.1)), canopyMat);
    back.position.set(0, 1.15, -0.94);
    const sideL = new THREE.Mesh(sideGlassGeo, canopyMat);
    sideL.position.set(-4.85, 1.15, 0);
    const sideR = new THREE.Mesh(sideGlassGeo, canopyMat);
    sideR.position.set(4.85, 1.15, 0);
    const frameBar = new THREE.Mesh(track(new THREE.BoxGeometry(9.8, 0.09, 0.1)), darkMetalMat);
    frameBar.position.set(0, 2.16, 0.9);
    const rearBar = new THREE.Mesh(track(new THREE.BoxGeometry(9.8, 0.09, 0.1)), darkMetalMat);
    rearBar.position.set(0, 2.16, -0.94);
    [-4.85, -1.6, 1.6, 4.85].forEach((px) => {
      const pFront = new THREE.Mesh(postGeoDug, darkMetalMat);
      pFront.position.set(px, 1.18, 0.88);
      const pBack = new THREE.Mesh(postGeoDug, darkMetalMat);
      pBack.position.set(px, 1.18, -0.92);
      dugout.add(pFront, pBack);
    });
    dugout.add(base, seat, roof, back, sideL, sideR, frameBar, rearBar);
    group.add(dugout);
  });

  // Two-Tier Enclosed Stadium Bowl + Corner Infills + Instanced Roof Trusses
  const crowdPositionsList: number[] = [];
  const crowdColorsList: number[] = [];
  const homeCol = new THREE.Color(homeClub.primaryColor).lerp(new THREE.Color('#1A1F28'), 0.22);
  const homeSec = new THREE.Color(homeClub.secondaryColor).lerp(new THREE.Color('#2B3340'), 0.45);
  const awayCol = new THREE.Color(awayClub.primaryColor).lerp(new THREE.Color('#1A1F28'), 0.22);
  const neutralCols = [
    new THREE.Color('#1B2230'),
    new THREE.Color('#242D3D'),
    new THREE.Color('#141A24'),
    new THREE.Color('#2F3B4E'),
    new THREE.Color('#3B4657'),
    new THREE.Color('#263038'),
    new THREE.Color('#1F2937'),
    new THREE.Color('#586578'),
  ];
  const densityStep = crowdQuality === 'High' ? 0.92 : crowdQuality === 'Medium' ? 1.42 : 2.3;
  const trussTransforms: { x: number; y: number; z: number; rotY: number; len: number }[] = [];

  const pushSpectator = (wx: number, wy: number, wz: number, hash: number, isAwayZone: boolean) => {
    const jitterX = (((hash * 173.3) % 1) - 0.5) * 0.26;
    const jitterZ = (((hash * 91.7) % 1) - 0.5) * 0.18;
    crowdPositionsList.push(wx + jitterX, wy, wz + jitterZ);
    let col: THREE.Color;
    if (isAwayZone && hash < 0.56) col = awayCol;
    else if (hash < 0.34) col = homeCol;
    else if (hash < 0.43) col = homeSec;
    else col = neutralCols[Math.floor(hash * 37) % neutralCols.length];
    const shade = 0.72 + ((hash * 53.1) % 1) * 0.38;
    crowdColorsList.push(
      Math.min(1, col.r * shade),
      Math.min(1, col.g * shade),
      Math.min(1, col.b * shade)
    );
  };

  const buildStand = (
    length: number,
    distFromCenter: number,
    rotY: number,
    isSouthBroadcastSide: boolean,
    awaySection: boolean
  ) => {
    const stand = new THREE.Group();
    stand.rotation.y = rotY;
    const lowerRows = isSouthBroadcastSide ? 7 : 10;
    const upperRows = isSouthBroadcastSide ? 0 : stadiumDetail === 'High' ? 7 : 5;
    const rowDepth = 1.42;
    const rowHeight = 0.86;

    // Lower tier
    for (let r = 0; r < lowerRows; r++) {
      const y = 1.2 + r * rowHeight;
      const z = -(distFromCenter + r * rowDepth);
      const step = new THREE.Mesh(track(new THREE.BoxGeometry(length, rowHeight, rowDepth)), seatTierMat);
      step.position.set(0, y, z);
      stand.add(step);

      const stagger = (r % 2) * (densityStep * 0.5);
      for (let sx = -length / 2 + 2.5 + stagger; sx < length / 2 - 2.5; sx += densityStep) {
        const hash = Math.abs(Math.sin(sx * 12.9898 + r * 78.233 + rotY * 45.164) * 43758.5453) % 1;
        if (hash > 0.89) continue;
        const wx = sx * Math.cos(rotY) + z * Math.sin(rotY);
        const wz = -sx * Math.sin(rotY) + z * Math.cos(rotY);
        pushSpectator(wx, y + 0.46, wz, hash, awaySection && sx > length * 0.08);
      }
    }

    // Front lower fascia ribbon
    const fascia = new THREE.Mesh(track(new THREE.BoxGeometry(length, 1.15, 0.55)), clubTrimMat);
    fascia.position.set(0, 1.25, -distFromCenter + 0.5);
    stand.add(fascia);

    // Mid-tier VIP/LED ribbon fascia + overhanging upper tier
    let topY = 1.2 + lowerRows * rowHeight;
    let totalDepth = lowerRows * rowDepth;
    if (upperRows > 0) {
      const midZ = -(distFromCenter + lowerRows * rowDepth - 1.2);
      const midWall = new THREE.Mesh(track(new THREE.BoxGeometry(length, 1.9, 1.6)), darkMetalMat);
      midWall.position.set(0, topY + 0.9, midZ);
      stand.add(midWall);

      const midLed = new THREE.Mesh(track(new THREE.BoxGeometry(length, 0.48, 0.35)), ledRibbonMat);
      midLed.position.set(0, topY + 0.95, midZ + 0.9);
      stand.add(midLed);

      const upperBaseY = topY + 2.0;
      const upperStartZ = distFromCenter + lowerRows * rowDepth - 0.6;
      for (let r = 0; r < upperRows; r++) {
        const y = upperBaseY + r * (rowHeight * 1.04);
        const z = -(upperStartZ + r * (rowDepth * 0.96));
        const step = new THREE.Mesh(track(new THREE.BoxGeometry(length, rowHeight * 1.04, rowDepth * 0.96)), seatTierMat);
        step.position.set(0, y, z);
        stand.add(step);

        const stagger = (r % 2) * (densityStep * 0.5);
        for (let sx = -length / 2 + 2.5 + stagger; sx < length / 2 - 2.5; sx += densityStep) {
          const hash = Math.abs(Math.sin(sx * 19.31 + (r + 20) * 61.7 + rotY * 33.1) * 43758.5453) % 1;
          if (hash > 0.85) continue;
          const wx = sx * Math.cos(rotY) + z * Math.sin(rotY);
          const wz = -sx * Math.sin(rotY) + z * Math.cos(rotY);
          pushSpectator(wx, y + 0.5, wz, hash, awaySection && sx > length * 0.14);
        }
      }
      topY = upperBaseY + upperRows * (rowHeight * 1.04);
      totalDepth = lowerRows * rowDepth + upperRows * (rowDepth * 0.96);
    }

    // Outer architectural backing wall
    const wallH = topY + 3.8;
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(length + 2, wallH, 1.5)), concreteMat);
    backWall.position.set(0, wallH / 2, -(distFromCenter + totalDepth));
    stand.add(backWall);

    // Cantilevered roof + steel truss ribs (omitted on south camera-side so broadcast/tactical cameras stay completely clear)
    if (!isSouthBroadcastSide) {
      const roofD = totalDepth + 7.5;
      const roofY = wallH + 1.4;
      const roofZ = -(distFromCenter + totalDepth * 0.45);
      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(length + 4, 0.65, roofD)), roofMat);
      roof.position.set(0, roofY, roofZ);
      roof.rotation.x = 0.06;
      stand.add(roof);

      // Front steel edge girder
      const girder = new THREE.Mesh(track(new THREE.BoxGeometry(length + 4, 1.05, 0.85)), steelTrussMat);
      girder.position.set(0, roofY - 0.85, -(distFromCenter - 2.2));
      stand.add(girder);

      // Continuous under-roof LED flood strip
      const strip = new THREE.Mesh(
        track(new THREE.BoxGeometry(length + 1, 0.36, 0.42)),
        track(new THREE.MeshBasicMaterial({ color: weather === 'Dusk' ? 0xfff0d0 : 0xf2f7ff }))
      );
      strip.position.set(0, roofY - 1.4, -(distFromCenter - 1.9));
      stand.add(strip);

      // Collect cantilever truss rib transforms
      const trussCount = stadiumDetail === 'High' ? Math.max(6, Math.round(length / 10)) : Math.max(4, Math.round(length / 15));
      for (let ti = 0; ti <= trussCount; ti++) {
        const lx = -length / 2 + 1 + (ti / trussCount) * (length - 2);
        const lz = roofZ;
        const wx = lx * Math.cos(rotY) + lz * Math.sin(rotY);
        const wz = -lx * Math.sin(rotY) + lz * Math.cos(rotY);
        trussTransforms.push({ x: wx, y: roofY + 0.55, z: wz, rotY, len: roofD });
      }
    }

    group.add(stand);
  };

  buildStand(PITCH_LENGTH + 18, HALF_W + 9.5, 0, false, false); // North (main broadcast backdrop)
  buildStand(PITCH_LENGTH + 18, HALF_W + 9.5, Math.PI, true, false); // South (camera side)
  buildStand(PITCH_WIDTH + 16, HALF_L + 10.5, Math.PI / 2, false, false); // West (home end)
  buildStand(PITCH_WIDTH + 16, HALF_L + 10.5, -Math.PI / 2, false, true); // East (away end)

  // 4 Angled Corner Infill Stands (close open bowl corners!)
  const cornerDefs: { x: number; z: number; rotY: number; tall: boolean }[] = [
    { x: -(HALF_L + 19), z: -(HALF_W + 18), rotY: Math.PI * 0.25, tall: true },
    { x: HALF_L + 19, z: -(HALF_W + 18), rotY: -Math.PI * 0.25, tall: true },
    { x: -(HALF_L + 19), z: HALF_W + 18, rotY: Math.PI * 0.75, tall: false },
    { x: HALF_L + 19, z: HALF_W + 18, rotY: -Math.PI * 0.75, tall: false },
  ];
  cornerDefs.forEach((cd) => {
    const cg = new THREE.Group();
    cg.position.set(cd.x, 0, cd.z);
    cg.rotation.y = cd.rotY;
    const h = cd.tall ? 21 : 9.5;
    const block = new THREE.Mesh(track(new THREE.BoxGeometry(24, h, 14)), concreteMat);
    block.position.y = h / 2;
    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(24, 0.55, 0.4)), ledRibbonMat);
    trim.position.set(0, cd.tall ? 10.8 : 4.2, 7.1);
    const tier = new THREE.Mesh(track(new THREE.BoxGeometry(23, h * 0.65, 9)), seatTierMat);
    tier.position.set(0, h * 0.35, 3.2);
    tier.rotation.x = 0.38;
    cg.add(block, tier, trim);
    group.add(cg);
  });

  // Instanced Steel Roof Cantilever Trusses
  if (trussTransforms.length > 0) {
    const trussGeo = track(new THREE.BoxGeometry(0.65, 1.35, 1));
    const trussMesh = new THREE.InstancedMesh(trussGeo, steelTrussMat, trussTransforms.length);
    const td = new THREE.Object3D();
    trussTransforms.forEach((tr, i) => {
      td.position.set(tr.x, tr.y, tr.z);
      td.rotation.set(0, tr.rotY, 0);
      td.scale.set(1, 1, tr.len);
      td.updateMatrix();
      trussMesh.setMatrixAt(i, td.matrix);
    });
    trussMesh.instanceMatrix.needsUpdate = true;
    trussMesh.computeBoundingSphere();
    group.add(trussMesh);
  }

  // 2 Giant End-Stand LED Jumbotron Scoreboards
  const jumboTex = track(createJumbotronTexture(homeClub, awayClub));
  const jumboScreenMat = track(
    new THREE.MeshBasicMaterial({ map: jumboTex })
  );
  [-1, 1].forEach((sign) => {
    const jg = new THREE.Group();
    jg.position.set(sign * (HALF_L + 16), 23.5, 0);
    jg.rotation.y = sign === -1 ? Math.PI / 2 : -Math.PI / 2;
    const casing = new THREE.Mesh(track(new THREE.BoxGeometry(19, 6.2, 0.9)), darkMetalMat);
    const screen = new THREE.Mesh(track(new THREE.PlaneGeometry(17.8, 5.2)), jumboScreenMat);
    screen.position.z = 0.5;
    jg.add(casing, screen);
    group.add(jg);
  });

  // Sculpted Seated Supporter Silhouette InstancedMesh (broad shoulders, compact seated height)
  const specPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.32, 0.02),
    new THREE.Vector2(0.37, 0.32),
    new THREE.Vector2(0.30, 0.48),
    new THREE.Vector2(0.11, 0.54),
    new THREE.Vector2(0.145, 0.67),
    new THREE.Vector2(0.09, 0.78),
    new THREE.Vector2(0.01, 0.80),
  ];
  const specGeo = track(new THREE.LatheGeometry(specPts, 6));
  specGeo.computeVertexNormals();
  const specMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.02 }));
  const crowdCount = Math.floor(crowdPositionsList.length / 3);
  const crowdMesh = new THREE.InstancedMesh(specGeo, specMat, Math.max(1, crowdCount));
  const crowdDummy = new THREE.Object3D();
  const crowdPositions = new Float32Array(crowdPositionsList);
  const crowdBaseY = new Float32Array(crowdCount);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < crowdCount; i++) {
    const x = crowdPositions[i * 3];
    const y = crowdPositions[i * 3 + 1];
    const z = crowdPositions[i * 3 + 2];
    crowdBaseY[i] = y;
    const sc = 0.88 + ((i * 37) % 10) * 0.028;
    crowdDummy.position.set(x, y, z);
    crowdDummy.scale.set(sc * 1.24, sc * 0.92, sc * 0.86);
    crowdDummy.rotation.set(0, ((i * 19) % 7) * 0.12 - 0.36, 0);
    crowdDummy.updateMatrix();
    crowdMesh.setMatrixAt(i, crowdDummy.matrix);
    tmpCol.setRGB(crowdColorsList[i * 3], crowdColorsList[i * 3 + 1], crowdColorsList[i * 3 + 2]);
    crowdMesh.setColorAt(i, tmpCol);
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  crowdMesh.frustumCulled = false;
  group.add(crowdMesh);

  // 4 Towering Corner Floodlight Pylons + Subtle Volumetric Light Cones
  const pylonMat = track(new THREE.MeshStandardMaterial({ color: 0x364357, roughness: 0.36, metalness: 0.8 }));
  const lampMat = track(new THREE.MeshBasicMaterial({ color: weather === 'Dusk' ? 0xffe8bd : 0xf4f9ff }));
  const beamMat = track(
    new THREE.MeshBasicMaterial({
      color: weather === 'Dusk' ? 0xffe4b5 : 0xdbeafe,
      transparent: true,
      opacity: weather === 'Clear Night' || weather === 'Rain' ? 0.045 : 0.025,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const beamGeo = track(new THREE.ConeGeometry(22, 68, 12, 1, true));
  const pylonCoords: [number, number][] = [
    [-(HALF_L + 22), -(HALF_W + 22)],
    [HALF_L + 22, -(HALF_W + 22)],
    [-(HALF_L + 22), HALF_W + 22],
    [HALF_L + 22, HALF_W + 22],
  ];
  pylonCoords.forEach(([px, pz]) => {
    const pylon = new THREE.Group();
    pylon.position.set(px, 0, pz);
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 1.4, 42, 8)), pylonMat);
    mast.position.y = 21;
    pylon.add(mast);

    const head = new THREE.Group();
    head.position.set(0, 42.5, 0);
    head.lookAt(0, 0, 0);
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(11.2, 5.8, 0.9)), darkMetalMat);
    const glow = new THREE.Mesh(track(new THREE.PlaneGeometry(10.2, 4.9)), lampMat);
    glow.position.z = 0.5;
    head.add(frame, glow);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.z = 34;
    head.add(beam);

    pylon.add(head);
    group.add(pylon);
  });

  // Optional Rain particle system (InstancedMesh)
  let rainMesh: THREE.InstancedMesh | null = null;
  let rainPositions: Float32Array | null = null;
  if (weather === 'Rain') {
    const rCount = 340;
    const rGeo = track(new THREE.BoxGeometry(0.012, 1.5, 0.012));
    const rMat = track(new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.15, depthWrite: false }));
    rainMesh = new THREE.InstancedMesh(rGeo, rMat, rCount);
    rainPositions = new Float32Array(rCount * 3);
    for (let i = 0; i < rCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 120;
      rainPositions[i * 3 + 1] = Math.random() * 28;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 80;
    }
    rainMesh.frustumCulled = false;
    group.add(rainMesh);
  }

  return {
    group,
    crowdMesh,
    crowdBaseY,
    crowdCount,
    crowdDummy,
    crowdPositions,
    adTexture,
    cornerFlags,
    goalNetGroups: [goalNetGroupsList[0], goalNetGroupsList[1]],
    rainMesh,
    rainPositions,
    skyColor,
    fogDensity,
    disposables,
  };
}
