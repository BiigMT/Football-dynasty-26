import * as THREE from 'three';
import type { PlayerAnimState, SimPlayer } from '../matchSim';
import type { Club, CrestPattern } from '../../types/game';

interface RigPoseState {
  lHipX: number;
  rHipX: number;
  lHipZ: number;
  rHipZ: number;
  lKneeX: number;
  rKneeX: number;
  lAnkleX: number;
  rAnkleX: number;
  lArmX: number;
  rArmX: number;
  lArmZ: number;
  rArmZ: number;
  lElbowX: number;
  rElbowX: number;
  torsoX: number;
  torsoY: number;
  torsoZ: number;
  headY: number;
  bodyY: number;
  bodyX: number;
  bodyZ: number;
}

export interface PlayerVisualRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightAnkle: THREE.Group;
  shadowDisc: THREE.Mesh;
  activeRing: THREE.Mesh;
  cursorCone: THREE.Mesh | null;
  celebrationStyle: 0 | 1 | 2;
  pose: RigPoseState;
  disposables: { dispose(): void }[];
}

export interface SharedPlayerGeometries {
  torso: THREE.LatheGeometry;
  collar: THREE.TorusGeometry;
  neck: THREE.CylinderGeometry;
  head: THREE.SphereGeometry;
  ear: THREE.SphereGeometry;
  hairShort: THREE.SphereGeometry;
  hairFade: THREE.CylinderGeometry;
  hairAfro: THREE.DodecahedronGeometry;
  hairSwept: THREE.SphereGeometry;
  hairBun: THREE.SphereGeometry;
  pelvis: THREE.CylinderGeometry;
  shortLeg: THREE.CylinderGeometry;
  shoulderCap: THREE.SphereGeometry;
  upperArm: THREE.CylinderGeometry;
  sleeveCuff: THREE.TorusGeometry;
  forearm: THREE.CylinderGeometry;
  hand: THREE.SphereGeometry;
  glove: THREE.BoxGeometry;
  thigh: THREE.CylinderGeometry;
  knee: THREE.SphereGeometry;
  calfSock: THREE.LatheGeometry;
  sockBand: THREE.TorusGeometry;
  bootUpper: THREE.CapsuleGeometry;
  bootSole: THREE.BoxGeometry;
  shadow: THREE.CircleGeometry;
  ring: THREE.RingGeometry;
  cursor: THREE.ConeGeometry;
  shadowTex: THREE.CanvasTexture;
  ringTex: THREE.CanvasTexture;
  dispose(): void;
}

const BOOT_COLORS = ['#111827', '#F8FAFC', '#EF4444', '#10B981', '#38BDF8', '#F59E0B', '#E11D48', '#A3E635'];

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function createActiveRingTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  // Crisp segmented broadcast indicator ring with forward chevron notch
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(c, c, 46, 0.28, Math.PI - 0.28);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c, c, 46, Math.PI + 0.28, Math.PI * 2 - 0.28);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, 54, 0, Math.PI * 2);
  ctx.stroke();
  // Forward arrow chevron
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(c, 4);
  ctx.lineTo(c - 10, 18);
  ctx.lineTo(c + 10, 18);
  ctx.closePath();
  ctx.fill();
  return new THREE.CanvasTexture(canvas);
}

