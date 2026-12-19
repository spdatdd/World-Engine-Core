import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import catalogData from '../data/asset-catalog.json';
import { createWorldEngine } from './index.js';

/**
 * Khởi chạy demo World Engine Core – Phase 1:
 * - Địa hình tự nhiên 200m x 200m (Y-up, đơn vị mét)
 * - Hồ nước trung tâm
 * - Cây thông, cây sồi và bụi cây bằng InstancedMesh
 * - Ánh sáng ban ngày + sương mù, OrbitControls, HUD hiệu năng (PC + Android)
 */
function bootstrapDemo() {
  const canvas = document.getElementById('world-canvas');
  if (!canvas) return;

  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth <= 768;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.5, 500);
  const initialCamPos = new THREE.Vector3(68, 42, 78);
  const initialTarget = new THREE.Vector3(8, 2, -6);
  camera.position.copy(initialCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 12;
  controls.maxDistance = 185;
  controls.target.copy(initialTarget);
  controls.update();

  // Khởi tạo WorldManager và toàn bộ shared systems theo đúng thứ tự phụ thuộc
  const world = createWorldEngine({
    scene,
    coordinateOptions: { regionSize: 50, worldWidth: 200, worldDepth: 200 },
    initialAssets: catalogData.assets,
    terrainOptions: {
      width: 200,
      depth: 200,
      segmentsX: isMobile ? 72 : 112,
      segmentsZ: isMobile ? 72 : 112,
      maxHeight: 18,
      waterLevel: 0.2
    },
    lightingOptions: {
      enableShadows: true,
      shadowMapSize: isMobile ? 512 : 1024
    },
    weatherOptions: { initialState: 'clear' },
    streamingOptions: { loadRadius: 95, unloadRadius: 130 }
  });

  // Builder mẫu tuân thủ nguyên tắc dùng shared systems từ WorldManager
  const demoNatureBuilder = {
    build(systems) {
      systems.water.createLake({
        id: 'central_lake',
        centerX: 12,
        centerZ: -8,
        radiusX: 30,
        radiusZ: 25,
        waterLevel: 0.2
      });

      systems.vegetation.scatter({
        layerId: 'pines',
        preset: 'pine',
        count: isMobile ? 140 : 240,
        minHeight: 1.0,
        maxHeight: 14,
        maxSlopeRad: 0.52,
        seed: 101
      });

      systems.vegetation.scatter({
        layerId: 'oaks',
        preset: 'oak',
        count: isMobile ? 70 : 120,
        minHeight: 0.9,
        maxHeight: 10,
        maxSlopeRad: 0.45,
        seed: 202
      });

      systems.vegetation.scatter({
        layerId: 'bushes',
        preset: 'bush',
        count: isMobile ? 180 : 320,
        minHeight: 0.6,
        maxHeight: 12,
        maxSlopeRad: 0.6,
        minScale: 0.7,
        maxScale: 1.4,
        seed: 303
      });

      return {
        vegetationCount: systems.vegetation.getTotalInstanceCount(),
        waterBodies: systems.water.getAllBodies().length
      };
    }
  };

  const registry = world.getSystem('builderRegistry');
  registry.register('demoNatureBuilder', demoNatureBuilder);
  registry.build('demoNatureBuilder');

  // Kết nối HUD & nút điều khiển
  const ui = {
    fps: document.getElementById('stat-fps'),
    ms: document.getElementById('stat-ms'),
    calls: document.getElementById('stat-calls'),
    tris: document.getElementById('stat-tris'),
    veg: document.getElementById('stat-veg'),
    regions: document.getElementById('stat-regions'),
    weather: document.getElementById('stat-weather'),
    btnWeather: document.getElementById('btn-weather'),
    btnResetCam: document.getElementById('btn-reset-cam')
  };

  const weatherSystem = world.getSystem('weather');
  const vegSystem = world.getSystem('vegetation');
  const streamingSystem = world.getSystem('streaming');
  const perfMonitor = world.getSystem('performance');

  const onWeatherClick = () => {
    const nextState = weatherSystem.cycleWeather();
    if (ui.weather) ui.weather.textContent = nextState;
  };
  const onResetCamClick = () => {
    camera.position.copy(initialCamPos);
    controls.target.copy(initialTarget);
    controls.update();
  };
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };

  ui.btnWeather?.addEventListener('click', onWeatherClick);
  ui.btnResetCam?.addEventListener('click', onResetCamClick);
  window.addEventListener('resize', onResize);

  let rafId = 0;
  let lastTime = performance.now();
  let hudTimer = 0;

  const animate = (now) => {
    rafId = requestAnimationFrame(animate);
    const deltaTime = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    controls.update();
    world.update(deltaTime, { camera, renderer });
    renderer.render(scene, camera);

    hudTimer += deltaTime;
    if (hudTimer >= 0.25) {
      hudTimer = 0;
      const metrics = perfMonitor.getMetrics();
      if (ui.fps) ui.fps.textContent = String(metrics.fps);
      if (ui.ms) ui.ms.textContent = `${metrics.frameTimeMs} ms`;
      if (ui.calls) ui.calls.textContent = String(metrics.drawCalls);
      if (ui.tris) ui.tris.textContent = metrics.triangles.toLocaleString();
      if (ui.veg) ui.veg.textContent = `${vegSystem.getTotalInstanceCount()} instances`;
      if (ui.regions) ui.regions.textContent = String(streamingSystem.getActiveRegionCount());
    }
  };

  rafId = requestAnimationFrame(animate);

  // Giải phóng tài nguyên và event listener khi đóng trang
  const cleanup = () => {
    cancelAnimationFrame(rafId);
    ui.btnWeather?.removeEventListener('click', onWeatherClick);
    ui.btnResetCam?.removeEventListener('click', onResetCamClick);
    window.removeEventListener('resize', onResize);
    controls.dispose();
    world.dispose();
    renderer.dispose();
  };

  window.addEventListener('beforeunload', cleanup, { once: true });
}

bootstrapDemo();
