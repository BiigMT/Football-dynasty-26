import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BALL_RADIUS,
  HALF_L,
  PLAYER_ANIM_STATES,
  type MatchSimulation,
  type MatchSnapshotHUD,
} from '../matchSim';
import { matchAudio } from '../audio';
import {
  animatePlayerRig,
  buildPlayerRig,
  createSharedPlayerGeometries,
  resolveKitColors,
  type PlayerVisualRig,
  type SharedPlayerGeometries,
} from './playerRig';
import { buildStadium, createBallTexture, type StadiumBuildResult } from './stadiumBuilder';
import type { CameraMode, GraphicsSettings } from '../../types/game';

interface PooledParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
}

// Module-scope reusable math objects (zero GC in render loop)
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _lookCur = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function shortestAngleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class MatchRenderer {
  private container: HTMLElement;
  private sim: MatchSimulation;
  private settings: GraphicsSettings;
  private onHUD: (snap: MatchSnapshotHUD) => void;
  private onReplayStateChange?: (active: boolean) => void;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private stadium: StadiumBuildResult;
  private sharedGeos: SharedPlayerGeometries;
  private rigs = new Map<string, PlayerVisualRig>();
  private prevFacing = new Map<string, number>();
  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private kitColors: ReturnType<typeof resolveKitColors>;

  // Pooled particles (turf spray + goal confetti)
  private particles: PooledParticle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particleCursor = 0;
  private readonly particleCapacity = 160;

  // Pooled shot tracer streak
  private readonly trailCapacity = 12;
  private trailMesh: THREE.InstancedMesh;
  private trailPos = new Float32Array(12 * 3);
  private trailAlpha = new Float32Array(12);
  private trailCursor = 0;
  private trailAccum = 0;

  // Goal net ripple impulses [west, east]
  private netRipple: [number, number] = [0, 0];

  private cameraMode: CameraMode;
  private prevCameraMode: CameraMode;
  private speedMultiplier: 1 | 2 | 4 = 1;
  private paused = false;
  private disposed = false;
  private frameId = 0;
  private lastTimeMs = 0;
  private renderAccum = 0;
  private hudAccum = 0;
  private crowdAccum = 0;
  private crowdExcitement = 0;
  private trauma = 0;
  private totalTime = 0;
  private knownRosterRev = -1;
  private replayIdx = 0;
  private replayPlaying = false;
  private resizeObserver: ResizeObserver;
  private disposables: { dispose(): void }[] = [];

  constructor(params: {
    container: HTMLElement;
    sim: MatchSimulation;
    settings: GraphicsSettings;
    onHUD: (snap: MatchSnapshotHUD) => void;
    onReplayStateChange?: (active: boolean) => void;
  }) {
    this.container = params.container;
    this.sim = params.sim;
    this.settings = params.settings;
    this.onHUD = params.onHUD;
    this.onReplayStateChange = params.onReplayStateChange;
    this.cameraMode = params.settings.defaultCamera || 'broadcast';
    this.prevCameraMode = this.cameraMode;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    const pr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio * this.settings.resolutionScale, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadowQuality !== 'Off';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);

    this.scene = new THREE.Scene();

    // Studio PBR environment reflection map on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = this.sim.weather === 'Rain' || this.sim.weather === 'Overcast' ? 0.36 : 0.48;
    pmrem.dispose();
    this.disposables.push(envTex);

    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.5, 480);
    this.camera.position.set(0, 24, 58);
    _lookCur.set(0, 1.2, 0);
    this.camera.lookAt(_lookCur);

    // Build stadium
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.stadium = buildStadium(
      this.sim.homeClub,
      this.sim.awayClub,
      this.sim.weather,
      maxAniso,
      this.settings.crowdQuality,
      this.settings.stadiumDetail
    );
    this.scene.add(this.stadium.group);
    this.scene.background = new THREE.Color(this.stadium.skyColor);
    this.scene.fog = new THREE.FogExp2(this.stadium.skyColor, this.stadium.fogDensity);

    // Balanced warm/cool broadcast 3-point stadium lighting (1 shadow caster)
    const hemi = new THREE.HemisphereLight(
      this.sim.weather === 'Dusk' ? 0xc2d6f8 : 0xa4c2f0,
      0x1a3620,
      0.95
    );
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(this.sim.weather === 'Dusk' ? 0xffe4be : 0xfff3dc, 2.15);
    key.position.set(36, 58, 44);
    key.castShadow = this.renderer.shadowMap.enabled;
    const smSize =
      this.settings.shadowQuality === 'High'
        ? 2048
        : this.settings.shadowQuality === 'Medium'
          ? 1024
          : 512;
    key.shadow.mapSize.set(smSize, smSize);
    key.shadow.camera.near = 10;
    key.shadow.camera.far = 195;
    key.shadow.camera.left = -64;
    key.shadow.camera.right = 64;
    key.shadow.camera.top = 48;
    key.shadow.camera.bottom = -48;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x9ec5ff, 0.85);
    rim.position.set(-46, 38, -42);
    this.scene.add(rim);

    // Match Ball
    const ballTex = createBallTexture();
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS * 1.48, 18, 16);
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ballTex,
      roughness: 0.28,
      metalness: 0.08,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);
    this.disposables.push(ballTex, ballGeo, ballMat);

    this.sharedGeos = createSharedPlayerGeometries();
    const bsMat = new THREE.MeshBasicMaterial({
      map: this.sharedGeos.shadowTex,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const bsGeo = new THREE.CircleGeometry(0.46, 14);
    this.ballShadow = new THREE.Mesh(bsGeo, bsMat);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.03;
    this.scene.add(this.ballShadow);
    this.disposables.push(bsMat, bsGeo);

    // Pooled particles (fine turf spray + goal confetti)
    const pGeo = new THREE.BoxGeometry(0.085, 0.04, 0.085);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleCapacity);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    this.disposables.push(pGeo, pMat);
    for (let i = 0; i < this.particleCapacity; i++) {
      this.particles.push({ active: false, life: 0, maxLife: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, scale: 0 });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    // Pooled shot velocity tracer
    const tGeo = new THREE.SphereGeometry(0.26, 8, 6);
    const tMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.trailMesh = new THREE.InstancedMesh(tGeo, tMat, this.trailCapacity);
    this.trailMesh.frustumCulled = false;
    for (let i = 0; i < this.trailCapacity; i++) {
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.trailMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.trailMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.trailMesh);
    this.disposables.push(tGeo, tMat);

    this.kitColors = resolveKitColors(this.sim.homeClub, this.sim.awayClub);
    this.syncPlayerRigs();
    this.syncSceneFromSim(0.016);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTimeMs = performance.now();
    this.onHUD(this.sim.getHUDSnapshot());
    this.scheduleNextFrame();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  setCameraMode(mode: CameraMode): void {
    if (mode !== 'replay') this.prevCameraMode = mode;
    this.cameraMode = mode;
    if (mode === 'replay' && this.sim.lastGoalReplay.length > 1) {
      this.replayIdx = 0;
      this.replayPlaying = true;
      this.onReplayStateChange?.(true);
    } else if (this.replayPlaying) {
      this.replayPlaying = false;
      this.onReplayStateChange?.(false);
    }
  }

  setSpeed(speed: 1 | 2 | 4): void {
    this.speedMultiplier = speed;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) matchAudio.stopCrowd();
    else matchAudio.resumeCrowd();
  }

  triggerReplay(): void {
    if (this.sim.lastGoalReplay.length > 1) {
      if (this.cameraMode !== 'replay') this.prevCameraMode = this.cameraMode;
      this.cameraMode = 'replay';
      this.replayIdx = 0;
      this.replayPlaying = true;
      this.onReplayStateChange?.(true);
    }
  }

  stopReplay(): void {
    if (!this.replayPlaying) return;
    this.replayPlaying = false;
    this.cameraMode = this.prevCameraMode || 'broadcast';
    this.onReplayStateChange?.(false);
  }

  private syncPlayerRigs(): void {
    if (this.knownRosterRev === this.sim.rosterRevision) return;
    this.knownRosterRev = this.sim.rosterRevision;

    const activeIds = new Set(this.sim.players.map((p) => p.id));
    for (const [id, rig] of this.rigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        rig.disposables.forEach((d) => d.dispose());
        this.rigs.delete(id);
        this.prevFacing.delete(id);
      }
    }

    for (const sp of this.sim.players) {
      if (this.rigs.has(sp.id)) continue;
      const isHome = sp.side === 'home';
      const shirt = sp.isGK
        ? isHome ? this.kitColors.homeGk : this.kitColors.awayGk
        : isHome ? this.kitColors.homeShirt : this.kitColors.awayShirt;
      const secondary = isHome ? this.kitColors.homeSecondary : this.kitColors.awaySecondary;
      const shorts = isHome ? this.kitColors.homeShorts : this.kitColors.awayShorts;
      const socks = isHome ? this.kitColors.homeSocks : this.kitColors.awaySocks;
      const accent = isHome ? this.sim.homeClub.accentColor : this.sim.awayClub.accentColor;
      const pattern = isHome ? this.sim.homeClub.crestPattern : this.sim.awayClub.crestPattern;
      const rig = buildPlayerRig(
        sp,
        this.sharedGeos,
        shirt,
        secondary,
        shorts,
        socks,
        accent,
        pattern,
        sp.side === this.sim.userSide
      );
      this.scene.add(rig.root);
      this.rigs.set(sp.id, rig);
      this.prevFacing.set(sp.id, sp.facing);
    }
  }

  private spawnBurst(x: number, y: number, z: number, count: number, colorHex: number, speed: number): void {
    _color.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (this.particleCursor + 1) % this.particleCapacity;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.9;
      p.x = x;
      p.y = y;
      p.z = z;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.9);
      p.vx = Math.cos(a) * sp;
      p.vy = speed * (0.5 + Math.random() * 1.1);
      p.vz = Math.sin(a) * sp;
      p.scale = 0.6 + Math.random() * 0.9;
      this.particleMesh.setColorAt(idx, _color);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private drainSfx(): void {
    while (this.sim.sfxQueue.length > 0) {
      const s = this.sim.sfxQueue.shift()!;
      if (s.type === 'kick') {
        matchAudio.kick(s.power);
        this.spawnBurst(s.x, 0.12, s.z, 3, 0x24592c, 2.4 * s.power);
      } else if (s.type === 'tackle') {
        matchAudio.kick(0.5);
        this.spawnBurst(s.x, 0.12, s.z, 6, 0x3f3322, 2.9);
      } else if (s.type === 'whistle_short') {
        matchAudio.whistle('short');
      } else if (s.type === 'whistle_double') {
        matchAudio.whistle('double');
      } else if (s.type === 'whistle_full') {
        matchAudio.whistle('fulltime');
      } else if (s.type === 'post') {
        matchAudio.postHit();
        matchAudio.crowdExcitement(0.65, 1.4);
        this.crowdExcitement = 0.7;
      } else if (s.type === 'save') {
        matchAudio.kick(0.75);
        matchAudio.crowdExcitement(0.6, 1.4);
        this.crowdExcitement = 0.65;
      } else if (s.type === 'goal') {
        matchAudio.goalRoar();
        this.crowdExcitement = 1.0;
        const netIdx = s.x < 0 ? 0 : 1;
        this.netRipple[netIdx] = 1.0;
        this.spawnBurst(s.x, 3.0, s.z, 30, new THREE.Color(this.sim.homeClub.accentColor).getHex(), 7.8);
        this.spawnBurst(s.x, 3.0, s.z, 24, 0xf8fafc, 7.0);
      }
    }
    if (this.sim.cameraTraumaRequest > 0) {
      this.trauma = Math.min(1, Math.max(this.trauma, this.sim.cameraTraumaRequest));
      this.sim.cameraTraumaRequest = 0;
    }
  }

  private syncSceneFromSim(dt: number): void {
    this.syncPlayerRigs();

    // Slow-motion interpolated instant replay (~0.55x speed of 14.3Hz buffer = ~7.8 fps)
    if (this.replayPlaying && this.sim.lastGoalReplay.length > 1) {
      const frames = this.sim.lastGoalReplay;
      this.replayIdx += dt * 7.8;
      const i0 = Math.min(frames.length - 1, Math.floor(this.replayIdx));
      const i1 = Math.min(frames.length - 1, i0 + 1);
      const frac = Math.min(1, Math.max(0, this.replayIdx - i0));
      const f0 = frames[i0];
      const f1 = frames[i1];

      const bx = f0.bx + (f1.bx - f0.bx) * frac;
      const by = f0.by + (f1.by - f0.by) * frac;
      const bz = f0.bz + (f1.bz - f0.bz) * frac;
      this.ballMesh.position.set(bx, by + 0.08, bz);
      this.ballMesh.rotation.x += dt * 6;
      this.ballMesh.rotation.z += dt * 4;
      this.ballShadow.position.set(bx, 0.03, bz);

      for (let i = 0; i < Math.min(22, this.sim.players.length); i++) {
        const sp = this.sim.players[i];
        const rig = this.rigs.get(sp.id);
        if (!rig) continue;
        const px = f0.players[i * 4] + (f1.players[i * 4] - f0.players[i * 4]) * frac;
        const py = f0.players[i * 4 + 1] + (f1.players[i * 4 + 1] - f0.players[i * 4 + 1]) * frac;
        const pz = f0.players[i * 4 + 2] + (f1.players[i * 4 + 2] - f0.players[i * 4 + 2]) * frac;
        const a0 = f0.players[i * 4 + 3];
        const a1 = f1.players[i * 4 + 3];
        const facing = a0 + shortestAngleDiff(a0, a1) * frac;
        rig.root.position.set(px, 0, pz);
        rig.root.rotation.y = facing;
        const animIdx = f0.anims ? f0.anims[i] : 2;
        const anim = PLAYER_ANIM_STATES[animIdx] ?? 'run';
        const gait = f0.gaits ? f0.gaits[i] + (f1.gaits[i] - f0.gaits[i]) * frac : this.totalTime * 6 + i;
        animatePlayerRig(rig, anim, gait, this.totalTime * 0.55, false, py, dt * 0.75, 0);
      }

      if (this.replayIdx >= frames.length + 5) {
        this.stopReplay();
      }
      return;
    }

    // Ball with subtle stride-synced dribble tap when possessed
    const b = this.sim.ball;
    let bx = b.x;
    let by = b.y + 0.1;
    let bz = b.z;
    if (b.ownerId) {
      const owner = this.sim.players.find((p) => p.id === b.ownerId);
      if (owner) {
        const tap = Math.abs(Math.sin(owner.gaitPhase * 1.15));
        const nudge = 0.28 + tap * 0.42;
        const lateral = Math.sin(owner.gaitPhase * 0.575) * 0.16;
        bx += Math.sin(owner.facing) * nudge + Math.cos(owner.facing) * lateral;
        bz += Math.cos(owner.facing) * nudge - Math.sin(owner.facing) * lateral;
        const speed = Math.hypot(owner.vx, owner.vz);
        this.ballMesh.rotation.x += (speed / BALL_RADIUS) * dt * 0.55;
      }
    } else {
      this.ballMesh.rotation.x += (b.spinX + b.vz / BALL_RADIUS) * dt * 0.65;
      this.ballMesh.rotation.z -= (b.vx / BALL_RADIUS) * dt * 0.65;
      this.ballMesh.rotation.y += b.spinY * dt;
    }
    this.ballMesh.position.set(bx, by, bz);
    this.ballShadow.position.set(bx, 0.03, bz);
    const shScale = Math.max(0.45, 1.0 - b.y * 0.08);
    this.ballShadow.scale.setScalar(shScale);

    // Players
    for (const sp of this.sim.players) {
      const rig = this.rigs.get(sp.id);
      if (!rig) continue;
      rig.root.visible = !sp.sentOff;
      rig.root.position.set(sp.x, 0, sp.z);
      rig.root.rotation.y = sp.facing;
      const pf = this.prevFacing.get(sp.id) ?? sp.facing;
      const turnRate = dt > 0.001 ? shortestAngleDiff(pf, sp.facing) / dt : 0;
      this.prevFacing.set(sp.id, sp.facing);
      animatePlayerRig(rig, sp.anim, sp.gaitPhase, this.totalTime, b.ownerId === sp.id, sp.y, dt, turnRate);
    }
  }

  private updateCamera(dt: number): void {
    const bx = this.ballMesh.position.x;
    const by = this.ballMesh.position.y;
    const bz = this.ballMesh.position.z;
    const bvx = this.sim.ball.vx;
    const bvz = this.sim.ball.vz;
    let targetFov = 34;

    if (this.sim.phase === 'prematch') {
      const a = this.totalTime * 0.2;
      _camGoal.set(Math.cos(a) * 56, 20 + Math.sin(a * 1.3) * 3.5, Math.sin(a) * 42);
      _lookGoal.set(0, 2.0, 0);
      targetFov = 40;
    } else if (this.replayPlaying) {
      // Dramatic low behind-the-goal / corner angle for slow-motion instant replay
      const goalEndX = bx >= 0 ? HALF_L + 6.5 : -(HALF_L + 6.5);
      _camGoal.set(goalEndX, 3.2, bz * 0.4 + (bx >= 0 ? 7.5 : -7.5));
      _lookGoal.set(bx, Math.max(1.1, by + 0.5), bz);
      targetFov = 29;
    } else if (this.sim.phase === 'goal_celebration' && this.sim.lastGoalScorerId) {
      const sc = this.sim.players.find((p) => p.id === this.sim.lastGoalScorerId);
      const sx = sc?.x ?? bx;
      const sz = sc?.z ?? bz;
      const orb = this.totalTime * 1.15;
      _camGoal.set(sx + Math.cos(orb) * 9.5, 3.1, sz + Math.sin(orb) * 9.5);
      _lookGoal.set(sx, 1.55, sz);
      targetFov = 30;
    } else {
      const leadX = Math.max(-6, Math.min(6, bvx * 0.24));
      const leadZ = Math.max(-3.5, Math.min(3.5, bvz * 0.18));
      switch (this.cameraMode) {
        case 'tele':
          _camGoal.set((bx + leadX) * 0.78, 30, 50 + bz * 0.28);
          _lookGoal.set((bx + leadX) * 0.88, 0.7, (bz + leadZ) * 0.55);
          targetFov = 35;
          break;
        case 'tactical':
          _camGoal.set(bx * 0.35, 56, 44);
          _lookGoal.set(bx * 0.42, 0, 0);
          targetFov = 40;
          break;
        case 'dynamic':
          _camGoal.set((bx + leadX) * 0.86, 13.5, 29 + bz * 0.42);
          _lookGoal.set(bx + leadX * 0.6, 1.2, (bz + leadZ) * 0.82);
          targetFov = 37;
          break;
        case 'sideline':
          _camGoal.set((bx + leadX) * 0.92, 4.8, 39.5);
          _lookGoal.set((bx + leadX) * 0.95, 1.45, bz * 0.6);
          targetFov = 33;
          break;
        case 'goal': {
          const endX = bx >= 0 ? HALF_L + 13 : -(HALF_L + 13);
          _camGoal.set(endX, 9.5, bz * 0.45);
          _lookGoal.set(bx * 0.45, 1.5, bz * 0.25);
          targetFov = 38;
          break;
        }
        case 'replay':
          _camGoal.set(bx + 9, 4.2, bz + 10);
          _lookGoal.set(bx, by + 0.8, bz);
          targetFov = 30;
          break;
        case 'broadcast':
        default: {
          // Authentic EA FC / Premier League telephoto TV gantry broadcast with subtle final-third zoom-in
          const boxFactor = Math.max(0, Math.min(1, (Math.abs(bx) - 24) / 26));
          const camY = 20.6 - boxFactor * 2.2;
          const camZ = 47.0 - boxFactor * 3.0 + bz * 0.26;
          _camGoal.set((bx + leadX) * 0.72, camY, camZ);
          _lookGoal.set((bx + leadX) * 0.86, 1.0, (bz + leadZ) * 0.5);
          targetFov = 36 - boxFactor * 2.2;
          break;
        }
      }
    }

    const alpha = 1 - Math.exp(-5.8 * Math.max(dt, 0.016));
    this.camera.position.lerp(_camGoal, alpha);
    _lookCur.lerp(_lookGoal, alpha);
    this.camera.lookAt(_lookCur);

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * alpha;
      this.camera.updateProjectionMatrix();
    }

    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma;
      this.camera.position.x += (Math.random() - 0.5) * shake * 1.2;
      this.camera.position.y += (Math.random() - 0.5) * shake * 0.95;
      this.trauma = Math.max(0, this.trauma - dt * 2.0);
    }
  }

  private updateAtmosphere(dt: number): void {
    // Scroll LED ad boards smoothly
    this.stadium.adTexture.offset.x = (this.totalTime * 0.038) % 1;

    // Sway corner flags
    for (let i = 0; i < this.stadium.cornerFlags.length; i++) {
      this.stadium.cornerFlags[i].rotation.y = Math.sin(this.totalTime * 4.5 + i) * 0.28;
    }

    // Damped goal-net ripple impulse
    for (let i = 0; i < 2; i++) {
      if (this.netRipple[i] > 0.005) {
        this.netRipple[i] = Math.max(0, this.netRipple[i] - dt * 1.15);
        const wave = Math.sin(this.totalTime * 28) * this.netRipple[i] * 0.22;
        const ng = this.stadium.goalNetGroups[i];
        ng.scale.set(1 + Math.abs(wave), 1 + wave * 0.18, 1 + wave * 0.08);
      } else if (this.stadium.goalNetGroups[i].scale.x !== 1) {
        this.stadium.goalNetGroups[i].scale.set(1, 1, 1);
      }
    }

    // Shot velocity tracer
    const b = this.sim.ball;
    const bSpeed = Math.hypot(b.vx, b.vy, b.vz);
    this.trailAccum += dt;
    if (b.isShot && bSpeed > 18 && !b.ownerId && this.trailAccum >= 0.025) {
      this.trailAccum = 0;
      const idx = this.trailCursor;
      this.trailCursor = (this.trailCursor + 1) % this.trailCapacity;
      this.trailPos[idx * 3] = this.ballMesh.position.x;
      this.trailPos[idx * 3 + 1] = this.ballMesh.position.y;
      this.trailPos[idx * 3 + 2] = this.ballMesh.position.z;
      this.trailAlpha[idx] = 1.0;
    }
    let trailDirty = false;
    for (let i = 0; i < this.trailCapacity; i++) {
      if (this.trailAlpha[i] > 0) {
        this.trailAlpha[i] = Math.max(0, this.trailAlpha[i] - dt * 3.8);
        const sc = this.trailAlpha[i] > 0.01 ? this.trailAlpha[i] * 0.95 : 0.001;
        _dummy.position.set(this.trailPos[i * 3], this.trailPos[i * 3 + 1], this.trailPos[i * 3 + 2]);
        _dummy.scale.setScalar(sc);
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        this.trailMesh.setMatrixAt(i, _dummy.matrix);
        trailDirty = true;
      }
    }
    if (trailDirty) this.trailMesh.instanceMatrix.needsUpdate = true;

    // Rain streaks
    if (this.stadium.rainMesh && this.stadium.rainPositions) {
      const count = this.stadium.rainPositions.length / 3;
      for (let i = 0; i < count; i++) {
        this.stadium.rainPositions[i * 3 + 1] -= 32 * dt;
        if (this.stadium.rainPositions[i * 3 + 1] < 0) {
          this.stadium.rainPositions[i * 3 + 1] = 28;
        }
        _dummy.position.set(
          this.stadium.rainPositions[i * 3],
          this.stadium.rainPositions[i * 3 + 1],
          this.stadium.rainPositions[i * 3 + 2]
        );
        _dummy.scale.setScalar(1);
        _dummy.rotation.set(0, 0, 0.14);
        _dummy.updateMatrix();
        this.stadium.rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.stadium.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // Crowd subtle wave / goal bounce (throttled to ~10Hz)
    this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.35);
    this.crowdAccum += dt;
    if (this.crowdAccum > 0.1 && this.stadium.crowdCount > 0) {
      this.crowdAccum = 0;
      const amp = 0.05 + this.crowdExcitement * 0.48;
      const { crowdCount, crowdPositions, crowdBaseY, crowdMesh } = this.stadium;
      const stride = this.crowdExcitement > 0.15 ? 1 : 4;
      for (let i = 0; i < crowdCount; i += stride) {
        const y = crowdBaseY[i] + Math.abs(Math.sin(this.totalTime * (3.5 + this.crowdExcitement * 6.5) + i * 0.7)) * amp;
        const sc = 0.88 + ((i * 37) % 10) * 0.028;
        _dummy.position.set(crowdPositions[i * 3], y, crowdPositions[i * 3 + 2]);
        _dummy.scale.set(sc * 1.24, sc * 0.92, sc * 0.86);
        _dummy.rotation.set(0, ((i * 19) % 7) * 0.12 - 0.36, 0);
        _dummy.updateMatrix();
        crowdMesh.setMatrixAt(i, _dummy.matrix);
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
    }

    // Pooled particles
    let anyActive = false;
    for (let i = 0; i < this.particleCapacity; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        anyActive = true;
        continue;
      }
      p.vy -= 12 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, Math.max(0.05, p.y), p.z);
      _dummy.scale.setScalar(p.scale * fade);
      _dummy.rotation.set(p.life * 6, p.life * 4, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      anyActive = true;
    }
    if (anyActive) this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.totalTime += dt;

    if (!this.paused) {
      if (!this.replayPlaying) {
        // On software WebGL, catch up to real elapsed time using safe <=0.04s substeps
        const catchup = this.isSoftwareGl ? Math.min(4, Math.max(1, Math.round(rawDt / 0.04))) : 1;
        const steps = this.speedMultiplier * catchup;
        const subDt = this.isSoftwareGl ? 0.04 : dt;
        for (let i = 0; i < steps; i++) {
          this.sim.step(subDt);
        }
        this.drainSfx();
      }
      this.updateAtmosphere(dt);
    }

    this.syncSceneFromSim(dt);
    this.updateCamera(dt);

    // Optional 30 FPS pacing on GPU for Android/battery mode
    const shouldRender = this.isSoftwareGl || this.settings.targetFps >= 60 || (this.renderAccum += dt) >= 0.03;
    if (shouldRender) {
      this.renderAccum = 0;
      this.renderer.render(this.scene, this.camera);
    }

    // Throttle React HUD updates to ~6Hz
    this.hudAccum += dt;
    if (this.hudAccum >= 0.16) {
      this.hudAccum = 0;
      this.onHUD(this.sim.getHUDSnapshot());
    }

    this.scheduleNextFrame();
  };

  forceHUDRefresh(): void {
    this.syncPlayerRigs();
    this.onHUD(this.sim.getHUDSnapshot());
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    matchAudio.stopCrowd();

    for (const rig of this.rigs.values()) {
      rig.disposables.forEach((d) => d.dispose());
    }
    this.rigs.clear();
    this.prevFacing.clear();
    this.sharedGeos.dispose();
    this.stadium.disposables.forEach((d) => d.dispose());
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