export function createSharedPlayerGeometries(): SharedPlayerGeometries {
  // Sculpted athletic torso (waist -> ribcage -> broad chest -> tapered traps)
  // phiStart = PI/2 places UV seam on +X side; u=0.25 is BACK (-Z), u=0.75 is FRONT (+Z)
  const torsoPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.175, 0.01),
    new THREE.Vector2(0.168, 0.14),
    new THREE.Vector2(0.19, 0.30),
    new THREE.Vector2(0.228, 0.45),
    new THREE.Vector2(0.215, 0.54),
    new THREE.Vector2(0.105, 0.59),
    new THREE.Vector2(0.01, 0.59),
  ];
  const torso = new THREE.LatheGeometry(torsoPts, 16, Math.PI * 0.5, Math.PI * 2);
  torso.computeVertexNormals();

  // Sculpted muscular calf + knee-high sock profile (ankle -> gastrocnemius bulge -> below knee)
  const calfPts = [
    new THREE.Vector2(0.044, -0.35),
    new THREE.Vector2(0.050, -0.26),
    new THREE.Vector2(0.072, -0.14),
    new THREE.Vector2(0.068, -0.05),
    new THREE.Vector2(0.058, 0.0),
  ];
  const calfSock = new THREE.LatheGeometry(calfPts, 10);
  calfSock.computeVertexNormals();

  const geos: SharedPlayerGeometries = {
    torso,
    collar: new THREE.TorusGeometry(0.105, 0.022, 6, 14),
    neck: new THREE.CylinderGeometry(0.068, 0.078, 0.11, 10),
    head: new THREE.SphereGeometry(0.148, 14, 12),
    ear: new THREE.SphereGeometry(0.026, 6, 6),
    hairShort: new THREE.SphereGeometry(0.156, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairFade: new THREE.CylinderGeometry(0.132, 0.146, 0.075, 12),
    hairAfro: new THREE.DodecahedronGeometry(0.175, 1),
    hairSwept: new THREE.SphereGeometry(0.162, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairBun: new THREE.SphereGeometry(0.062, 8, 8),
    pelvis: new THREE.CylinderGeometry(0.19, 0.185, 0.19, 12),
    shortLeg: new THREE.CylinderGeometry(0.108, 0.098, 0.22, 10),
    shoulderCap: new THREE.SphereGeometry(0.088, 8, 8),
    upperArm: new THREE.CylinderGeometry(0.072, 0.058, 0.25, 8),
    sleeveCuff: new THREE.TorusGeometry(0.062, 0.012, 5, 10),
    forearm: new THREE.CylinderGeometry(0.052, 0.04, 0.26, 8),
    hand: new THREE.SphereGeometry(0.042, 7, 7),
    glove: new THREE.BoxGeometry(0.075, 0.11, 0.055),
    thigh: new THREE.CylinderGeometry(0.088, 0.068, 0.36, 9),
    knee: new THREE.SphereGeometry(0.062, 8, 6),
    calfSock,
    sockBand: new THREE.TorusGeometry(0.064, 0.011, 5, 10),
    bootUpper: new THREE.CapsuleGeometry(0.048, 0.145, 4, 8),
    bootSole: new THREE.BoxGeometry(0.096, 0.024, 0.23),
    shadow: new THREE.CircleGeometry(0.76, 16),
    ring: new THREE.RingGeometry(0.45, 0.92, 24),
    cursor: new THREE.ConeGeometry(0.16, 0.24, 4),
    shadowTex: createContactShadowTexture(),
    ringTex: createActiveRingTexture(),
    dispose() {
      this.torso.dispose();
      this.collar.dispose();
      this.neck.dispose();
      this.head.dispose();
      this.ear.dispose();
      this.hairShort.dispose();
      this.hairFade.dispose();
      this.hairAfro.dispose();
      this.hairSwept.dispose();
      this.hairBun.dispose();
      this.pelvis.dispose();
      this.shortLeg.dispose();
      this.shoulderCap.dispose();
      this.upperArm.dispose();
      this.sleeveCuff.dispose();
      this.forearm.dispose();
      this.hand.dispose();
      this.glove.dispose();
      this.thigh.dispose();
      this.knee.dispose();
      this.calfSock.dispose();
      this.sockBand.dispose();
      this.bootUpper.dispose();
      this.bootSole.dispose();
      this.shadow.dispose();
      this.ring.dispose();
      this.cursor.dispose();
      this.shadowTex.dispose();
      this.ringTex.dispose();
    },
  };
  return geos;
}

function createJerseyTexture(
  primary: string,
  secondary: string,
  accent: string,
  pattern: CrestPattern,
  jerseyNum: number,
  lastName: string,
  isGK: boolean
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  // Subtle fabric micro-weave shading
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);

  // Kit pattern (omitted for GK)
  if (!isGK) {
    ctx.fillStyle = secondary;
    if (pattern === 'stripes') {
      const count = 12;
      const sw = w / count;
      for (let i = 0; i < count; i += 2) {
        ctx.fillRect(i * sw, 0, sw * 0.52, h);
      }
      // Solid back panel for crisp number readability
      ctx.fillStyle = primary;
      ctx.fillRect(w * 0.14, 48, w * 0.22, h - 74);
    } else if (pattern === 'halves') {
      ctx.fillRect(w * 0.75, 0, w * 0.25, h);
      ctx.fillRect(0, 0, w * 0.25, h);
    } else if (pattern === 'sash') {
      ctx.beginPath();
      ctx.moveTo(w * 0.62, 0);
      ctx.lineTo(w * 0.72, 0);
      ctx.lineTo(w * 0.90, h);
      ctx.lineTo(w * 0.80, h);
      ctx.closePath();
      ctx.fill();
    } else if (pattern === 'chevron') {
      ctx.beginPath();
      ctx.moveTo(w * 0.55, 78);
      ctx.lineTo(w * 0.75, 138);
      ctx.lineTo(w * 0.95, 78);
      ctx.lineTo(w * 0.95, 112);
      ctx.lineTo(w * 0.75, 172);
      ctx.lineTo(w * 0.55, 112);
      ctx.closePath();
      ctx.fill();
    } else if (pattern === 'cross') {
      ctx.fillRect(w * 0.72, 0, w * 0.06, h);
      ctx.fillRect(w * 0.52, 86, w * 0.46, 32);
    }
  } else {
    // Subtle diagonal GK geometric accent
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.moveTo(w * 0.6, 0);
    ctx.lineTo(w * 0.9, h);
    ctx.lineTo(w * 0.78, h);
    ctx.lineTo(w * 0.48, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Collar & hem trim + side piping
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 16);
  ctx.fillRect(0, h - 14, w, 14);
  ctx.fillRect(0, 16, 6, h - 30);
  ctx.fillRect(w - 6, 16, 6, h - 30);
  ctx.fillRect(w * 0.5 - 4, 16, 8, h - 30);

  // Subtle shoulder/chest shading for 3D depth
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Ink contrast check
  const c = new THREE.Color(primary);
  const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  const ink = lum > 0.62 ? '#0B1120' : '#FFFFFF';
  const outline = lum > 0.62 ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.55)';

  // FRONT (centered at u = 0.75 -> x = 384)
  const fx = w * 0.75;
  // Tiny shield crest on player's left chest (viewer's right from +Z)
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(fx + 40, 62);
  ctx.lineTo(fx + 54, 67);
  ctx.lineTo(fx + 54, 80);
  ctx.lineTo(fx + 40, 89);
  ctx.lineTo(fx + 26, 80);
  ctx.lineTo(fx + 26, 67);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = secondary;
  ctx.fillRect(fx + 33, 72, 14, 6);

  // Manufacturer mark on player's right chest
  ctx.fillStyle = ink;
  ctx.fillRect(fx - 48, 74, 16, 4);
  ctx.fillRect(fx - 44, 69, 10, 3);

  // Clean sponsor bar
  ctx.fillStyle = ink;
  ctx.font = 'bold 20px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('APEX · FD', fx, 134);
  ctx.fillStyle = accent;
  ctx.fillRect(fx - 38, 147, 76, 3);

  // BACK (centered at u = 0.25 -> x = 128)
  const bx = w * 0.25;
  const surname = lastName.toUpperCase().slice(0, 12);
  ctx.font = 'bold 24px "Barlow Condensed", sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = outline;
  ctx.strokeText(surname, bx, 64);
  ctx.fillStyle = ink;
  ctx.fillText(surname, bx, 64);

  ctx.font = '800 112px "Barlow Condensed", sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeText(String(jerseyNum), bx, 148);
  ctx.fillText(String(jerseyNum), bx, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFaceTexture(skinTone: string, hairColor: string, hasBeard: number): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = skinTone;
  ctx.fillRect(0, 0, w, h);

  // SphereGeometry front (+Z) sits at u = 0.25 -> x = 32
  const cx = w * 0.25;

  // Facial hair
  if (hasBeard === 1) {
    ctx.fillStyle = hairColor;
    ctx.globalAlpha = 0.34;
    ctx.beginPath();
    ctx.ellipse(cx, 49, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (hasBeard === 2) {
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.ellipse(cx, 49, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brows
  ctx.fillStyle = hairColor;
  ctx.fillRect(cx - 11, 25, 8, 2.4);
  ctx.fillRect(cx + 3, 25, 8, 2.4);

  // Eyes
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(cx - 10, 29, 6, 3.2);
  ctx.fillRect(cx + 4, 29, 6, 3.2);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(cx - 8, 29.4, 2.8, 2.6);
  ctx.fillRect(cx + 5.4, 29.4, 2.8, 2.6);

  // Nose bridge shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(cx - 1.2, 31, 2.4, 7.5);
  ctx.fillRect(cx - 2.6, 38, 5.2, 1.8);

  // Mouth
  ctx.fillStyle = hasBeard === 2 ? 'rgba(255,220,210,0.45)' : 'rgba(60,24,18,0.6)';
  ctx.fillRect(cx - 4.5, 44, 9, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function resolveKitColors(home: Club, away: Club): {
  homeShirt: string;
  homeSecondary: string;
  homeShorts: string;
  homeSocks: string;
  awayShirt: string;
  awaySecondary: string;
  awayShorts: string;
  awaySocks: string;
  homeGk: string;
  awayGk: string;
} {
  const hc = new THREE.Color(home.primaryColor);
  const ac = new THREE.Color(away.primaryColor);
  const dist = Math.hypot(hc.r - ac.r, hc.g - ac.g, hc.b - ac.b);
  let awayShirt = away.primaryColor;
  let awaySecondary = away.secondaryColor;
  let awayShorts = away.secondaryColor;
  if (dist < 0.48) {
    const sec = new THREE.Color(away.secondaryColor);
    const secDist = Math.hypot(hc.r - sec.r, hc.g - sec.g, hc.b - sec.b);
    if (secDist > 0.5) {
      awayShirt = away.secondaryColor;
      awaySecondary = away.primaryColor;
      awayShorts = away.primaryColor;
    } else {
      const hLum = 0.299 * hc.r + 0.587 * hc.g + 0.114 * hc.b;
      awayShirt = hLum > 0.5 ? '#0F172A' : '#F8FAFC';
      awaySecondary = hLum > 0.5 ? '#334155' : '#CBD5E1';
      awayShorts = hLum > 0.5 ? '#1E293B' : '#0F172A';
    }
  }
  return {
    homeShirt: home.primaryColor,
    homeSecondary: home.secondaryColor,
    homeShorts: home.secondaryColor,
    homeSocks: home.primaryColor,
    awayShirt,
    awaySecondary,
    awayShorts,
    awaySocks: awayShirt,
    homeGk: '#84CC16',
    awayGk: '#F97316',
  };
}

export function buildPlayerRig(
  sp: SimPlayer,
  geos: SharedPlayerGeometries,
  shirtColor: string,
  secondaryColor: string,
  shortsColor: string,
  sockColor: string,
  accentColor: string,
  pattern: CrestPattern,
  isUserSide: boolean
): PlayerVisualRig {
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  const h = hashId(sp.id);
  const hairVariant = h % 6; // 0 short, 1 fade, 2 afro, 3 swept, 4 bun, 5 buzz/bald
  const beardVariant = (h >>> 4) % 4 === 2 ? 1 : (h >>> 4) % 4 === 3 ? 2 : 0;
  const bootColor = sp.isGK ? '#FACC15' : BOOT_COLORS[(h >>> 7) % BOOT_COLORS.length];
  const celebrationStyle = ((h >>> 11) % 3) as 0 | 1 | 2;

  const root = new THREE.Group();
  // Athletic silhouette scale readable on telephoto broadcast TV camera
  const scaleH = (sp.player.heightCm / 180) * 1.42;
  const buildWidth = 0.94 + ((sp.player.attributes.strength - 60) / 160) * 0.22;
  const bodyPivot = new THREE.Group();
  bodyPivot.scale.set(scaleH * buildWidth, scaleH, scaleH);
  root.add(bodyPivot);

  const skinMat = track(new THREE.MeshStandardMaterial({ color: sp.player.skinTone, roughness: 0.64, metalness: 0.02 }));
  const faceTex = track(createFaceTexture(sp.player.skinTone, sp.player.hairColor, beardVariant));
  const faceMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: faceTex, roughness: 0.62, metalness: 0.02 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: sp.player.hairColor, roughness: 0.86, metalness: 0.02 }));
  const jerseyTex = track(createJerseyTexture(shirtColor, secondaryColor, accentColor, pattern, sp.player.jerseyNumber, sp.player.lastName, sp.isGK));
  const torsoMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: jerseyTex, roughness: 0.82, metalness: 0.04 }));
  const sleeveMat = track(new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.82, metalness: 0.04 }));
  const trimMat = track(new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.72, metalness: 0.08 }));
  const shortsMat = track(new THREE.MeshStandardMaterial({ color: shortsColor, roughness: 0.8, metalness: 0.03 }));
  const sockMat = track(new THREE.MeshStandardMaterial({ color: sockColor, roughness: 0.86, metalness: 0.02 }));
  const bootMat = track(new THREE.MeshStandardMaterial({ color: bootColor, roughness: 0.24, metalness: 0.36 }));
  const soleMat = track(new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.45 }));
  const gloveMat = sp.isGK ? track(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.38, metalness: 0.04 })) : null;

  // Pelvis / Shorts Waist (y = 0.84)
  const pelvis = new THREE.Mesh(geos.pelvis, shortsMat);
  pelvis.scale.set(1.22, 1, 0.84);
  pelvis.position.y = 0.86;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Articulated Torso Pivot (waist at y = 0.92)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.92;
  bodyPivot.add(torsoPivot);

  const torsoMesh = new THREE.Mesh(geos.torso, torsoMat);
  torsoMesh.scale.set(1.24, 1.0, 0.82);
  torsoMesh.castShadow = true;
  torsoPivot.add(torsoMesh);

  const collar = new THREE.Mesh(geos.collar, trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.12, 0.86, 1);
  collar.position.y = 0.585;
  torsoPivot.add(collar);

  // Head Pivot (top of torso y = 0.60, slightly scaled for adult athletic head-to-shoulder ratio)
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.59;
  headPivot.scale.setScalar(0.86);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(geos.neck, skinMat);
  neck.position.y = 0.05;
  headPivot.add(neck);

  const head = new THREE.Mesh(geos.head, faceMat);
  head.scale.set(0.9, 1.08, 0.96);
  head.position.y = 0.215;
  head.castShadow = true;
  headPivot.add(head);

  const earL = new THREE.Mesh(geos.ear, skinMat);
  earL.position.set(-0.132, 0.21, 0);
  const earR = new THREE.Mesh(geos.ear, skinMat);
  earR.position.set(0.132, 0.21, 0);
  headPivot.add(earL, earR);

  // 6 distinct 3D hairstyles
  if (hairVariant === 0) {
    const hair = new THREE.Mesh(geos.hairShort, hairMat);
    hair.scale.set(0.92, 1.06, 0.98);
    hair.position.set(0, 0.232, -0.006);
    headPivot.add(hair);
  } else if (hairVariant === 1) {
    const top = new THREE.Mesh(geos.hairFade, hairMat);
    top.scale.set(0.88, 1, 0.94);
    top.position.set(0, 0.34, -0.005);
    headPivot.add(top);
  } else if (hairVariant === 2) {
    const afro = new THREE.Mesh(geos.hairAfro, hairMat);
    afro.scale.set(1.02, 0.95, 1.02);
    afro.position.set(0, 0.285, -0.015);
    headPivot.add(afro);
  } else if (hairVariant === 3) {
    const swept = new THREE.Mesh(geos.hairSwept, hairMat);
    swept.scale.set(0.95, 1.04, 1.1);
    swept.position.set(0, 0.238, -0.025);
    swept.rotation.x = -0.18;
    headPivot.add(swept);
  } else if (hairVariant === 4) {
    const base = new THREE.Mesh(geos.hairShort, hairMat);
    base.scale.set(0.91, 1.02, 0.97);
    base.position.set(0, 0.228, -0.008);
    const bun = new THREE.Mesh(geos.hairBun, hairMat);
    bun.position.set(0, 0.37, -0.07);
    headPivot.add(base, bun);
  } else {
    const buzz = new THREE.Mesh(geos.hairShort, hairMat);
    buzz.scale.set(0.89, 1.01, 0.95);
    buzz.position.set(0, 0.222, -0.004);
    headPivot.add(buzz);
  }

  // 2-Segment Articulated Arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.295, 0.50, 0);

    const cap = new THREE.Mesh(geos.shoulderCap, sleeveMat);
    cap.scale.setScalar(1.12);
    shoulder.add(cap);

    const upper = new THREE.Mesh(geos.upperArm, sleeveMat);
    upper.scale.set(1.12, 1.0, 1.12);
    upper.position.y = -0.125;
    upper.castShadow = true;
    shoulder.add(upper);

    const cuff = new THREE.Mesh(geos.sleeveCuff, trimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.235;
    shoulder.add(cuff);

    const elbow = new THREE.Group();
    elbow.position.y = -0.245;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(geos.forearm, sp.isGK ? sleeveMat : skinMat);
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);

    if (gloveMat) {
      const glove = new THREE.Mesh(geos.glove, gloveMat);
      glove.position.set(0, -0.285, 0.012);
      elbow.add(glove);
    } else {
      const hand = new THREE.Mesh(geos.hand, skinMat);
      hand.position.y = -0.275;
      elbow.add(hand);
    }

    torsoPivot.add(shoulder);
    return { shoulder, elbow };
  };
  const lA = buildArm(-1);
  const rA = buildArm(1);

  // 2-Segment Articulated Legs (grounded: 0.79 - 0.37 - 0.36 - 0.06 = 0.00)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.132, 0.79, 0);

    const sLeg = new THREE.Mesh(geos.shortLeg, shortsMat);
    sLeg.scale.set(1.1, 1.0, 1.1);
    sLeg.position.y = -0.095;
    sLeg.castShadow = true;
    hip.add(sLeg);

    const thigh = new THREE.Mesh(geos.thigh, skinMat);
    thigh.scale.set(1.12, 1.0, 1.12);
    thigh.position.y = -0.20;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.37;
    hip.add(knee);

    const kneeCap = new THREE.Mesh(geos.knee, skinMat);
    knee.add(kneeCap);

    const calf = new THREE.Mesh(geos.calfSock, sockMat);
    calf.scale.set(1.1, 1.0, 1.1);
    calf.castShadow = true;
    knee.add(calf);

    const band = new THREE.Mesh(geos.sockBand, trimMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.035;
    knee.add(band);

    const ankle = new THREE.Group();
    ankle.position.y = -0.36;
    knee.add(ankle);

    const bootUpper = new THREE.Mesh(geos.bootUpper, bootMat);
    bootUpper.rotation.x = Math.PI / 2;
    bootUpper.scale.set(1.0, 1.0, 0.78);
    bootUpper.position.set(0, -0.012, 0.062);
    bootUpper.castShadow = true;
    ankle.add(bootUpper);

    const sole = new THREE.Mesh(geos.bootSole, soleMat);
    sole.position.set(0, -0.048, 0.062);
    ankle.add(sole);

    bodyPivot.add(hip);
    return { hip, knee, ankle };
  };
  const lL = buildLeg(-1);
  const rL = buildLeg(1);

  // Soft elliptical contact shadow disc (strong enough to ground players cleanly without shadow maps)
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: geos.shadowTex,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    })
  );
  const shadowDisc = new THREE.Mesh(geos.shadow, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.scale.set(1.24, 0.98, 1);
  shadowDisc.position.y = 0.022;
  root.add(shadowDisc);

  // Active possession broadcast ring
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: isUserSide ? 0x10b981 : 0xf59e0b,
      map: geos.ringTex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const activeRing = new THREE.Mesh(geos.ring, ringMat);
  activeRing.rotation.x = -Math.PI / 2;
  activeRing.position.y = 0.038;
  activeRing.visible = false;
  root.add(activeRing);

  // Minimal floating overhead triangle cursor for user team ball carrier
  let cursorCone: THREE.Mesh | null = null;
  if (isUserSide) {
    const cursorMat = track(new THREE.MeshBasicMaterial({ color: 0x14d392 }));
    cursorCone = new THREE.Mesh(geos.cursor, cursorMat);
    cursorCone.rotation.x = Math.PI;
    cursorCone.position.y = 2.88;
    cursorCone.visible = false;
    root.add(cursorCone);
  }

  return {
    root,
    bodyPivot,
    torsoPivot,
    headPivot,
    leftArm: lA.shoulder,
    rightArm: rA.shoulder,
    leftElbow: lA.elbow,
    rightElbow: rA.elbow,
    leftLeg: lL.hip,
    rightLeg: rL.hip,
    leftKnee: lL.knee,
    rightKnee: rL.knee,
    leftAnkle: lL.ankle,
    rightAnkle: rL.ankle,
    shadowDisc,
    activeRing,
    cursorCone,
    celebrationStyle,
    pose: {
      lHipX: 0,
      rHipX: 0,
      lHipZ: 0,
      rHipZ: 0,
      lKneeX: 0,
      rKneeX: 0,
      lAnkleX: 0,
      rAnkleX: 0,
      lArmX: 0,
      rArmX: 0,
      lArmZ: 0.1,
      rArmZ: -0.1,
      lElbowX: -0.18,
      rElbowX: -0.18,
      torsoX: 0,
      torsoY: 0,
      torsoZ: 0,
      headY: 0,
      bodyY: 0,
      bodyX: 0,
      bodyZ: 0,
    },
    disposables,
  };
}

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

