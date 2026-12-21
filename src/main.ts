import * as THREE from 'three';
import { SoundManager } from './audio/soundManager';
import { DEFAULT_FOV } from './config/gameConstants';
import { CameraController } from './core/cameraController';
import { InputController } from './core/inputController';
import { MatchController } from './core/matchController';
import { loadSettings } from './core/settingsStore';
import { HudController } from './ui/hudController';
import { MenuController } from './ui/menuController';
import { ColliderRegistry, createEnvironmentBase } from './world/terrainAndColliders';
import { buildWorldGeometry } from './world/worldBuilder';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(DEFAULT_FOV, window.innerWidth / window.innerHeight, 0.15, 700);

const colliders = new ColliderRegistry();
createEnvironmentBase(scene);
const spawnData = buildWorldGeometry(scene, colliders);

const settings = loadSettings();
const sound = new SoundManager();
sound.setVolume(settings.volume);

const cameraCtrl = new CameraController(camera, scene);
let matchCtrl: MatchController;

const inputCtrl = new InputController(canvas, () => {
  matchCtrl?.pause();
});
inputCtrl.setSensitivity(settings.sensitivity);

matchCtrl = new MatchController(
  scene,
  colliders,
  spawnData.lootPoints,
  spawnData.vehiclePoints,
  cameraCtrl,
  inputCtrl,
  sound,
  settings,
);

const hudCtrl = new HudController();
hudCtrl.setTouchMode(settings.touchUiMode);

const menuCtrl = new MenuController(settings, {
  onStart: () => matchCtrl.startMatch(),
  onResume: () => matchCtrl.resume(),
  onRestart: () => matchCtrl.startMatch(),
  onReturnTitle: () => matchCtrl.returnToTitle(),
  onSettingsChanged: (next) => {
    matchCtrl.applySettings(next);
    hudCtrl.setTouchMode(next.touchUiMode);
  },
});

matchCtrl.onPhaseChange = (phase) => {
  menuCtrl.showPhase(phase, matchCtrl.lastResult);
};
menuCtrl.showPhase('title', null);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  matchCtrl.update(dt);
  hudCtrl.update(matchCtrl, cameraCtrl);
  renderer.render(scene, camera);

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
