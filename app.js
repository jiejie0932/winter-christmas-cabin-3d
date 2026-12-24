import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// =====================================================================
// Winter Snowy Forest Christmas Cabin — Real-Time Interactive 3D WebGL
// Blender (x, y, z) -> Three.js (x, z, -y)
// =====================================================================

const wrap = document.getElementById('canvas-wrap');
const loaderEl = document.getElementById('loader');
const progressBar = document.getElementById('progress-bar');
const progressText = document.getElementById('progress-text');

const isMobile = window.innerWidth <= 768 || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

// 1. Renderer (Mobile-tuned pixelRatio & shadow map for silky 60fps on iPhone/Android!)
const renderer = new THREE.WebGLRenderer({
  antialias: !isMobile,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true, // Enables instant 1-click PNG screenshot!
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
wrap.appendChild(renderer.domElement);

// 2. Scene & Atmospheric Fog
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1730);
scene.fog = new THREE.FogExp2(0x0e1c38, 0.0175);

// 3. Camera & Smooth OrbitControls (slightly wider FOV on portrait phone screens!)
const initFov = window.innerWidth < window.innerHeight ? 58 : 44;
const camera = new THREE.PerspectiveCamera(initFov, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(-4.6, 2.55, 15.4);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0.05, 2.45, 0.5);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.maxPolarAngle = Math.PI * 0.492; // Never clip underground!
controls.minDistance = 2.2;
controls.maxDistance = 36.0;
controls.autoRotate = false;
controls.autoRotateSpeed = 0.55;
controls.update();

// 4. Post-Processing: Warm Christmas UnrealBloomPass + ACES OutputPass
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.48,  // strength
  0.65,  // radius
  0.82   // threshold
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// =====================================================================
// 5. Procedural Starry Twilight Sky Dome + Optional Flowing Nordic Aurora
// =====================================================================
const skyUniforms = {
  uTime: { value: 0 },
  uTopColor: { value: new THREE.Color(0x04091a) },
  uMidColor: { value: new THREE.Color(0x0e2046) },
  uHorizonColor: { value: new THREE.Color(0x1f3968) },
  uAuroraStrength: { value: 0.0 },
};

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: skyUniforms,
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uTopColor;
    uniform vec3 uMidColor;
    uniform vec3 uHorizonColor;
    uniform float uAuroraStrength;
    varying vec3 vWorldPos;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = clamp(dir.y, 0.0, 1.0);
      vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
      col = mix(col, uTopColor, smoothstep(0.24, 0.82, h));

      // Subtle twinkling winter stars in upper sky
      if (h > 0.08) {
        vec2 starUV = dir.xz / (dir.y + 0.35) * 48.0;
        vec2 cell = floor(starUV);
        vec2 gv = fract(starUV) - 0.5;
        float rnd = hash(cell);
        if (rnd > 0.965) {
          float d = length(gv);
          float tw = 0.65 + 0.35 * sin(uTime * 2.2 + rnd * 50.0);
          float star = smoothstep(0.18, 0.02, d) * tw * smoothstep(0.08, 0.30, h);
          col += vec3(0.85, 0.92, 1.0) * star * 0.95;
        }
      }

      // Flowing Nordic Aurora Borealis ribbons (when Aurora mode active!)
      if (uAuroraStrength > 0.01 && h > 0.05) {
        vec2 p = dir.xz / (dir.y + 0.25);
        float wave1 = sin(p.x * 1.4 + uTime * 0.25 + noise(p * 1.2 + uTime * 0.08) * 3.2);
        float band1 = smoothstep(0.55, 0.0, abs(p.y + 0.9 + wave1 * 0.45));
        float curtains = 0.55 + 0.45 * noise(vec2(p.x * 4.5 + uTime * 0.15, p.y * 1.6));
        float mask = band1 * curtains * smoothstep(0.06, 0.26, h) * smoothstep(0.85, 0.30, h);
        vec3 aurCol = mix(vec3(0.12, 0.92, 0.62), vec3(0.45, 0.32, 0.96), smoothstep(0.22, 0.55, h));
        col += aurCol * mask * uAuroraStrength * 0.85;
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 20), skyMat);
scene.add(skyDome);

