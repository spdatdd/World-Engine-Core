import * as THREE from 'three';

/**
 * Hệ thống ánh sáng và bầu trời dùng chung (daylight, sunset, overcast).
 */
export class LightingSystem {
  /**
   * @param {object} [options]
   * @param {THREE.Scene} [options.scene]
   * @param {import('../../core/EventSystem.js').EventSystem} [options.eventSystem]
   * @param {boolean} [options.enableShadows=true]
   * @param {number} [options.shadowMapSize=1024]
   */
  constructor({ scene = null, eventSystem = null, enableShadows = true, shadowMapSize = 1024 } = {}) {
    this.scene = scene;
    this.eventSystem = eventSystem;
    this.enableShadows = enableShadows;

    this.group = new THREE.Group();
    this.group.name = 'SharedLightingGroup';

    this.hemisphereLight = new THREE.HemisphereLight(0xbcdfff, 0x4b5c3d, 0.85);
    this.directionalLight = new THREE.DirectionalLight(0xfff5e0, 1.45);
    this.directionalLight.position.set(65, 95, 45);

    if (this.enableShadows) {
      this.directionalLight.castShadow = true;
      this.directionalLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      this.directionalLight.shadow.camera.near = 10;
      this.directionalLight.shadow.camera.far = 260;
      const d = 110;
      this.directionalLight.shadow.camera.left = -d;
      this.directionalLight.shadow.camera.right = d;
      this.directionalLight.shadow.camera.top = d;
      this.directionalLight.shadow.camera.bottom = -d;
      this.directionalLight.shadow.bias = -0.0005;
    }

    this.group.add(this.hemisphereLight);
    this.group.add(this.directionalLight);

    if (this.scene) {
      this.scene.add(this.group);
      this.scene.background = new THREE.Color(0x9ec9eb);
    }

    this._preset = 'daylight';
    this._disposed = false;
  }

  /**
   * Chuyển đổi preset ánh sáng môi trường ('daylight' | 'sunset' | 'overcast').
   */
  setPreset(preset) {
    const presets = {
      daylight: {
        sky: 0x9ec9eb,
        hemiSky: 0xbcdfff,
        hemiGround: 0x4b5c3d,
        hemiIntensity: 0.85,
        sunColor: 0xfff5e0,
        sunIntensity: 1.45,
        sunPos: [65, 95, 45]
      },
      sunset: {
        sky: 0xe39e74,
        hemiSky: 0xffc699,
        hemiGround: 0x4a3b38,
        hemiIntensity: 0.65,
        sunColor: 0xff9b54,
        sunIntensity: 1.2,
        sunPos: [-90, 28, -50]
      },
      overcast: {
        sky: 0x9aaab8,
        hemiSky: 0xc9d4de,
        hemiGround: 0x4e574e,
        hemiIntensity: 0.95,
        sunColor: 0xdce4ec,
        sunIntensity: 0.65,
        sunPos: [30, 80, 20]
      }
    };

    const config = presets[preset];
    if (!config) {
      throw new Error(`Unknown lighting preset: "${preset}".`);
    }

    this._preset = preset;
    this.hemisphereLight.color.setHex(config.hemiSky);
    this.hemisphereLight.groundColor.setHex(config.hemiGround);
    this.hemisphereLight.intensity = config.hemiIntensity;

    this.directionalLight.color.setHex(config.sunColor);
    this.directionalLight.intensity = config.sunIntensity;
    this.directionalLight.position.set(...config.sunPos);

    if (this.scene) {
      this.scene.background = new THREE.Color(config.sky);
    }

    this.eventSystem?.emit('lighting:presetChanged', { preset });
  }

  getPreset() {
    return this._preset;
  }

  dispose() {
    if (this._disposed) return;
    if (this.scene) {
      this.scene.remove(this.group);
    }
    this.directionalLight.shadow?.map?.dispose();
    this.hemisphereLight.dispose?.();
    this.directionalLight.dispose?.();
    this._disposed = true;
  }
}