export function animatePlayerRig(
  rig: PlayerVisualRig,
  anim: PlayerAnimState,
  gait: number,
  t: number,
  isBallOwner: boolean,
  elevationY: number,
  dt = 0.016,
  turnRate = 0
): void {
  rig.activeRing.visible = isBallOwner;
  if (rig.cursorCone) {
    rig.cursorCone.visible = isBallOwner;
    if (isBallOwner) {
      rig.cursorCone.position.y = 2.88 + Math.sin(t * 5.2) * 0.09;
      rig.cursorCone.rotation.y = t * 2.2;
    }
  }

  // Target joint angles (radians; +X rotates limb BACKWARD for hanging cylinders in Three.js)
  let lHipX = 0;
  let rHipX = 0;
  let lHipZ = 0;
  let rHipZ = 0;
  let lKneeX = 0.06;
  let rKneeX = 0.06;
  let lAnkleX = 0;
  let rAnkleX = 0;
  let lArmX = 0;
  let rArmX = 0;
  let lArmZ = 0.12;
  let rArmZ = -0.12;
  let lElbowX = -0.22;
  let rElbowX = -0.22;
  let torsoX = 0.04;
  let torsoY = 0;
  let torsoZ = Math.max(-0.24, Math.min(0.24, -turnRate * 0.075));
  let headY = Math.max(-0.35, Math.min(0.35, turnRate * 0.06));
  let bodyY = 0;
  let bodyX = 0;
  let bodyZ = 0;

  const s = Math.sin(gait);
  const c = Math.cos(gait);

  switch (anim) {
    case 'sprint':
      lHipX = s * 0.96;
      rHipX = -s * 0.96;
      lKneeX = Math.max(0.08, c * 1.12 + 0.36);
      rKneeX = Math.max(0.08, -c * 1.12 + 0.36);
      lAnkleX = s * 0.25;
      rAnkleX = -s * 0.25;
      lArmX = -s * 0.98;
      rArmX = s * 0.98;
      lElbowX = -1.35 + Math.max(0, -s) * 0.25;
      rElbowX = -1.35 + Math.max(0, s) * 0.25;
      lArmZ = 0.18;
      rArmZ = -0.18;
      torsoX = 0.24;
      torsoY = s * 0.22;
      bodyY = Math.abs(s) * 0.14 - 0.04;
      break;
    case 'run':
      lHipX = s * 0.7;
      rHipX = -s * 0.7;
      lKneeX = Math.max(0.08, c * 0.85 + 0.28);
      rKneeX = Math.max(0.08, -c * 0.85 + 0.28);
      lArmX = -s * 0.68;
      rArmX = s * 0.68;
      lElbowX = -1.05;
      rElbowX = -1.05;
      torsoX = 0.14;
      torsoY = s * 0.15;
      bodyY = Math.abs(s) * 0.09 - 0.02;
      break;
    case 'dribble': {
      const ds = Math.sin(gait * 1.15);
      const dc = Math.cos(gait * 1.15);
      lHipX = ds * 0.62;
      rHipX = -ds * 0.62 - 0.12;
      lKneeX = Math.max(0.14, dc * 0.72 + 0.32);
      rKneeX = Math.max(0.14, -dc * 0.72 + 0.34);
      lArmX = -ds * 0.45;
      rArmX = ds * 0.45;
      lArmZ = 0.34;
      rArmZ = -0.34;
      lElbowX = -0.9;
      rElbowX = -0.9;
      torsoX = 0.2;
      torsoY = ds * 0.16;
      bodyY = Math.abs(ds) * 0.06 - 0.05;
      break;
    }
    case 'walk':
      lHipX = s * 0.34;
      rHipX = -s * 0.34;
      lKneeX = Math.max(0.04, c * 0.32 + 0.1);
      rKneeX = Math.max(0.04, -c * 0.32 + 0.1);
      lArmX = -s * 0.28;
      rArmX = s * 0.28;
      lElbowX = -0.28;
      rElbowX = -0.28;
      torsoY = s * 0.06;
      bodyY = Math.abs(s) * 0.03;
      break;
    case 'shoot':
      lHipX = 0.32; // planted left leg
      lKneeX = 0.28;
      rHipX = -1.25; // powerful whip follow-through forward
      rKneeX = 0.18;
      rAnkleX = 0.55;
      lArmX = -0.85;
      lArmZ = 0.65;
      rArmX = 0.65;
      rArmZ = -0.45;
      lElbowX = -0.7;
      rElbowX = -0.85;
      torsoX = -0.14;
      torsoY = -0.42;
      torsoZ = -0.18;
      bodyY = 0.04;
      break;
    case 'pass':
      lHipX = 0.22;
      lKneeX = 0.18;
      rHipX = -0.78;
      rKneeX = 0.16;
      rAnkleX = 0.32;
      lArmX = -0.45;
      lArmZ = 0.45;
      rArmX = 0.35;
      rArmZ = -0.35;
      lElbowX = -0.5;
      rElbowX = -0.55;
      torsoX = 0.08;
      torsoY = -0.24;
      break;
    case 'tackle':
      bodyX = -1.05;
      bodyY = -0.52;
      lHipX = -0.95; // extended sliding leg
      lKneeX = 0.12;
      rHipX = 0.35; // tucked trailing leg
      rKneeX = 1.45;
      lArmX = 0.65;
      rArmX = -0.55;
      lArmZ = 0.55;
      rArmZ = -0.55;
      torsoX = 0.4;
      break;
    case 'jump':
      lHipX = -0.55;
      rHipX = 0.35;
      lKneeX = 0.95;
      rKneeX = 1.1;
      lArmX = -0.95;
      rArmX = -0.95;
      lArmZ = 0.72;
      rArmZ = -0.72;
      lElbowX = -0.6;
      rElbowX = -0.6;
      torsoX = -0.18;
      bodyY = 0.22;
      break;
    case 'celebrate':
      if (rig.celebrationStyle === 0) {
        // Knee slide
        bodyY = -0.38;
        lHipX = -0.1;
        rHipX = -0.1;
        lKneeX = 1.65;
        rKneeX = 1.65;
        torsoX = -0.22;
        lArmX = -1.5;
        rArmX = -1.5;
        lArmZ = 1.25;
        rArmZ = -1.25;
        lElbowX = -0.35;
        rElbowX = -0.35;
      } else if (rig.celebrationStyle === 1) {
        // Arms-wide roar run
        lHipX = s * 0.55;
        rHipX = -s * 0.55;
        lKneeX = Math.max(0.1, c * 0.6 + 0.25);
        rKneeX = Math.max(0.1, -c * 0.6 + 0.25);
        lArmZ = 1.42;
        rArmZ = -1.42;
        lArmX = -0.25;
        rArmX = -0.25;
        lElbowX = -0.15;
        rElbowX = -0.15;
        torsoX = -0.16;
        bodyY = Math.abs(s) * 0.14;
      } else {
        // Jumping fist pump
        lHipX = -0.25;
        rHipX = -0.25;
        lKneeX = 0.65;
        rKneeX = 0.65;
        lArmX = -2.65 + Math.sin(t * 10) * 0.25;
        rArmX = -2.65 - Math.sin(t * 10) * 0.25;
        lArmZ = 0.45;
        rArmZ = -0.45;
        lElbowX = -0.5;
        rElbowX = -0.5;
        bodyY = Math.abs(Math.sin(t * 7.5)) * 0.34;
      }
      break;
    case 'gk_ready':
      lHipX = -0.38;
      rHipX = -0.38;
      lHipZ = -0.18;
      rHipZ = 0.18;
      lKneeX = 0.68;
      rKneeX = 0.68;
      torsoX = 0.32;
      lArmX = -0.78;
      rArmX = -0.78;
      lArmZ = 0.52;
      rArmZ = -0.52;
      lElbowX = -0.88;
      rElbowX = -0.88;
      bodyY = -0.14 + Math.sin(t * 3.8) * 0.025;
      break;
    case 'gk_dive_l':
      bodyZ = 1.28;
      bodyY = 0.36;
      lArmX = -2.75;
      rArmX = -2.55;
      lArmZ = 0.22;
      rArmZ = -0.12;
      lElbowX = -0.08;
      rElbowX = -0.12;
      lKneeX = 0.35;
      rKneeX = 0.15;
      break;
    case 'gk_dive_r':
      bodyZ = -1.28;
      bodyY = 0.36;
      lArmX = -2.55;
      rArmX = -2.75;
      lArmZ = 0.12;
      rArmZ = -0.22;
      lElbowX = -0.12;
      rElbowX = -0.08;
      lKneeX = 0.15;
      rKneeX = 0.35;
      break;
    case 'injured':
      bodyX = -0.78;
      bodyY = -0.48;
      lKneeX = 1.1;
      rKneeX = 0.9;
      lArmX = -0.6;
      rArmX = -0.6;
      break;
    default:
      // Natural athletic breathing stance
      bodyY = Math.sin(t * 2.2 + gait) * 0.018;
      lHipZ = -0.04;
      rHipZ = 0.04;
      lKneeX = 0.08;
      rKneeX = 0.08;
      torsoX = 0.05;
      headY = Math.sin(t * 1.1 + gait) * 0.14;
      break;
  }

  const p = rig.pose;
  const k = anim === 'shoot' || anim === 'tackle' || anim === 'gk_dive_l' || anim === 'gk_dive_r' ? 22 : 14;
  const safeDt = Math.min(Math.max(dt, 0.008), 0.08);
  p.lHipX = damp(p.lHipX, lHipX, k, safeDt);
  p.rHipX = damp(p.rHipX, rHipX, k, safeDt);
  p.lHipZ = damp(p.lHipZ, lHipZ, k, safeDt);
  p.rHipZ = damp(p.rHipZ, rHipZ, k, safeDt);
  p.lKneeX = damp(p.lKneeX, lKneeX, k, safeDt);
  p.rKneeX = damp(p.rKneeX, rKneeX, k, safeDt);
  p.lAnkleX = damp(p.lAnkleX, lAnkleX, k, safeDt);
  p.rAnkleX = damp(p.rAnkleX, rAnkleX, k, safeDt);
  p.lArmX = damp(p.lArmX, lArmX, k, safeDt);
  p.rArmX = damp(p.rArmX, rArmX, k, safeDt);
  p.lArmZ = damp(p.lArmZ, lArmZ, k, safeDt);
  p.rArmZ = damp(p.rArmZ, rArmZ, k, safeDt);
  p.lElbowX = damp(p.lElbowX, lElbowX, k, safeDt);
  p.rElbowX = damp(p.rElbowX, rElbowX, k, safeDt);
  p.torsoX = damp(p.torsoX, torsoX, k, safeDt);
  p.torsoY = damp(p.torsoY, torsoY, k, safeDt);
  p.torsoZ = damp(p.torsoZ, torsoZ, k, safeDt);
  p.headY = damp(p.headY, headY, 10, safeDt);
  p.bodyY = damp(p.bodyY, bodyY, k, safeDt);
  p.bodyX = damp(p.bodyX, bodyX, k, safeDt);
  p.bodyZ = damp(p.bodyZ, bodyZ, k, safeDt);

  rig.leftLeg.rotation.set(p.lHipX, 0, p.lHipZ);
  rig.rightLeg.rotation.set(p.rHipX, 0, p.rHipZ);
  rig.leftKnee.rotation.x = p.lKneeX;
  rig.rightKnee.rotation.x = p.rKneeX;
  rig.leftAnkle.rotation.x = p.lAnkleX;
  rig.rightAnkle.rotation.x = p.rAnkleX;
  rig.leftArm.rotation.set(p.lArmX, 0, p.lArmZ);
  rig.rightArm.rotation.set(p.rArmX, 0, p.rArmZ);
  rig.leftElbow.rotation.x = p.lElbowX;
  rig.rightElbow.rotation.x = p.rElbowX;
  rig.torsoPivot.rotation.set(p.torsoX, p.torsoY, p.torsoZ);
  rig.headPivot.rotation.y = p.headY;
  rig.bodyPivot.rotation.set(p.bodyX, 0, p.bodyZ);
  rig.bodyPivot.position.y = Math.max(-0.56, p.bodyY + elevationY);

  const shScale = Math.max(0.55, 1.0 - elevationY * 0.14);
  rig.shadowDisc.scale.set(1.08 * shScale, 0.88 * shScale, 1);
}