// =====================================================================
// 6. Procedural Canvas PBR Maps (Wood Grain, Stone Masonry, Snow Sparkle)
// =====================================================================
function makeWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a2612';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const v = Math.sin(y * 0.14) * 18 + Math.sin(y * 0.037) * 14 + (Math.random() - 0.5) * 14;
    const r = Math.min(255, Math.max(0, 82 + v));
    const g = Math.min(255, Math.max(0, 44 + v * 0.62));
    const b = Math.min(255, Math.max(0, 20 + v * 0.35));
    ctx.fillStyle = `rgb(${r|0},${g|0},${b|0})`;
    ctx.fillRect(0, y, 512, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStoneTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#25262b';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -35;
    while (x < 512) {
      const w = 64 + Math.random() * 58;
      const shade = 64 + Math.random() * 54;
      const warm = (Math.random() - 0.5) * 14;
      ctx.fillStyle = `rgb(${(shade + warm)|0},${(shade + warm * 0.4)|0},${(shade - warm * 0.3)|0})`;
      ctx.beginPath();
      ctx.roundRect(x + 4, r * rowH + 4, w - 8, rowH - 8, 8);
      ctx.fill();
      x += w;
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSnowBumpTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 115 + Math.random() * 45;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function makeSoftCircleSprite(innerColor = 'rgba(255,255,255,1)', outerColor = 'rgba(200,225,255,0)') {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.45, innerColor.replace('1)', '0.65)'));
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const woodTex = makeWoodTexture();
const stoneTex = makeStoneTexture();
const snowBumpTex = makeSnowBumpTexture();

// =====================================================================
// 7. Cinematic Cold-vs-Warm Christmas Lighting Rig
// =====================================================================
const hemiLight = new THREE.HemisphereLight(0x5b82c8, 0x201820, 0.72);
scene.add(hemiLight);

// Cold silver-blue moonlight casting soft winter shadows
const moonDirLight = new THREE.DirectionalLight(0x88b4ff, 1.35);
moonDirLight.position.set(-14, 22, -16);
moonDirLight.castShadow = true;
const shadowRes = isMobile ? 1024 : 2048;
moonDirLight.shadow.mapSize.set(shadowRes, shadowRes);
moonDirLight.shadow.camera.near = 2;
moonDirLight.shadow.camera.far = 65;
const d = 22;
moonDirLight.shadow.camera.left = -d;
moonDirLight.shadow.camera.right = d;
moonDirLight.shadow.camera.top = d;
moonDirLight.shadow.camera.bottom = -d;
moonDirLight.shadow.bias = -0.0005;
scene.add(moonDirLight);

// Interior & Exterior Warm Practical Lights (all coordinates converted to Three.js (Bx, Bz, -By)!)
const warmLights = {};
function addWarmPoint(key, color, intensity, distance, x, y, z, shadow = false) {
  const l = new THREE.PointLight(color, intensity, distance, 1.55);
  l.position.set(x, y, z);
  if (shadow) {
    l.castShadow = true;
    l.shadow.mapSize.set(512, 512);
    l.shadow.bias = -0.002;
  }
  scene.add(l);
  warmLights[key] = { light: l, baseIntensity: intensity };
  return l;
}

// Blazing Interior Fireplace Hearth (flickers live!)
addWarmPoint('fireplace',  0xff6a1a, 24.0, 14,  1.28, 1.05, -1.25, true);
// Warm Interior Chandelier filling cozy living room & pouring through floor-to-ceiling window!
addWarmPoint('chandelier', 0xff9b38, 20.0, 15,  0.75, 2.32, -0.25);
// Cozy Table Lamp right inside panoramic glass
addWarmPoint('tableLamp',  0xffa545,  8.5,  8,  1.70, 1.61,  0.53);
// Left Room & Attic Loft warm interior glow
addWarmPoint('leftRoom',   0xff8828, 12.0, 11, -1.25, 1.95, -0.35);
addWarmPoint('atticLoft',  0xff9030, 11.0,  9,  0.00, 3.50, -0.05);
// Warm window spill onto snow porch
addWarmPoint('windowSpill',0xff8828, 15.0, 14,  1.08, 1.65,  2.10);
// Porch Hanging Lantern + Yard Lamp Post + Christmas Tree + Reindeer/Snowman Rim
addWarmPoint('porchLamp',  0xff9e38, 11.0, 10, -0.10, 2.16,  2.62);
addWarmPoint('yardLamp',   0xffaa44, 24.0, 16,  2.55, 3.32,  6.45);
addWarmPoint('xtreeLow',   0xffaa3c,  9.5,  9, -4.05, 1.35,  2.55);
addWarmPoint('xtreeStar',  0xffcc58,  7.0,  8, -4.25, 4.10,  2.20);
addWarmPoint('snowmanRim', 0xffb456,  5.5,  8, -2.85, 1.85,  6.25);
addWarmPoint('reindeerRim',0xffa644,  7.5,  9,  2.25, 2.25,  5.05);

// =====================================================================
// 8. Load Draco-Compressed Web GLB & Enhance Materials Live
// =====================================================================
const flameMeshes = [];
const fairyMeshes = [];

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./vendor/three/examples/jsm/libs/draco/gltf/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

gltfLoader.load(
  './models/christmas_cabin_web.glb',
  (gltf) => {
    progressBar.style.width = '92%';
    progressText.textContent = '正在增强落地窗透明玻璃与 PBR 质感…';

    const root = gltf.scene;
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const upgraded = mats.map((m) => {
        if (!m) return m;
        const nm = m.name || '';
        const on = obj.name || '';

        // 1. Crystal-Clear Transparent Floor-to-Ceiling Architectural Glass!
        if (nm.includes('Cabin_ClearGlass') || on.toLowerCase().includes('window_glass')) {
          obj.castShadow = false;
          obj.renderOrder = 4;
          return new THREE.MeshPhysicalMaterial({
            color: 0xdff2ff,
            transparent: true,
            opacity: 0.14,
            roughness: 0.05,
            metalness: 0.08,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
        }

        // 2. Crisp Crystal Icicles
        if (nm.includes('Crystal_Ice') || on.includes('Roof_Icicles')) {
          obj.castShadow = false;
          return new THREE.MeshPhysicalMaterial({
            color: 0xd6eeff,
            transparent: true,
            opacity: 0.72,
            roughness: 0.08,
            metalness: 0.1,
            clearcoat: 1.0,
            emissive: new THREE.Color(0x557799),
            emissiveIntensity: 0.25,
          });
        }

        // 3. Procedural Canvas PBR Enhancements (only if not already image-textured like Tripo H3.5!)
        if (!m.map) {
          if (nm.includes('Cabin_LogWood') || nm.includes('Cabin_PorchWood') || nm.includes('Cabin_TrimWood') || nm.includes('Cabin_RoofTimber')) {
            m.map = woodTex;
            m.bumpMap = woodTex;
            m.bumpScale = 0.035;
            m.roughness = 0.72;
            m.needsUpdate = true;
          } else if (nm.includes('Cabin_Stone') || nm.includes('Cabin_ChimneyStone')) {
            m.map = stoneTex;
            m.bumpMap = stoneTex;
            m.bumpScale = 0.06;
            m.roughness = 0.88;
            m.needsUpdate = true;
          } else if (nm.includes('Cabin_Snow')) {
            m.bumpMap = snowBumpTex;
            m.bumpScale = 0.015;
            m.roughness = 0.44;
            m.needsUpdate = true;
          }
        } else {
          // Tripo H3.5 4K->1K Delighted PBR meshes: ensure warm lighting response
          m.roughness = Math.max(0.45, m.roughness ?? 0.75);
          m.needsUpdate = true;
        }

        // 4. Boost Emissive Christmas Glows for UnrealBloomPass Halation!
        if (nm.includes('Fairy_Bulb') || nm.includes('Star_Topper')) {
          m.emissive = new THREE.Color(nm.includes('Warm') ? 0xff9228 : 0xffbe4a);
          m.emissiveIntensity = nm.includes('Star') ? 4.2 : 3.2;
          obj.castShadow = false;
          fairyMeshes.push(m);
        } else if (nm.includes('Cabin_LanternGlow')) {
          m.emissive = new THREE.Color(0xffb446);
          m.emissiveIntensity = 3.0;
          obj.castShadow = false;
        } else if (nm.includes('Fireplace_Flame') || nm.includes('Fireplace_Ember')) {
          m.emissive = new THREE.Color(nm.includes('Yellow') ? 0xffd25a : 0xff6210);
          m.emissiveIntensity = nm.includes('Ember') ? 2.6 : 4.2;
          obj.castShadow = false;
          if (nm.includes('Flame')) flameMeshes.push(obj);
        } else if (nm.includes('Interior_LampShadeGlow')) {
          m.emissive = new THREE.Color(0xffaa44);
          m.emissiveIntensity = 1.9;
        } else if (nm.includes('Interior_EdisonBulb')) {
          m.emissive = new THREE.Color(0xffb84a);
          m.emissiveIntensity = 3.2;
        } else if (nm.includes('Winter_Moon_Glow')) {
          m.emissive = new THREE.Color(0xeef5ff);
          m.emissiveIntensity = 2.4;
          obj.castShadow = false;
        }

        return m;
      });

      obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
    });

    scene.add(root);

    progressBar.style.width = '100%';
    progressText.textContent = '准备就绪 · 欢迎来到冬日圣诞小屋 ✨';
    setTimeout(() => loaderEl.classList.add('fade-out'), 280);
  },
  (xhr) => {
    if (xhr.total > 0) {
      const pct = Math.min(90, Math.round((xhr.loaded / xhr.total) * 90));
      progressBar.style.width = `${pct}%`;
      progressText.textContent = `加载 3D 场景资源 ${pct}% (${(xhr.loaded / 1048576).toFixed(2)} MB)`;
    }
  },
  (err) => {
    console.error('GLB load failed:', err);
    progressText.textContent = '模型加载失败，请查看控制台日志';
  }
);

// =====================================================================
// 9. Live GPU Animated 3D Falling Snowflakes (1,800 Drifting Flakes!)
// =====================================================================
const MAX_SNOW = 1800;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(MAX_SNOW * 3);
const snowVel = new Float32Array(MAX_SNOW * 3);
for (let i = 0; i < MAX_SNOW; i++) {
  snowPos[i * 3 + 0] = (Math.random() - 0.5) * 34;
  snowPos[i * 3 + 1] = Math.random() * 14 + 0.2;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 34 + 3;
  snowVel[i * 3 + 0] = 0.22 + Math.random() * 0.28; // gentle winter breeze +X
  snowVel[i * 3 + 1] = -(0.65 + Math.random() * 0.85); // falling speed
  snowVel[i * 3 + 2] = (Math.random() - 0.5) * 0.22;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({
  map: makeSoftCircleSprite('rgba(245,250,255,1)', 'rgba(200,225,255,0)'),
  color: 0xeaf4ff,
  size: 0.14,
  transparent: true,
  opacity: 0.78,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const snowPoints = new THREE.Points(snowGeo, snowMat);
snowGeo.setDrawRange(0, Math.floor(MAX_SNOW * 0.5));
scene.add(snowPoints);

// =====================================================================
// 10. Animated Curling Chimney Smoke Sprites (from (2.52, 6.08, -1.15))
// =====================================================================
const smokeGroup = new THREE.Group();
scene.add(smokeGroup);
const smokeTex = makeSoftCircleSprite('rgba(200,218,242,1)', 'rgba(130,160,210,0)');
const smokePuffs = [];
for (let i = 0; i < 28; i++) {
  const sm = new THREE.SpriteMaterial({
    map: smokeTex,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(sm);
  const phase = i / 28;
  sp.userData = { phase, speed: 0.095 + Math.random() * 0.03, sway: Math.random() * Math.PI * 2 };
  smokeGroup.add(sp);
  smokePuffs.push(sp);
}

// =====================================================================
// 11. Smooth Cinematic Camera Presets & Transitions
// =====================================================================
const CAM_PRESETS = {
  hero:     { pos: new THREE.Vector3(-4.6, 2.55, 15.4),  target: new THREE.Vector3(0.05, 2.45, 0.50) },
  window:   { pos: new THREE.Vector3(0.55, 1.78, 5.15),  target: new THREE.Vector3(1.18, 1.48, -0.95) },
  snowman:  { pos: new THREE.Vector3(-4.2, 1.76, 9.25),  target: new THREE.Vector3(-1.35, 1.62, 2.55) },
  reindeer: { pos: new THREE.Vector3(8.1,  2.42, 10.5),  target: new THREE.Vector3(0.55, 2.05, 1.25) },
  aerial:   { pos: new THREE.Vector3(-11.8, 11.4, 18.2), target: new THREE.Vector3(0.0,  2.20, 0.0) },
};

let camAnim = null;
function flyToPreset(key) {
  const p = CAM_PRESETS[key];
  if (!p) return;
  camAnim = {
    startPos: camera.position.clone(),
    startTgt: controls.target.clone(),
    endPos: p.pos.clone(),
    endTgt: p.target.clone(),
    t: 0,
    duration: 1.35,
  };
  document.querySelectorAll('.cam-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === key);
  });
}

// Cancel camera flight immediately if user drags manually
controls.addEventListener('start', () => {
  camAnim = null;
});

// =====================================================================
// 12. UI Controls & Atmosphere Switcher
// =====================================================================
let fireScale = 1.0;

const MOODS = {
  twilight: {
    top: 0x04091a, mid: 0x0e2046, horizon: 0x1f3968, fog: 0x0e1c38, fogD: 0.0175,
    aurora: 0.0, moonCol: 0x88b4ff, moonInt: 1.35, hemiSky: 0x5b82c8, hemiInt: 0.72, exp: 1.12,
  },
  aurora: {
    top: 0x030b18, mid: 0x082334, horizon: 0x123c48, fog: 0x0a1e2e, fogD: 0.016,
    aurora: 1.0, moonCol: 0x7be0cc, moonInt: 1.25, hemiSky: 0x4ca8a0, hemiInt: 0.76, exp: 1.15,
  },
  cozy: {
    top: 0x090b1d, mid: 0x1a1e3e, horizon: 0x352b4a, fog: 0x181a32, fogD: 0.0155,
    aurora: 0.0, moonCol: 0x9db4f0, moonInt: 1.05, hemiSky: 0x8a7bb8, hemiInt: 0.78, exp: 1.22,
  },
};

function setMood(key) {
  const m = MOODS[key];
  if (!m) return;
  skyUniforms.uTopColor.value.setHex(m.top);
  skyUniforms.uMidColor.value.setHex(m.mid);
  skyUniforms.uHorizonColor.value.setHex(m.horizon);
  skyUniforms.uAuroraStrength.value = m.aurora;
  scene.background.setHex(m.fog);
  scene.fog.color.setHex(m.fog);
  scene.fog.density = m.fogD;
  moonDirLight.color.setHex(m.moonCol);
  moonDirLight.intensity = m.moonInt;
  hemiLight.color.setHex(m.hemiSky);
  hemiLight.intensity = m.hemiInt;
  renderer.toneMappingExposure = m.exp;

  document.querySelectorAll('#mood-buttons .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mood === key);
  });
}

document.querySelectorAll('#mood-buttons .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => setMood(btn.dataset.mood));
});

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => flyToPreset(btn.dataset.cam));
});

// Sliders
const sliderSnow = document.getElementById('slider-snow');
const valSnow = document.getElementById('val-snow');
sliderSnow.addEventListener('input', () => {
  const pct = Number(sliderSnow.value);
  valSnow.textContent = `${pct}%`;
  snowGeo.setDrawRange(0, Math.floor((pct / 200) * MAX_SNOW));
  snowPoints.visible = pct > 0;
});

const sliderBloom = document.getElementById('slider-bloom');
const valBloom = document.getElementById('val-bloom');
sliderBloom.addEventListener('input', () => {
  const pct = Number(sliderBloom.value);
  valBloom.textContent = `${pct}%`;
  bloomPass.strength = (pct / 100) * 0.80;
});

const sliderFire = document.getElementById('slider-fire');
const valFire = document.getElementById('val-fire');
sliderFire.addEventListener('input', () => {
  const pct = Number(sliderFire.value);
  valFire.textContent = `${pct}%`;
  fireScale = pct / 100;
});

// Toggle buttons
const btnOrbit = document.getElementById('btn-orbit');
btnOrbit.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  btnOrbit.classList.toggle('active', controls.autoRotate);
});

const btnSmoke = document.getElementById('btn-smoke');
btnSmoke.addEventListener('click', () => {
  smokeGroup.visible = !smokeGroup.visible;
  btnSmoke.classList.toggle('active', smokeGroup.visible);
});

const hudControls = document.getElementById('hud-controls');
const btnCollapse = document.getElementById('btn-collapse');
const panelHeadToggle = document.getElementById('panel-head-toggle');
const panelBody = document.getElementById('panel-body');
function setCollapsed(collapsed) {
  panelBody.classList.toggle('collapsed', collapsed);
  hudControls.classList.toggle('is-collapsed', collapsed);
  btnCollapse.textContent = collapsed ? '▸' : '▾';
}
panelHeadToggle.addEventListener('click', () => {
  setCollapsed(!panelBody.classList.contains('collapsed'));
});
// Auto-collapse right control drawer on phones so the 3D cabin shines unobstructed!
if (isMobile) {
  setCollapsed(true);
}

const btnHideHud = document.getElementById('btn-hide-hud');
function toggleHud() {
  const hidden = document.body.classList.toggle('hud-hidden');
  btnHideHud.textContent = hidden ? '👁️ 显示控制' : '👁️ 纯净视图';
}
btnHideHud.addEventListener('click', toggleHud);
window.addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') toggleHud();
  if (e.key === 'Escape') galleryModal.classList.add('hidden');
});

// 1-Click Live PNG Screenshot
document.getElementById('btn-shot').addEventListener('click', () => {
  composer.render();
  const url = renderer.domElement.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `christmas_cabin_3d_${Date.now()}.png`;
  a.click();
});

// OptiX Render Gallery Modal
const galleryModal = document.getElementById('gallery-modal');
const galleryImg = document.getElementById('gallery-img');
let currentGallerySrc = './gallery/hero.png';
document.getElementById('btn-gallery').addEventListener('click', () => {
  if (!galleryImg.src) galleryImg.src = currentGallerySrc;
  galleryModal.classList.remove('hidden');
});
document.getElementById('btn-close-gallery').addEventListener('click', () => {
  galleryModal.classList.add('hidden');
});
document.getElementById('modal-close-bg').addEventListener('click', () => {
  galleryModal.classList.add('hidden');
});
document.querySelectorAll('.gtab').forEach((t) => {
  t.addEventListener('click', () => {
    currentGallerySrc = t.dataset.img;
    galleryImg.src = currentGallerySrc;
    document.querySelectorAll('.gtab').forEach((x) => x.classList.toggle('active', x === t));
  });
});

// =====================================================================
// 13. Resize & Smooth 60FPS Render Loop
// =====================================================================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.fov = window.innerWidth < window.innerHeight ? 58 : 44;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  skyUniforms.uTime.value = elapsed;

  // Smooth camera preset ease-in-out flight
  if (camAnim) {
    camAnim.t += dt / camAnim.duration;
    const u = Math.min(1, camAnim.t);
    const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
    controls.target.lerpVectors(camAnim.startTgt, camAnim.endTgt, ease);
    if (u >= 1) camAnim = null;
  }

  // Live Fireplace Flicker & Cozy Warm Interior Pulse
  const flicker = 0.88 + 0.12 * Math.sin(elapsed * 9.5) + 0.08 * Math.sin(elapsed * 17.3);
  for (const [k, item] of Object.entries(warmLights)) {
    if (k === 'fireplace') {
      item.light.intensity = item.baseIntensity * fireScale * flicker;
    } else if (k === 'chandelier' || k === 'tableLamp' || k === 'leftRoom' || k === 'atticLoft' || k === 'windowSpill') {
      item.light.intensity = item.baseIntensity * fireScale * (0.96 + 0.04 * Math.sin(elapsed * 3.1));
    }
  }
  for (let i = 0; i < flameMeshes.length; i++) {
    const fm = flameMeshes[i];
    fm.scale.y = (0.92 + 0.14 * Math.sin(elapsed * 12.0 + i * 2.1));
  }

  // Subtle fairy light shimmer
  for (let i = 0; i < fairyMeshes.length; i++) {
    fairyMeshes[i].emissiveIntensity = (i === 0 ? 3.2 : 3.0) * (0.90 + 0.12 * Math.sin(elapsed * 3.8 + i * 1.9));
  }

  // Live GPU Falling Snowflakes
  if (snowPoints.visible) {
    const pos = snowGeo.attributes.position.array;
    const count = snowGeo.drawRange.count;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      pos[idx + 0] += (snowVel[idx + 0] + Math.sin(elapsed * 0.9 + i) * 0.12) * dt;
      pos[idx + 1] += snowVel[idx + 1] * dt;
      pos[idx + 2] += snowVel[idx + 2] * dt;
      if (pos[idx + 1] < 0.05) {
        pos[idx + 1] = 13.8 + Math.random() * 1.5;
        pos[idx + 0] = (Math.random() - 0.5) * 34;
        pos[idx + 2] = (Math.random() - 0.5) * 34 + 3;
      }
      if (pos[idx + 0] > 18) pos[idx + 0] = -16;
    }
    snowGeo.attributes.position.needsUpdate = true;
  }

  // Live Animated Rising Chimney Smoke from (2.52, 6.08, -1.15)
  if (smokeGroup.visible) {
    for (const sp of smokePuffs) {
      sp.userData.phase = (sp.userData.phase + dt * sp.userData.speed) % 1.0;
      const p = sp.userData.phase;
      sp.position.set(
        2.52 + p * 2.4 + Math.sin(p * 5.0 + sp.userData.sway) * (0.18 + p * 0.25),
        6.05 + p * 4.8,
        -1.15 - p * 0.9 + Math.cos(p * 4.0 + sp.userData.sway) * 0.14
      );
      const sc = 0.55 + p * 2.1;
      sp.scale.set(sc, sc * 0.9, 1);
      sp.material.opacity = Math.sin(p * Math.PI) * 0.24;
    }
  }

  controls.update();
  composer.render();
}
animate();
