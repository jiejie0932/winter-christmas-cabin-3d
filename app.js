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

// 1. Renderer (Ultra-Smooth 60FPS tuned: smart HiDPI cap + hardware PCF shadows + zero-copy swapchain!)
const renderer = new THREE.WebGLRenderer({
  antialias: !isMobile,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.0 : 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
wrap.appendChild(renderer.domElement);

// 2. Scene & Atmospheric Winter Twilight Fog (bright velvety snow-night tone, never pitch black!)
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x122447);
scene.fog = new THREE.FogExp2(0x162b52, 0.0115);

// 3. Camera & Smooth OrbitControls (Wide, Balanced Postcard Hero Panorama — never too close!)
const initFov = window.innerWidth < window.innerHeight ? 60 : 45;
const camera = new THREE.PerspectiveCamera(initFov, window.innerWidth / window.innerHeight, 0.18, 360);
camera.position.set(-6.4, 5.2, 26.8);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(-1.10, 3.20, 1.50);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.screenSpacePanning = true;
controls.panSpeed = 1.15;
controls.rotateSpeed = 0.85;
controls.maxPolarAngle = Math.PI * 0.482; // Never clip below snow!
controls.minDistance = 0.72;
controls.maxDistance = 42.0;
controls.autoRotate = false;
controls.autoRotateSpeed = 0.55;
controls.update();

// 4. Post-Processing: Crisp Pin-Point Bloom (high threshold 1.35 = zero foggy indoor washout!)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
let baseBloomStrength = 0.14; // slider default 18%
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  baseBloomStrength,
  0.34,  // tight crisp sparkle, zero hazy cloud
  1.35   // high HDR threshold so white plates, card & Rem's apron NEVER bloom!
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// =====================================================================
// 5. Seamless 360° Camera-Locked Starry Sky Dome + Optional Nordic Aurora
// =====================================================================
const skyUniforms = {
  uTime: { value: 0 },
  uTopColor: { value: new THREE.Color(0x07132e) },
  uMidColor: { value: new THREE.Color(0x132b59) },
  uHorizonColor: { value: new THREE.Color(0x28497d) },
  uAuroraStrength: { value: 0.0 },
};

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: skyUniforms,
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uTopColor;
    uniform vec3 uMidColor;
    uniform vec3 uHorizonColor;
    uniform float uAuroraStrength;
    varying vec3 vDir;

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
      vec3 dir = normalize(vDir);
      float h = clamp(dir.y, 0.0, 1.0);
      vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.30, h));
      col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));
      // Soft below-horizon winter snow-mist tint so zero black seam ever shows!
      if (dir.y < 0.0) {
        col = mix(uHorizonColor, uHorizonColor * 0.65, clamp(-dir.y * 3.0, 0.0, 1.0));
      }

      // Crisp 360-deg twinkling winter stars in upper sky (spherical projection = zero box seams!)
      if (h > 0.05) {
        float az = atan(dir.z, dir.x);
        float el = asin(clamp(dir.y, -1.0, 1.0));
        vec2 starUV = vec2(az * 24.0, el * 46.0);
        vec2 cell = floor(starUV);
        vec2 gv = fract(starUV) - 0.5;
        float rnd = hash(cell);
        if (rnd > 0.955) {
          float d = length(gv);
          float tw = 0.62 + 0.38 * sin(uTime * 2.2 + rnd * 50.0);
          float star = smoothstep(0.20, 0.02, d) * tw * smoothstep(0.05, 0.25, h);
          col += vec3(0.88, 0.94, 1.0) * star * 0.95;
        }
      }

      // Flowing Nordic Aurora Borealis ribbons (when Aurora mode active!)
      if (uAuroraStrength > 0.01 && h > 0.04) {
        vec2 p = dir.xz / (dir.y + 0.28);
        float wave1 = sin(p.x * 1.4 + uTime * 0.25 + noise(p * 1.2 + uTime * 0.08) * 3.2);
        float band1 = smoothstep(0.55, 0.0, abs(p.y + 0.9 + wave1 * 0.45));
        float curtains = 0.55 + 0.45 * noise(vec2(p.x * 4.5 + uTime * 0.15, p.y * 1.6));
        float mask = band1 * curtains * smoothstep(0.05, 0.24, h) * smoothstep(0.85, 0.30, h);
        vec3 aurCol = mix(vec3(0.14, 0.94, 0.64), vec3(0.46, 0.34, 0.98), smoothstep(0.22, 0.55, h));
        col += aurCol * mask * uAuroraStrength * 0.88;
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 48, 28), skyMat);
skyDome.frustumCulled = false;
skyDome.renderOrder = -20;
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

// Personalized High-DPI Carved Wooden Nameplate & Station Signboard ("饥饿状态的食物")
// Note: Blender glTF exports planes with v=0 at top, so flipY = false keeps Chinese text 100% upright!
function makeCabinNameplateTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');

  // Rich carved walnut wood backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#3a1b0b');
  bg.addColorStop(0.5, '#2b1307');
  bg.addColorStop(1, '#200d04');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle horizontal wood grain lines
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = `rgba(255, 190, 120, ${0.02 + Math.sin(y * 0.25) * 0.015})`;
    ctx.fillRect(0, y, 1024, 1.5);
  }

  // Double antique gold border + corner brass rivets
  ctx.strokeStyle = '#e8b959';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.strokeStyle = 'rgba(255, 224, 148, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(28, 28, 968, 200);
  [[38, 38], [986, 38], [38, 218], [986, 218]].forEach(([rx, ry]) => {
    ctx.beginPath();
    ctx.arc(rx, ry, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#f6cc70';
    ctx.fill();
  });

  // Main golden Chinese calligraphy title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255, 178, 56, 0.85)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 92px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", serif';
  ctx.fillText('饥饿状态的食物', 512, 114);

  // Warm Christmas subtitle
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#f5c26b';
  ctx.font = '600 28px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText('★  温暖冬夜圣诞小屋 · MERRY CHRISTMAS  ★', 512, 196);

  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function makeStationSignTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');

  // Vintage North Pole Express crimson enamel sign
  const bg = ctx.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#6b0f16');
  bg.addColorStop(0.5, '#8a141d');
  bg.addColorStop(1, '#580b11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#f2c972';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.strokeStyle = 'rgba(255, 232, 178, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(28, 28, 968, 200);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255, 200, 90, 0.7)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#fff3d0';
  ctx.font = 'bold 82px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText('饥饿状态的食物 站', 512, 110);

  ctx.shadowBlur = 6;
  ctx.fillStyle = '#ffd584';
  ctx.font = '700 30px Georgia, "Microsoft YaHei", serif';
  ctx.fillText('🚂  NORTH POLE EXPRESS · 极地特快停靠站  🚂', 512, 194);

  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

const cabinPlaqueTex = makeCabinNameplateTexture();
const stationPlaqueTex = makeStationSignTexture();

// Dynamic 3D Tabletop Greeting Card Canvas (Live repaints "To: <GuestName>" on the 3D table card!)
const tableCardCanvas = document.createElement('canvas');
tableCardCanvas.width = 512;
tableCardCanvas.height = 360;
const tableCardTex = new THREE.CanvasTexture(tableCardCanvas);
tableCardTex.flipY = false;
tableCardTex.colorSpace = THREE.SRGBColorSpace;
tableCardTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

// Bespoke Luxury Greeting Card Copy Generator — Every different guest name receives a unique, deeply crafted Christmas letter!
function hashGuestName(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const BESPOKE_CARDS = [
  {
    code: 'NORTH POLE EXPRESS · LETTER NO.01',
    stamp: '岁岁平安',
    subtitle: '雪落松枝，炉火正好，今夜为你留盏暖灯',
    paragraphs: (n) => [
      `亲爱的 <strong>${n}</strong>，当你踏着门前吱呀作响的积雪推开木门时，壁炉里的橡木柴恰好迸出一串暖金色的火星。这一整年的风霜与奔波，就先轻轻掸落在门廊的圣诞花环外吧。`,
      `橡木餐桌上已经为你温好了刚拉好花的<strong>热拿铁</strong>、烤得外酥里嫩的<strong>金黄圣诞火鸡</strong>，还有盘里那颗亮晶晶的<strong>平安夜红苹果</strong>；连屋里的蕾姆都捧着热可可，等着对你道一声甜甜的圣诞快乐。`,
      `窗外「饥饿状态的食物 站」的极地特快正载着星光与钟声绕过雪林。愿新的一年，你走过的每一段路都有灯火相迎，三餐温热，四季明朗，岁岁皆平安。`,
    ],
  },
  {
    code: 'WINTER WOODS SANCTUARY · LETTER NO.02',
    stamp: '烟火长明',
    subtitle: '一壶热茶一锅暖汤，敬你这一年所有的坚持',
    paragraphs: (n) => [
      `见字如晤，<strong>${n}</strong>！屋外满月正高悬在松林之上，圣诞老人的驯鹿雪橇刚从云端掠过，把今晚最温柔的一捧星雪洒在了这座林中小屋的屋檐上。`,
      `厨房里森西刚把那锅咕嘟冒泡的<strong>迷宫饭暖冬浓汤</strong>端上桌，热气混着肉桂、烤苹果和巧克力树根蛋糕的香气漫满整间木屋——记住冒险者的铁律：无论走多远，都要先好好吃顿热饭呀！`,
      `愿 <strong>${n}</strong> 在即将翻开的新岁里，永远保有对生活的好奇与热望，胃里暖烘烘，心里亮堂堂，所有微小的心愿都能像树梢星光一样稳稳落地。`,
    ],
  },
  {
    code: 'STARLIGHT CABIN · LETTER NO.03',
    stamp: '星雪相逢',
    subtitle: '极地特快准点靠站，专程捎来冬夜最甜的祝福',
    paragraphs: (n) => [
      `亲爱的 <strong>${n}</strong>，欢迎登上今夜驶向雪林深处的极地特快！听见列车鸣笛和门廊圣诞袜里叮当轻响了吗？那是整个雪夜都在欢迎你的到来。`,
      `为你留好了落地窗边视野最好的木椅：抬头能看见 9 米高的巨型圣诞树挂满大家的心愿，转头就能尝到刚切开的<strong>圣诞格子派与热红酒</strong>，后院月光冰湖上的小企鹅也在为你转圈庆祝呢。`,
      `愿你在往后的日子里，既有乘风破浪的勇气，也有随时推门歇脚的港湾。祝 <strong>${n}</strong> 圣诞快乐，眼里有星辰，手里有糖果，身边常有温柔相伴！`,
    ],
  },
  {
    code: 'MIDDLE-EARTH HEARTH · LETTER NO.04',
    stamp: '奇旅常暖',
    subtitle: '从袋底洞到雪林木屋，英雄也需要一顿圣诞大餐',
    paragraphs: (n) => [
      `致远道而来的旅人 <strong>${n}</strong>：连甘道夫都把泛着星光的巫师杖暂靠在壁炉旁，因为今晚没有什么比与你共度平安夜更重要的奇遇了。`,
      `壁炉架上的至尊魔戒在暖火里闪着微光，精灵短剑静静守着门窗，而餐桌上只有<strong>冒着白气的热咖啡、平安果和满桌佳肴</strong>——在这里不需要背负任何重担，只需要放松享受温暖与美味。`,
      `愿 <strong>${n}</strong> 接下来的每一次出发都顺遂如风，每一次归来都有热汤与拥抱等候。圣诞快乐，愿幸运与惊喜一路追随着你！`,
    ],
  },
  {
    code: 'MOONLIT PINE VALLEY · LETTER NO.05',
    stamp: '喜乐长安',
    subtitle: '风雪再大，总有一处暖金色的屋檐为你亮着',
    paragraphs: (n) => [
      `你好呀，<strong>${n}</strong>！很高兴在这个飘着细雪的平安夜，能把这座藏在云杉林里的暖金小屋分享给你。`,
      `门廊编织篮里的<strong>红苹果</strong>刚系上金丝带，屋内餐桌上的<strong>姜饼小人、树根蛋糕与现煮咖啡</strong>还带着刚出炉的温度。吃完记得去门外 9 米高的圣诞树下挂一枚写着你名字的心愿牌哦！`,
      `不必急着赶路，今晚就把时间交给炉火、雪花和悠扬的圣诞钢琴曲吧。祝 <strong>${n}</strong> 平安喜乐，万事顺心，每天都能被温柔的好消息轻轻叩门。`,
    ],
  },
  {
    code: 'AURORA SNOWFLAKE · LETTER NO.06',
    stamp: '万事胜意',
    subtitle: '把一整年的温柔折进信笺，封上火漆递给你',
    paragraphs: (n) => [
      `亲爱的 <strong>${n}</strong>，当你拆开这枚鹿角火漆印的时候，小屋里的圣诞八音盒也恰好奏响了最轻快的一段旋律。`,
      `这一年你辛苦啦！不管是闪闪发光的高光时刻，还是默默咬牙走过的寻常日子，都值得在今晚用一杯<strong>热气腾腾的拉花咖啡</strong>和一顿丰盛的圣诞烤火鸡好好犒劳自己。`,
      `愿 <strong>${n}</strong> 新的一年像窗外漫天星雪一样自由清澈，烦恼随炉烟消散，好运像雪橇上的礼物一样装得满满当当，圣诞快乐！`,
    ],
  },
  {
    code: 'CANDLELIGHT EVE · LETTER NO.07',
    stamp: '温暖如初',
    subtitle: '雪夜漫长，但屋里的咖啡香和笑声永远滚烫',
    paragraphs: (n) => [
      `<strong>${n}</strong>，平安夜快乐！门外的胖雪人和驯鹿早就翘首以盼，一见到你走近，连树梢的彩灯都忍不住亮了几分。`,
      `屋里的橡木桌摆好了<strong>平安果、热咖啡与金黄大餐</strong>，后院的篝火正噼啪作响，连月光冰湖里戴红围巾的小企鹅也在等你去给它鼓掌。希望这座小屋里的每一处小惊喜，都能让你会心一笑。`,
      `愿时光温柔以待 <strong>${n}</strong>，愿你珍爱的人皆平安健康，愿你想去的地方终将抵达，永远保持这份炽热与自在！`,
    ],
  },
  {
    code: 'FROSTBELL POST · LETTER NO.08',
    stamp: '星河满载',
    subtitle: '铃声清脆，愿你收下这份只属于你的圣诞浪漫',
    paragraphs: (n) => [
      `致独一无二的 <strong>${n}</strong>：极地特快刚刚鸣笛穿过雪谷，把这封贴着北极邮戳的暖金色信笺稳稳放到了橡木餐桌上。`,
      `今晚的小屋为你点亮了所有星灯：推开门有<strong>蕾姆的甜美问候</strong>，坐下有<strong>香浓咖啡与满桌圣诞美食</strong>，抬头还能望见满月前飞驰的圣诞老人雪橇与漫天烟花。`,
      `愿 <strong>${n}</strong> 在新的一年里，灵感如雪花般轻盈涌来，生活如炉火般炽热明亮，永远被爱意、美食与好风景环绕。Merry Christmas!`,
    ],
  },
];

const HOST_SPECIAL_CARD = {
  code: 'CABIN MASTER EDITION · 屋主私藏版',
  stamp: '屋主大吉',
  subtitle: '欢迎回家，这座冬日雪林圣诞世界的主人',
  paragraphs: (n) => [
    `欢迎回到你亲手打造的冬日圣诞世界，<strong>${n}</strong>！从第一块原木墙、落地窗、极地特快铁轨，到屋里的蕾姆、迷宫饭浓汤、魔戒彩蛋和后院冰湖的 Tripo 4K 滑冰小企鹅，每一束暖光都刻着你的热爱。`,
    `今晚换你坐下来当主角吧：门廊挂满圣诞袜与红苹果，壁炉火光正暖，热咖啡和烤火鸡管饱，月光下的圣诞老人雪橇和 9 米圣诞树心愿墙都在为你闪烁。`,
    `愿 <strong>${n}</strong> 新的一年灵感爆棚、创作自由、永远吃得开心、玩得尽兴！愿所有推门而入的朋友，都能在这座小屋里感受到你留下的温暖。`,
  ],
};

function getBespokeCardForGuest(name) {
  const clean = (name || '亲爱的朋友').trim() || '亲爱的朋友';
  if (clean.includes('饥饿状态') || clean === '饥饿状态的食物') {
    return HOST_SPECIAL_CARD;
  }
  const idx = hashGuestName(clean) % BESPOKE_CARDS.length;
  return BESPOKE_CARDS[idx];
}

function paintTableGreetingCard(name) {
  const displayName = (name || '亲爱的朋友').trim() || '亲爱的朋友';
  const cardData = getBespokeCardForGuest(displayName);
  const ctx = tableCardCanvas.getContext('2d');
  // Warm cream cotton-parchment stationery
  const bg = ctx.createLinearGradient(0, 0, 512, 360);
  bg.addColorStop(0, '#fffdf6');
  bg.addColorStop(0.55, '#faf0dc');
  bg.addColorStop(1, '#f0dec0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 360);

  // Festive crimson + antique-gold double filigree border
  ctx.strokeStyle = '#961922';
  ctx.lineWidth = 9;
  ctx.strokeRect(14, 14, 484, 332);
  ctx.strokeStyle = '#d49a38';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(26, 26, 460, 308);

  // Painted holly & berry ornament at top center + corner gold stars
  ctx.fillStyle = '#1f6c36';
  ctx.beginPath(); ctx.ellipse(240, 44, 14, 6, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(272, 44, 14, 6, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c81c24';
  ctx.beginPath(); ctx.arc(256, 46, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(248, 50, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(264, 50, 4.2, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#d49a38';
  ctx.font = '22px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [[44, 46], [468, 46], [44, 314], [468, 314]].forEach(([x, y]) => ctx.fillText('✦', x, y));

  // Italic script header & dynamic calligraphic recipient name!
  ctx.fillStyle = '#961922';
  ctx.font = 'italic bold 28px Georgia, serif';
  ctx.fillText('Merry Christmas', 256, 86);

  ctx.fillStyle = '#6b3c1b';
  ctx.font = '600 20px "STKaiti", "KaiTi", "Songti SC", serif';
  ctx.fillText('致  亲爱的', 256, 134);

  const fontSize = displayName.length > 8 ? 38 : (displayName.length > 5 ? 48 : 58);
  ctx.fillStyle = '#85141c';
  ctx.font = `bold ${fontSize}px "STKaiti", "KaiTi", "Songti SC", serif`;
  ctx.fillText(displayName, 256, 194);

  // Crimson bespoke blessing stamp box on right
  ctx.strokeStyle = '#a41c24';
  ctx.lineWidth = 2;
  ctx.strokeRect(374, 114, 92, 30);
  ctx.fillStyle = '#a41c24';
  ctx.font = 'bold 16px "STKaiti", "KaiTi", serif';
  ctx.fillText(cardData.stamp, 420, 130);

  // Gold divider & wax-seal invitation
  ctx.strokeStyle = '#d49a38';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(108, 246);
  ctx.lineTo(404, 246);
  ctx.stroke();

  ctx.fillStyle = '#7c4820';
  ctx.font = '600 19px "STKaiti", "KaiTi", "Microsoft YaHei", serif';
  ctx.fillText('🦌 点击拆开火漆 · 阅览你的专属圣诞信笺', 256, 286);

  tableCardTex.needsUpdate = true;
}

// Woven Nordic Fair-Isle Christmas Rug Canvas Texture
function makeNordicRugTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c1218';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle woven fiber grain
  for (let y = 0; y < 512; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,220,180,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y, 512, 2);
  }
  // Forest-green & cream double border
  ctx.strokeStyle = '#1b4728';
  ctx.lineWidth = 26;
  ctx.strokeRect(24, 24, 464, 464);
  ctx.strokeStyle = '#e7cfa0';
  ctx.lineWidth = 6;
  ctx.strokeRect(46, 46, 420, 420);
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 3;
  ctx.strokeRect(62, 62, 388, 388);
  // Scandinavian diamond & snowflake motifs
  ctx.fillStyle = '#f3dfc0';
  ctx.font = '32px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let gx = 104; gx <= 408; gx += 76) {
    for (let gy = 104; gy <= 408; gy += 76) {
      ctx.fillText((gx + gy) % 152 === 0 ? '❄' : '❖', gx, gy);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Cozy Framed Winter Oil Painting above the Fireplace Mantel
function makeWinterPaintingTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 340;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 240);
  sky.addColorStop(0, '#0a1836');
  sky.addColorStop(0.65, '#1e3c68');
  sky.addColorStop(1, '#4a6085');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 340);
  // Crescent moon & stars
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(385, 76, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#12264a';
  ctx.beginPath(); ctx.arc(395, 70, 22, 0, Math.PI * 2); ctx.fill();
  // Snowy mountains
  ctx.fillStyle = '#9bb6d6';
  ctx.beginPath(); ctx.moveTo(0, 230); ctx.lineTo(140, 110); ctx.lineTo(285, 225); ctx.lineTo(410, 130); ctx.lineTo(512, 220); ctx.lineTo(512, 340); ctx.lineTo(0, 340); ctx.fill();
  // Snow meadow & warm glowing little pine cabin
  ctx.fillStyle = '#dce8f6';
  ctx.fillRect(0, 228, 512, 112);
  ctx.fillStyle = '#4a2612';
  ctx.fillRect(210, 198, 86, 52);
  ctx.fillStyle = '#f2f7ff';
  ctx.beginPath(); ctx.moveTo(195, 200); ctx.lineTo(253, 162); ctx.lineTo(311, 200); ctx.fill();
  ctx.fillStyle = '#ffbe48';
  ctx.fillRect(228, 214, 20, 20);
  ctx.fillRect(260, 214, 20, 20);
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const nordicRugTex = makeNordicRugTexture();
const winterPaintingTex = makeWinterPaintingTexture();

// Dynamic Guest Name State (reads ?to=Name from URL or localStorage!)
const urlGuest = new URLSearchParams(window.location.search).get('to');
let guestName = (urlGuest || localStorage.getItem('christmas_cabin_guest') || '亲爱的朋友').trim() || '亲爱的朋友';

function applyGuestName(newName, persist = true) {
  guestName = (newName || '亲爱的朋友').trim() || '亲爱的朋友';
  if (persist) {
    try { localStorage.setItem('christmas_cabin_guest', guestName); } catch {}
  }
  const cardData = getBespokeCardForGuest(guestName);
  const hudEl = document.getElementById('hud-guest-name');
  const envEl = document.getElementById('env-guest-name');
  const cardTitleEl = document.getElementById('card-guest-name');
  const kickerEl = document.getElementById('card-kicker-text');
  const stampEl = document.getElementById('card-stamp-text');
  const subEl = document.getElementById('card-letter-subtitle');
  const bodyEl = document.getElementById('card-letter-body');
  const wishNameEl = document.getElementById('wish-name-input');
  if (hudEl) hudEl.textContent = guestName;
  if (envEl) envEl.textContent = guestName;
  if (cardTitleEl) cardTitleEl.textContent = guestName;
  if (kickerEl) kickerEl.textContent = cardData.code;
  if (stampEl) stampEl.textContent = cardData.stamp;
  if (subEl) subEl.textContent = cardData.subtitle;
  if (bodyEl) {
    bodyEl.innerHTML = cardData.paragraphs(guestName.replace(/[<>&"]/g, '')).map((p) => `<p>${p}</p>`).join('');
  }
  if (wishNameEl && !wishNameEl.value.trim()) {
    wishNameEl.value = guestName === '亲爱的朋友' ? '' : guestName;
  }
  paintTableGreetingCard(guestName);
}
applyGuestName(guestName, Boolean(urlGuest));

// =====================================================================
// 6B. Studio Christmas MP3 Playlist + Crackling Fireplace Ambience + SFX!
// =====================================================================
const CHRISTMAS_TRACKS = [
  { title: '祝你圣诞快乐 · 管弦乐', src: './audio/we_wish_you.mp3' },
  { title: '铃儿响叮当 · 钢片琴',   src: './audio/jingle_bells_calm.mp3' },
  { title: '圣善夜 · 暖冬交响',     src: './audio/oh_holy_night.mp3' },
  { title: '平安夜 · 暖冬钢琴',     src: './audio/silent_night.mp3' },
  { title: '装饰大厅 · 欢快弦乐',   src: './audio/deck_the_halls.mp3' },
  { title: '天使高声唱 · 圣诞钟声', src: './audio/angels_we_have_heard.mp3' },
  { title: '糖梅仙子之舞 · 交响',   src: './audio/sugar_plum_fairy.mp3' },
];

class ChristmasSoundEngine {
  constructor() {
    this.ctx = null;
    this.bgmPlaying = false;
    this.trackIdx = 0;
    this.volume = 0.78;
    this.fireAmbEnabled = true;
    this.fireGain = null;
    this.fireStarted = false;

    this.audio = new Audio();
    // Slimming: don't download the multi-MB first track on page load.
    // The src is only set when playback actually starts (first tap / play).
    this.audio.preload = 'none';
    this.audio.volume = this.volume;
    this.audio.addEventListener('ended', () => {
      if (this.bgmPlaying) this.nextTrack(true);
    });
  }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && this.ctx.state === 'running' && this.fireAmbEnabled && !this.fireStarted) {
      this._initFireplaceAmbience();
    }
    return this.ctx;
  }
  _initFireplaceAmbience() {
    if (!this.ctx || this.fireStarted) return;
    this.fireStarted = true;
    const ctx = this.ctx;
    // Create warm looping 4-second hearth crackle buffer (soft brown rumble + organic wood pops)
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buf = ctx.createBuffer(1, length, sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.025 * white) / 1.025;
      let s = last * 1.4;
      // Sparse gentle oak ember crackle pops
      if (Math.random() < 0.00055) {
        s += (Math.random() * 2 - 1) * 0.55;
      }
      data[i] = Math.max(-1, Math.min(1, s));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 680;
    const gain = ctx.createGain();
    gain.gain.value = this.fireAmbEnabled ? 0.06 : 0.0;
    src.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.fireGain = gain;
  }
  updateFireplaceProximity(isInside) {
    if (!this.fireGain || !this.ctx) return;
    const target = this.fireAmbEnabled ? (isInside ? 0.14 : 0.035) * this.volume : 0.0;
    this.fireGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
  }
  toggleFireplaceAmbience() {
    this.fireAmbEnabled = !this.fireAmbEnabled;
    this.ensure();
    if (this.fireGain && this.ctx) {
      this.fireGain.gain.setTargetAtTime(this.fireAmbEnabled ? 0.10 * this.volume : 0.0, this.ctx.currentTime, 0.2);
    }
    return this.fireAmbEnabled;
  }
  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    this.audio.volume = this.volume;
  }
  getCurrentTrack() {
    return CHRISTMAS_TRACKS[this.trackIdx];
  }
  ensureTrackSrc() {
    if (!this.audio.getAttribute('src')) {
      this.audio.preload = 'auto';
      this.audio.src = CHRISTMAS_TRACKS[this.trackIdx].src;
    }
  }
  loadTrack(idx, autoPlay = true) {
    this.trackIdx = ((idx % CHRISTMAS_TRACKS.length) + CHRISTMAS_TRACKS.length) % CHRISTMAS_TRACKS.length;
    this.audio.src = CHRISTMAS_TRACKS[this.trackIdx].src;
    this.audio.volume = this.volume;
    if (autoPlay) {
      this.bgmPlaying = true;
      this.audio.play().catch(() => {});
    }
    if (typeof syncMusicPlayerUi === 'function') syncMusicPlayerUi();
  }
  nextTrack(autoPlay = true) {
    this.loadTrack(this.trackIdx + 1, autoPlay);
  }
  prevTrack(autoPlay = true) {
    this.loadTrack(this.trackIdx - 1, autoPlay);
  }
  playBell(freq, dur = 0.6, vol = 0.085) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    overtone.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    overtone.frequency.setValueAtTime(freq * 2.0, now);
    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.18, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 1.65);
    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    overtone.start(now);
    osc.stop(now + dur * 1.7);
    overtone.stop(now + dur * 1.7);
  }
  playDoorCreak(opening) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(opening ? 135 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 245 : 118, now + 0.42);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.Q.value = 5.5;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.50);
  }
  playTrainWhistle() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Classic Polar Express 3-chime steam locomotive chord
    [587.33, 739.99, 880.0].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 0.985, now);
      osc.frequency.linearRampToValueAtTime(f, now + 0.14);
      osc.frequency.setValueAtTime(f, now + 0.85);
      osc.frequency.linearRampToValueAtTime(f * 0.96, now + 1.35);
      const v = idx === 0 ? 0.065 : 0.042;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(v, now + 0.12);
      gain.gain.setValueAtTime(v * 0.9, now + 0.88);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.48);
    });
  }
  playSparkle() {
    [783.99, 1046.5, 1318.5].forEach((f, i) => {
      setTimeout(() => this.playBell(f, 0.45, 0.055), i * 65);
    });
  }
  startMusicBox() {
    this.bgmPlaying = true;
    this.ensureTrackSrc();
    this.audio.volume = this.volume;
    this.audio.play().catch(() => {});
    this.ensure();
    return true;
  }
  stopMusicBox() {
    this.bgmPlaying = false;
    this.audio.pause();
    return false;
  }
  toggleMusicBox() {
    return this.bgmPlaying ? this.stopMusicBox() : this.startMusicBox();
  }
}
const sound = new ChristmasSoundEngine();
// Default ON intent, but the track file is only downloaded on the first
// click/tap (autoplay is blocked before a gesture anyway, so nothing is lost).
sound.bgmPlaying = true;
const unlockAudioOnce = () => {
  if (sound.bgmPlaying) {
    sound.ensure();
    if (sound.audio.paused) {
      sound.ensureTrackSrc();
      sound.audio.play().catch(() => {});
    }
  }
  if (!sound.audio.paused && sound.ctx && sound.ctx.state === 'running') {
    window.removeEventListener('pointerdown', unlockAudioOnce, true);
    window.removeEventListener('keydown', unlockAudioOnce, true);
  }
};
window.addEventListener('pointerdown', unlockAudioOnce, true);
window.addEventListener('keydown', unlockAudioOnce, true);

// Floating Toast Helper
const toastEl = document.getElementById('toast');
let toastTimer = null;
function showToast(msg, duration = 2600) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
}

// =====================================================================
// 7. Cinematic Cold-vs-Warm Christmas Lighting Rig (Bright Moonlit Snow Outdoors!)
// =====================================================================
const ambientFill = new THREE.AmbientLight(0x4b6ba3, 0.42);
scene.add(ambientFill);

const hemiLight = new THREE.HemisphereLight(0x7ea8ee, 0x2e3b56, 0.92);
scene.add(hemiLight);

// Cold silver-blue moonlight casting soft winter shadows (1024 shadow map = 2x faster GPU!)
const moonDirLight = new THREE.DirectionalLight(0x9bc4ff, 1.45);
moonDirLight.position.set(-14, 22, -16);
moonDirLight.castShadow = true;
const shadowRes = isMobile ? 512 : 1024;
moonDirLight.shadow.mapSize.set(shadowRes, shadowRes);
moonDirLight.shadow.camera.near = 2;
moonDirLight.shadow.camera.far = 65;
const d = 20;
moonDirLight.shadow.camera.left = -d;
moonDirLight.shadow.camera.right = d;
moonDirLight.shadow.camera.top = d;
moonDirLight.shadow.camera.bottom = -d;
moonDirLight.shadow.bias = -0.0008;
scene.add(moonDirLight);

// Interior & Exterior Warm Practical Lights — Balanced Cozy Intensity + Zero PointLight Cubemap Shadow Stutter!
const warmLights = {};
function addWarmPoint(key, color, intensity, distance, x, y, z) {
  const l = new THREE.PointLight(color, intensity, distance, 1.65);
  l.position.set(x, y, z);
  scene.add(l);
  warmLights[key] = { light: l, baseIntensity: intensity };
  return l;
}

// Cozy Balanced Interior Lights (streamlined from 5 -> 2 PointLights = ~45% faster PBR fragment shaders with identical cozy glow!)
addWarmPoint('fireplace',  0xff6a1a,  9.5, 10,  1.28, 1.05, -1.25);
addWarmPoint('chandelier', 0xffa64a,  9.2, 12,  0.15, 2.05, -0.05);
// Exterior Village Practical Lights (streamlined to 5 crisp high-impact village lights for silky 60FPS!)
addWarmPoint('porchLamp',  0xff9836, 11.5, 13,  0.35, 2.05,  2.42);
addWarmPoint('yardLamp',   0xffaa44, 15.0, 14,  2.55, 3.32,  6.45);
addWarmPoint('xtreeLow',   0xffb446, 18.0, 16, -5.45, 4.60,  2.35);
addWarmPoint('stationLamp',0xffa038, 10.0, 11, -10.85, 2.20,  7.75);

// Polar Express Grand Winding Scenic Valley Railway (~142m CatmullRomCurve3 Loop!)
const TRACK_CX = -0.5;
const TRACK_CZ =  1.2;
const TRACK_Y  = 0.28;
const RAILWAY_WAYPOINTS = [
  new THREE.Vector3( -9.2, 0.22,  9.2),  // Passing "饥饿状态的食物 站" (-10.85, 7.75)!
  new THREE.Vector3( -1.5, 0.22, 12.4),  // Front snowy meadow vista (visible right out the panoramic cabin windows!)
  new THREE.Vector3(  9.4, 0.22, 11.6),  // Sweeping curve past front-right snow pines
  new THREE.Vector3( 18.2, 0.22,  5.2),  // Wide scenic east pine valley
  new THREE.Vector3( 21.4, 0.22, -4.2),  // Far east mountain bend
  new THREE.Vector3( 14.8, 0.22, -13.8), // Winding past right snow woods
  new THREE.Vector3(  4.2, 0.22, -17.4), // Crossing behind Moonlit Backyard Skating Rink!
  new THREE.Vector3( -6.8, 0.22, -18.5), // Deep north pine forest bend behind Campfire!
  new THREE.Vector3(-17.8, 0.22, -11.2), // Wide west alpine bend
  new THREE.Vector3(-21.2, 0.22,  -0.6), // Far west pine valley
  new THREE.Vector3(-16.0, 0.22,   6.2), // Approaching "饥饿状态的食物 站"!
];
const railwayCurve = new THREE.CatmullRomCurve3(RAILWAY_WAYPOINTS, true, 'centripetal', 0.5);
const railwayLength = railwayCurve.getLength();
const railwaySamples = railwayCurve.getSpacedPoints(120);
function distToRailway(x, z) {
  let minD2 = Infinity;
  for (let i = 0; i < railwaySamples.length; i++) {
    const p = railwaySamples[i];
    const d2 = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

const TRAIN_CAR_DIST_M = [0.0, 2.95, 5.95, 9.45]; // Exact meter spacing along spline behind Locomotive!
let trainU = 0.06; // Start right in front of the cabin panoramic vista!
let trainRunning = true;
let followTrain = false;
const trainCars = [null, null, null, null];

// Hero Character Animation Refs & Timers (Chibi Rem, Reindeer, Snowman — quaternion-based so |rotY|>90° never flips!)
const _heroEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _heroDeltaQuat = new THREE.Quaternion();
let remRoot = null;
let remBaseY = 0.656;
const remBaseQuat = new THREE.Quaternion();
let remAnimTimer = 0;
let reindeerRoot = null;
let reindeerBaseY = 0.13;
const reindeerBaseQuat = new THREE.Quaternion();
let reindeerAnimTimer = 0;
let snowmanRoot = null;
let snowmanBaseY = 0.25;
const snowmanBaseQuat = new THREE.Quaternion();
let snowmanAnimTimer = 0;

// Authentic Energetic & Sweet Yuzusoft Japanese Anime Voice Player for Chibi Rem ("メリークリスマス、ご主人様！")
const remVoiceAudio = new Audio();
function playRemJapaneseVoice() {
  // Gently duck BGM for 3.0s while Rem speaks clearly!
  const origVol = sound.volume;
  sound.audio.volume = origVol * 0.22;
  setTimeout(() => { sound.audio.volume = sound.volume; }, 3100);

  remVoiceAudio.pause();
  remVoiceAudio.currentTime = 0;
  remVoiceAudio.src = './audio/rem_sweet_alt.wav?v=20261224b';
  remVoiceAudio.volume = 1.0;
  remVoiceAudio.play().catch(() => {
    remVoiceAudio.src = './audio/rem_merry_christmas.wav?v=20261224b';
    remVoiceAudio.play().catch(() => {});
  });
}

// Live Headlight SpotLight & Coach Glow Light that ride with the Polar Express!
const trainHeadlight = new THREE.SpotLight(0xffcb68, 34.0, 22.0, Math.PI * 0.23, 0.55, 1.45);
const trainHeadTarget = new THREE.Object3D();
scene.add(trainHeadlight);
scene.add(trainHeadTarget);
trainHeadlight.target = trainHeadTarget;

const trainCoachLight = new THREE.PointLight(0xffa038, 11.0, 11.0, 1.6);
scene.add(trainCoachLight);

// =====================================================================
// 8. Load Draco-Compressed Web GLB & Enhance Materials Live
// =====================================================================
const flameMeshes = [];
const fairyMeshes = [];
const treeFairyMats = [];
const clickableTargets = [];
const cutawayShellMeshes = [];
let cutawayEnabled = false;
let doorPivot = null;
let doorOpen = false;
let doorAngle = 0;
let treeLightMode = 0;
let steamBurstTimer = 0;
let greetingCardSeal = null;
let oneRingMat = null;
let stingBladeMat = null;
let staffCrystalMat = null;
let stingFlareTimer = 0;
let ringFlareTimer = 0;

const TREE_LIGHT_MODES = [
  { name: '暖金童话', colors: [0xffbe4a, 0xff9228, 0xffd578] },
  { name: '红绿圣诞', colors: [0xff2e36, 0x26e86c, 0xffc83d] },
  { name: '北极星光', colors: [0x66e6ff, 0x7affc8, 0xc79aff] },
];

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./vendor/three/examples/jsm/libs/draco/gltf/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

gltfLoader.load(
  './models/christmas_cabin_web.glb',
  (gltf) => {
    progressBar.style.width = '92%';
    progressText.textContent = '正在挂上「饥饿状态的食物」门牌并装配可推门…';

    const root = gltf.scene;
    const pinePrototypes = [];
    const originalPines = [];
    let sharedSnowMat = null;

    root.traverse((obj) => {
      const on = obj.name || '';

      // COLLECT ALL 78 AUTHENTIC SCULPTED BLENDER BOTANICAL PINE TREES (zero crude cone trees!)
      if ((on.startsWith('Botanical_Pine_') || on.startsWith('OuterTrack_Pine_')) && obj.position.lengthSq() > 1.0) {
        originalPines.push(obj);
        if (pinePrototypes.length < 4 && on.startsWith('Botanical_Pine_')) {
          pinePrototypes.push(obj);
        }
      }

      // Hide Blender Cycles volumetric mist domain cube (glTF turns Principled Volume into a giant opaque blue/white box!),
      // hide redundant flat un-rimmed Frozen_Forest_Pond (we have the much prettier snow-rimmed backyard skating rink!),
      // and hide old cramped circular railway & static Blender snow mesh!
      if (on === 'Winter_Volumetric_Mist_Domain' || on === 'Falling_Snowflakes' || on === 'Railway_Sleepers' || on === 'Railway_SteelRails' || on === 'Frozen_Forest_Pond') {
        obj.visible = false;
        return;
      }

      if (!obj.isMesh) return;

      // PRO CIRCULAR RADIAL TERRAIN SEAM-ELIMINATION:
      // Smoothly match Snowy_Forest_Terrain to our exact 220m circular snow basin using RADIAL distance R (NEVER a square!)
      // and dip its corners smoothly below the continuous 220m circular snow valley so ZERO square border can EVER exist!
      if (on === 'Snowy_Forest_Terrain' && obj.geometry && obj.geometry.attributes.position) {
        const posAttr = obj.geometry.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const vx = posAttr.getX(i);
          const vy = posAttr.getY(i);
          const vz = posAttr.getZ(i);
          const r = Math.hypot(vx, vz);
          const baseH = getCircularSnowHeight(vx, vz);
          // Inside R <= 22m keep subtle village snow sculpt (clamped flat in backyard & railway);
          // Between R = 22..30m smoothly transition into circular basin; beyond R > 30m tuck cleanly under the continuous circular floor!
          let yFinal;
          if (r < 22.0) {
            const gentleOriginal = Math.min(vy, 0.24);
            const inBackyard = vz < -2.4 && r < 12.5;
            yFinal = inBackyard ? 0.04 : Math.max(0.02, gentleOriginal * 0.65 + baseH * 0.35);
          } else if (r < 30.0) {
            const t = (r - 22.0) / 8.0;
            const sm = t * t * (3 - 2 * t);
            yFinal = (Math.min(vy, 0.24) * 0.5) * (1 - sm) + (baseH - 0.14) * sm;
          } else {
            yFinal = baseH - 0.28;
          }
          posAttr.setY(i, yFinal);
        }
        posAttr.needsUpdate = true;
        obj.geometry.computeVertexNormals();
      }

      // Register cabin exterior shell meshes for optional "🏠 透视屋内" Dollhouse Cutaway mode!
      if (on === 'cabin_log_walls' || on === 'cabin_roof_snow' || on === 'cabin_roof_timber' || on === 'Int_Ceiling_LoftFloor') {
        cutawayShellMeshes.push(obj);
      }

      // Only large architectural/tree/hero meshes cast moonlight shadows — cuts GPU shadow pass cost ~60%!
      const isSmallInteriorOrDecor = on.startsWith('Feast_') || on.startsWith('Int_Book_') || on.startsWith('BeamFairy_') ||
        on.startsWith('Giant_Orn') || on.startsWith('Giant_Fairy') || on.startsWith('Meshi_') || on.startsWith('LOTR_') ||
        on.startsWith('Table_GreetingCard') || on.startsWith('Int_Rug') || on.startsWith('CoffeeBar_') || on.startsWith('Wreath_');
      obj.castShadow = !isSmallInteriorOrDecor;
      obj.receiveShadow = true;

      // FIX RUG Z-FIGHTING FLICKER: separate floor -> gold border (+3mm) -> Nordic rug (+9mm) + polygonOffset!
      if (on === 'Int_Rug_Border') {
        obj.position.y += 0.003;
      } else if (on === 'Int_Rug_Nordic') {
        obj.position.y += 0.009;
      }

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const upgraded = mats.map((m) => {
        if (!m) return m;
        const nm = m.name || '';

        // 0. Personalized Nameplate & Station Signboard ("饥饿状态的食物")!
        if (nm.includes('Sign_Cabin_Nameplate') || on === 'Sign_Cabin_Face') {
          obj.castShadow = false;
          return new THREE.MeshStandardMaterial({
            map: cabinPlaqueTex,
            emissive: new THREE.Color(0xffdfa0),
            emissiveMap: cabinPlaqueTex,
            emissiveIntensity: 0.34,
            roughness: 0.38,
            metalness: 0.16,
            side: THREE.DoubleSide,
          });
        }
        if (nm.includes('Sign_Station_Nameplate') || on === 'Sign_Station_Face') {
          obj.castShadow = false;
          return new THREE.MeshStandardMaterial({
            map: stationPlaqueTex,
            emissive: new THREE.Color(0xffdca0),
            emissiveMap: stationPlaqueTex,
            emissiveIntensity: 0.32,
            roughness: 0.36,
            metalness: 0.14,
            side: THREE.DoubleSide,
          });
        }
        // Dynamic 3D Greeting Card sitting right on the Oak Dining Table (crisp non-glowing stationery!)
        if (nm.includes('Table_GreetingCard_Canvas') || on === 'Table_GreetingCard_Face') {
          obj.castShadow = false;
          return new THREE.MeshStandardMaterial({
            map: tableCardTex,
            emissive: new THREE.Color(0xfff0d4),
            emissiveMap: tableCardTex,
            emissiveIntensity: 0.05,
            roughness: 0.62,
            metalness: 0.02,
            side: THREE.DoubleSide,
          });
        }
        // Rich Scandinavian Nordic Rug (with polygonOffset to 100% guarantee ZERO Z-fighting!)
        if (nm.includes('Int_NordicRug_Canvas') || on === 'Int_Rug_Nordic') {
          return new THREE.MeshStandardMaterial({
            map: nordicRugTex,
            roughness: 0.92,
            metalness: 0.0,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          });
        }
        if (nm.includes('Int_WinterPainting_Canvas') || on === 'WallArt_Canvas') {
          return new THREE.MeshStandardMaterial({
            map: winterPaintingTex,
            emissive: new THREE.Color(0xdde8ff),
            emissiveMap: winterPaintingTex,
            emissiveIntensity: 0.22,
            roughness: 0.46,
            side: THREE.DoubleSide,
          });
        }
        // Crystal-Clear Wine Goblets & Glass Fruit Bowl!
        if (nm.includes('Int_CrystalGlass')) {
          obj.castShadow = false;
          return new THREE.MeshPhysicalMaterial({
            color: 0xeef8ff,
            transparent: true,
            opacity: 0.30,
            roughness: 0.05,
            metalness: 0.05,
            clearcoat: 1.0,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
        }

        // 1. Crystal-Clear Transparent Floor-to-Ceiling Architectural & Door Glass!
        if (nm.includes('Cabin_ClearGlass') || on.toLowerCase().includes('window_glass') || on.toLowerCase().includes('door_glass')) {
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
          if (nm.includes('Cabin_LogWood') || nm.includes('Cabin_PorchWood') || nm.includes('Cabin_TrimWood') || nm.includes('Cabin_RoofTimber') || nm.includes('Int_OakTable') || nm.includes('Int_WalnutDark')) {
            m.map = woodTex;
            m.bumpMap = woodTex;
            m.bumpScale = nm.includes('Int_OakTable') ? 0.018 : 0.035;
            m.roughness = nm.includes('Int_OakTable') ? 0.36 : 0.72;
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
            m.roughness = 0.52;
            m.needsUpdate = true;
            if (!sharedSnowMat) sharedSnowMat = m;
          }
        } else {
          // Tripo H3.5 4K Delighted PBR meshes (Rem, Reindeer, Snowman): preserve full color/normal/ORM fidelity!
          if (nm.startsWith('tripo_material_') || on.startsWith('HERO_CHIBI_REM') || on.startsWith('tripo_node_')) {
            return new THREE.MeshStandardMaterial({
              name: nm,
              map: m.map,
              normalMap: m.normalMap || null,
              roughnessMap: m.roughnessMap || null,
              metalnessMap: m.metalnessMap || null,
              roughness: m.roughnessMap ? 0.92 : 0.68,
              metalness: m.metalnessMap ? 0.85 : 0.05,
              envMapIntensity: 0.78,
              side: THREE.DoubleSide,
            });
          }
          m.roughness = Math.max(0.45, m.roughness ?? 0.75);
          m.needsUpdate = true;
        }

        // 4. Boost Emissive Christmas Glows (refined for crisp warmth without indoor fog!)
        if (nm.includes('Fairy_Bulb') || nm.includes('Star_Topper')) {
          m.emissive = new THREE.Color(nm.includes('Warm') ? 0xff9228 : 0xffbe4a);
          m.emissiveIntensity = nm.includes('Star') ? 2.4 : 1.55;
          obj.castShadow = false;
          fairyMeshes.push(m);
          if (on.includes('Giant_Tree') || on.includes('Giant_Fairy') || nm.includes('Fairy_Bulb')) {
            if (!treeFairyMats.includes(m)) treeFairyMats.push(m);
          }
        } else if (nm.includes('GreetingCard_Envelope')) {
          m.emissive = new THREE.Color(0xb81a1a);
          m.emissiveIntensity = 0.10;
        } else if (nm.includes('GreetingCard_GoldSeal')) {
          m.emissive = new THREE.Color(0xffc948);
          m.emissiveIntensity = 0.85;
          greetingCardSeal = m;
        } else if (nm.includes('LOTR_OneRing_Gold')) {
          m.emissive = new THREE.Color(0xff6b08);
          m.emissiveIntensity = 0.95;
          oneRingMat = m;
        } else if (nm.includes('LOTR_Sting_Mithril')) {
          m.emissive = new THREE.Color(0x3caeff);
          m.emissiveIntensity = 0.55;
          stingBladeMat = m;
        } else if (nm.includes('LOTR_StaffCrystal')) {
          m.emissive = new THREE.Color(0xcce8ff);
          m.emissiveIntensity = 1.65;
          staffCrystalMat = m;
          obj.castShadow = false;
        } else if (nm.includes('Meshi_DragonStew')) {
          m.emissive = new THREE.Color(0x8a2406);
          m.emissiveIntensity = 0.18;
        } else if (nm.includes('Cabin_LanternGlow')) {
          m.emissive = new THREE.Color(0xffb446);
          m.emissiveIntensity = 1.75;
          obj.castShadow = false;
        } else if (nm.includes('Fireplace_Flame') || nm.includes('Fireplace_Ember')) {
          m.emissive = new THREE.Color(nm.includes('Yellow') ? 0xffd25a : 0xff6210);
          m.emissiveIntensity = nm.includes('Ember') ? 1.25 : 1.70;
          obj.castShadow = false;
          if (nm.includes('Flame')) flameMeshes.push(obj);
        } else if (nm.includes('Interior_LampShadeGlow')) {
          m.emissive = new THREE.Color(0xffaa44);
          m.emissiveIntensity = 0.72;
        } else if (nm.includes('Interior_EdisonBulb')) {
          m.emissive = new THREE.Color(0xffb84a);
          m.emissiveIntensity = 1.35;
        } else if (nm.includes('Train_WarmGlow')) {
          m.emissive = new THREE.Color(0xffb848);
          m.emissiveIntensity = 1.85;
          obj.castShadow = false;
        } else if (nm.includes('Frozen_Pond_Ice')) {
          return new THREE.MeshPhysicalMaterial({
            color: 0x2a486e,
            roughness: 0.04,
            metalness: 0.22,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
            reflectivity: 1.0,
          });
        } else if (nm.includes('Winter_Moon_Glow')) {
          m.emissive = new THREE.Color(0xeef5ff);
          m.emissiveIntensity = 2.4;
          obj.castShadow = false;
        }

        return m;
      });

      obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];

      // Tag lightweight interactive 3D Easter Egg targets (skip 42K-poly Rem mesh -> use 12-tri proxy below for zero mouse stutter!)
      if (on.startsWith('cabin_door_') || on.startsWith('Door_Christmas_Wreath') || on.startsWith('Wreath_')) {
        obj.userData.interact = 'door';
        clickableTargets.push(obj);
      } else if (on.startsWith('Sign_Cabin_') || on.startsWith('Sign_Station_')) {
        obj.userData.interact = 'plaque';
        clickableTargets.push(obj);
      } else if (on.startsWith('Table_GreetingCard') || on.startsWith('Int_GreetingCard')) {
        obj.userData.interact = 'card';
        clickableTargets.push(obj);
      } else if (on.startsWith('Meshi_')) {
        obj.userData.interact = 'meshi';
        clickableTargets.push(obj);
      } else if (on.startsWith('LOTR_OneRing') || on.startsWith('LOTR_Ring')) {
        obj.userData.interact = 'ring';
        clickableTargets.push(obj);
      } else if (on.startsWith('LOTR_Sting')) {
        obj.userData.interact = 'sting';
        clickableTargets.push(obj);
      } else if (on.startsWith('LOTR_Staff') || on.startsWith('LOTR_Gandalf')) {
        obj.userData.interact = 'staff';
        clickableTargets.push(obj);
      } else if (on.startsWith('LOTR_RedBook')) {
        obj.userData.interact = 'redbook';
        clickableTargets.push(obj);
      } else if (on.startsWith('Feast_Coffee') || on.startsWith('Feast_Kettle') || on.startsWith('CoffeeBar_')) {
        obj.userData.interact = 'coffee';
        clickableTargets.push(obj);
      } else if (on.startsWith('Feast_')) {
        obj.userData.interact = 'feast';
        clickableTargets.push(obj);
      } else if (on.includes('Fireplace_Flame') || on.includes('Fireplace_Ember') || on.includes('Fireplace_Log')) {
        obj.userData.interact = 'fireplace';
        clickableTargets.push(obj);
      } else if (on.startsWith('Giant_Tree') || on.startsWith('Giant_Star')) {
        obj.userData.interact = 'tree';
        clickableTargets.push(obj);
      } else if (on === 'Winter_Full_Moon') {
        obj.userData.interact = 'firework';
        clickableTargets.push(obj);
      }
    });

    // Grab Hero Character Roots (Chibi Rem, Reindeer, Snowman) + Lightweight 12-tri Hit Proxies!
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    remRoot = root.getObjectByName('HERO_CHIBI_REM_ROOT');
    if (remRoot) {
      remBaseY = remRoot.position.y;
      remBaseQuat.copy(remRoot.quaternion);
    }
    const remHitBox = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.12, 0.58), hitMat);
    remHitBox.position.set(-0.34, 1.20, -0.54);
    remHitBox.userData.interact = 'rem';
    scene.add(remHitBox);
    clickableTargets.push(remHitBox);

    reindeerRoot = root.getObjectByName('TRIPO_Reindeer_Root');
    if (reindeerRoot) {
      reindeerBaseY = reindeerRoot.position.y;
      reindeerBaseQuat.copy(reindeerRoot.quaternion);
      const deerHit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 1.8), hitMat);
      deerHit.position.set(0, 1.05, 0);
      deerHit.userData.interact = 'reindeer';
      reindeerRoot.add(deerHit);
      clickableTargets.push(deerHit);
    }

    snowmanRoot = root.getObjectByName('TRIPO_Snowman_Root');
    if (snowmanRoot) {
      snowmanBaseY = snowmanRoot.position.y;
      snowmanBaseQuat.copy(snowmanRoot.quaternion);
      const snowHit = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, 1.15), hitMat);
      snowHit.position.set(0, 0.92, 0);
      snowHit.userData.interact = 'snowman';
      snowmanRoot.add(snowHit);
      clickableTargets.push(snowHit);
    }

    // Grab Openable Cabin Front Door Hinge Pivot!
    doorPivot = root.getObjectByName('CABIN_DOOR_PIVOT');

    // Align Train Station Pavilion ("饥饿状态的食物 站") MATHEMATICALLY BESIDE the 142m railway curve (ZERO track clipping!)
    // Local +Z is the open boarding platform & glowing station sign; place 2.55m inward from the rail centerline facing the passing train!
    const trainStationNode = root.getObjectByName('Train_Station_Root');
    if (trainStationNode) {
      const uSt = 0.015;
      const stPt = railwayCurve.getPointAt(uSt);
      const stTan = railwayCurve.getTangentAt(uSt).normalize();
      let pOutX = -stTan.z, pOutZ = stTan.x;
      if (pOutX * stPt.x + pOutZ * stPt.z < 0) { pOutX = -pOutX; pOutZ = -pOutZ; }
      const pLen = Math.hypot(pOutX, pOutZ) || 1.0;
      pOutX /= pLen; pOutZ /= pLen;
      const stX = stPt.x - pOutX * 2.55;
      const stZ = stPt.z - pOutZ * 2.55;
      trainStationNode.position.set(stX, 0.14, stZ);
      trainStationNode.rotation.set(0, Math.atan2(pOutX, pOutZ), 0);
      if (warmLights.stationLamp) {
        warmLights.stationLamp.light.position.set(stX, 2.25, stZ);
      }
      // Hang 3 cozy knit Christmas stockings right beneath the aligned Station eaves!
      const stStockColors = [0xc91e28, 0x1d7a3c, 0xc91e28];
      [-0.78, 0.0, 0.78].forEach((ox, idx) => {
        const stk = createChristmasStocking(stStockColors[idx], 0xfff4e0, 0.92);
        stk.position.set(ox, 2.04, 0.62);
        trainStationNode.add(stk);
      });
    }

    // Reposition Welcome Arch cleanly over the garden walkway between the Station & Cabin (zero overlap with Station roof or porch!)
    const welcomeArchNode = root.getObjectByName('Welcome_Arch_Root');
    if (welcomeArchNode) {
      welcomeArchNode.position.set(-3.65, 0.04, 9.15);
      welcomeArchNode.rotation.set(0, 0.32, 0);
      welcomeArchNode.scale.set(0.95, 0.94, 0.95);
    }

    // Grab named Polar Express train car roots + attach lightweight 12-tri hit proxies (zero heavy mesh raycasting!)
    ['TRAIN_CAR_0_LOCO', 'TRAIN_CAR_1_TENDER', 'TRAIN_CAR_2_COACH1', 'TRAIN_CAR_3_COACH2'].forEach((cname, idx) => {
      const node = root.getObjectByName(cname);
      if (node) {
        trainCars[idx] = node;
        const carHit = new THREE.Mesh(new THREE.BoxGeometry(idx === 0 ? 3.2 : 2.8, 2.2, 1.6), hitMat);
        carHit.position.set(0, 1.1, 0);
        carHit.userData.interact = 'train';
        node.add(carHit);
        clickableTargets.push(carHit);
      }
    });

    scene.add(root);

    // Match the continuous 220m circular snow valley floor to the EXACT Cabin_Snow material (zero color seam!)
    if (sharedSnowMat && horizonSnowMesh) {
      horizonSnowMesh.material = sharedSnowMat;
    }

    // HARMONIOUS, EVENLY-SPACED AUTHENTIC BLENDER SPRUCE FOREST LAYOUT!
    // Uses Poisson minimum spacing (zero ugly clumps!) + strict 6.8m outer-rail clearance (100% unobstructed Train Chase Camera!)
    // + wide open front Hero sightline wedge!
    const placedTreePositions = [];
    function isValidForestSpot(tx, tz, minSpacing = 4.4) {
      const rCenter = Math.hypot(tx, tz);
      if (rCenter < 14.0 || rCenter > 64.0) return false;
      // Wide open front panoramic vista wedge from Hero camera (-6.4, 26.8) to Cabin & Giant Tree!
      if (tz > 4.0 && tz < 34.0 && tx > -14.5 && tx < 8.5) return false;
      // MATHEMATICAL 100% ZERO-BLOCK GUARANTEE FOR POLAR EXPRESS CHASE CAMERA & VILLAGE MEADOW!
      // Keep the entire inner Christmas village meadow inside the 142m railway loop clear & spacious,
      // plus a 7.6m tree-free scenic corridor outside the rails so the chase camera NEVER hits a tree!
      let nearP = railwaySamples[0], bestD = Infinity;
      for (let i = 0; i < railwaySamples.length; i++) {
        const p = railwaySamples[i];
        const d = Math.hypot(tx - p.x, tz - p.z);
        if (d < bestD) { bestD = d; nearP = p; }
      }
      // Reject any spot inside the railway loop OR within 7.6m outside the track!
      if (rCenter < Math.hypot(nearP.x, nearP.z) + 1.0) return false;
      if (bestD < 7.6) return false;
      // Poisson minimum spacing so trees NEVER clump into awkward dense piles!
      for (let i = 0; i < placedTreePositions.length; i++) {
        const pt = placedTreePositions[i];
        if ((tx - pt.x) * (tx - pt.x) + (tz - pt.z) * (tz - pt.z) < minSpacing * minSpacing) return false;
      }
      return true;
    }

    let fSeed = 20261225;
    const fRnd = () => { fSeed = (fSeed * 1664525 + 1013904223) % 4294967296; return fSeed / 4294967296; };

    function findBalancedSpot(preferOuter = false) {
      for (let t = 0; t < 180; t++) {
        const ang = fRnd() * Math.PI * 2;
        const r = preferOuter ? (28.0 + fRnd() * 32.0) : (12.5 + fRnd() * 44.0);
        const tx = Math.cos(ang) * r;
        const tz = Math.sin(ang) * r;
        if (isValidForestSpot(tx, tz, r > 32 ? 5.2 : 4.2)) return { x: tx, z: tz };
      }
      return null;
    }

    // 1. Place all 78 authentic original Blender Botanical_Pine trees cleanly (disable outer shadow casting = huge GPU win!)
    for (const pine of originalPines) {
      pine.traverse((c) => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = true; } });
      const px = pine.position.x, pz = pine.position.z;
      if (isValidForestSpot(px, pz, 3.8)) {
        pine.position.y = getCircularSnowHeight(px, pz) - 0.08;
        placedTreePositions.push({ x: px, z: pz });
      } else {
        const spot = findBalancedSpot(true);
        if (spot) {
          pine.position.set(spot.x, getCircularSnowHeight(spot.x, spot.z) - 0.08, spot.z);
          placedTreePositions.push(spot);
        } else {
          pine.visible = false;
        }
      }
    }

    // 2. GPU-INSTANCED Sculpted Blender Botanical_Pine Forest (+78 outer valley trees in ONLY 3 WebGL draw calls instead of 234!)
    if (pinePrototypes.length > 0) {
      const extraSpots = [];
      for (let k = 0; k < 78; k++) {
        const spot = findBalancedSpot(k >= 24);
        if (!spot) continue;
        placedTreePositions.push(spot);
        const distScale = Math.hypot(spot.x, spot.z) > 34 ? (1.05 + fRnd() * 0.65) : (0.88 + fRnd() * 0.48);
        extraSpots.push({
          x: spot.x,
          y: getCircularSnowHeight(spot.x, spot.z) - 0.10,
          z: spot.z,
          ry: fRnd() * Math.PI * 2,
          sx: distScale,
          sy: distScale * (0.94 + fRnd() * 0.22),
          sz: distScale,
        });
      }
      if (extraSpots.length > 0) {
        const proto = pinePrototypes[0];
        proto.updateMatrixWorld(true);
        const protoMeshes = [];
        proto.traverse((c) => { if (c.isMesh) protoMeshes.push(c); });
        const dummy = new THREE.Object3D();
        for (const pm of protoMeshes) {
          const inst = new THREE.InstancedMesh(pm.geometry, pm.material, extraSpots.length);
          inst.castShadow = false;
          inst.receiveShadow = true;
          inst.matrixAutoUpdate = false;
          for (let i = 0; i < extraSpots.length; i++) {
            const sp = extraSpots[i];
            dummy.position.set(sp.x, sp.y, sp.z);
            dummy.rotation.set(0, sp.ry, 0);
            dummy.scale.set(sp.sx, sp.sy, sp.sz);
            dummy.updateMatrix();
            inst.setMatrixAt(i, dummy.matrix);
          }
          inst.instanceMatrix.needsUpdate = true;
          inst.computeBoundingSphere();
          scene.add(inst);
        }
      }
    }

    // Load Tripo H3.5 4K Winter Skating Penguin onto the Backyard Moonlit Skating Rink!
    gltfLoader.load('./models/skating_penguin_web.glb?v=20261224', (pgGltf) => {
      const pgWrap = new THREE.Group();
      pgWrap.rotation.order = 'YXZ';
      const pgModel = pgGltf.scene;
      pgModel.traverse((c) => {
        if (c.isMesh && c.material) {
          c.castShadow = true;
          c.receiveShadow = true;
          const m = c.material;
          c.material = new THREE.MeshStandardMaterial({
            name: m.name || 'Tripo_Penguin_PBR',
            map: m.map || null,
            normalMap: m.normalMap || null,
            roughnessMap: m.roughnessMap || null,
            metalnessMap: m.metalnessMap || null,
            roughness: m.roughnessMap ? 0.90 : 0.68,
            metalness: m.metalnessMap ? 0.85 : 0.05,
            envMapIntensity: 0.85,
            side: THREE.DoubleSide,
          });
        }
      });
      pgWrap.add(pgModel);
      skatingGroup.add(pgWrap);
      // Warm moonlit accent light above the skating rink so the knitted scarf & feathers sparkle!
      addWarmPoint('rinkGlow', 0xffe4b8, 9.5, 9.0, 3.8, 2.35, -5.2);
    });

    // Freeze static world matrices on non-animated scene objects (keep Door, Train, Flames & Hero Characters live!)
    root.updateMatrixWorld(true);
    const dynamicRoots = new Set([doorPivot, remRoot, reindeerRoot, snowmanRoot, ...trainCars, ...flameMeshes].filter(Boolean));
    root.traverse((obj) => {
      let p = obj;
      while (p) {
        if (dynamicRoots.has(p)) return;
        p = p.parent;
      }
      obj.matrixAutoUpdate = false;
    });

    // Force 1 immediate clean rendered frame BEFORE fading loader so initial startup NEVER flashes black!
    composer.render();

    progressBar.style.width = '100%';
    progressText.textContent = '准备就绪 · 欢迎回到「饥饿状态的食物」的圣诞小屋 ✨';
    requestAnimationFrame(() => {
      composer.render();
      setTimeout(() => {
        loaderEl.classList.add('fade-out');
        if (urlGuest) {
          showToast(`🎄 欢迎 ${guestName}！屋里餐桌上有写给你的专属贺卡与热咖啡 ☕`, 3800);
        } else {
          openWelcomeModal();
        }
      }, 180);
    });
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
// 8B. PRO 360° Circular Rolling Alpine Valley + Painted Panoramic Horizon Cyclorama + Living Backyard!
//     (AAA Technique: Continuous Circular Snow Basin + 360° Painted Forest/Alps Matte Backdrop Cylinder!)
// =====================================================================
let horizonSnowMesh = null;
function getCircularSnowHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r <= 25.0) return 0.0;
  // Smooth circular snow valley foothills rising organically beyond R=25m!
  const t = Math.min(1.0, (r - 25.0) / 85.0);
  const hill = (t * t) * 14.0;
  const undul = (Math.sin(x * 0.065) * Math.cos(z * 0.065) * 1.4 + Math.sin((x + z) * 0.04) * 0.9) * Math.min(1, (r - 25.0) / 18.0);
  return hill + undul;
}

function makePanoramicHorizonCycloramaTexture() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 2048, 512);

  // Seamless periodic helper so left edge (x=0) matches right edge (x=2048) 100%!
  const f1 = (x, freq, ph) => Math.sin((x / 2048) * Math.PI * 2 * freq + ph);

  // Layer 1 (Far misty alpine snow peaks silhouetted against twilight sky)
  ctx.beginPath();
  ctx.moveTo(0, 512);
  for (let x = 0; x <= 2048; x += 8) {
    const h = 230
      - 95 * Math.abs(f1(x, 3, 0.4))
      - 55 * Math.abs(f1(x, 7, 1.8))
      - 24 * f1(x, 15, 0.9);
    ctx.lineTo(x, h);
  }
  ctx.lineTo(2048, 512);
  ctx.closePath();
  const gFar = ctx.createLinearGradient(0, 80, 0, 512);
  gFar.addColorStop(0, 'rgba(176, 204, 240, 0.85)');
  gFar.addColorStop(0.35, 'rgba(66, 98, 148, 0.92)');
  gFar.addColorStop(0.75, 'rgba(26, 48, 86, 0.98)');
  gFar.addColorStop(1, 'rgba(22, 43, 82, 1.0)');
  ctx.fillStyle = gFar;
  ctx.fill();

  // Layer 2 (Mid-distance snow-draped pine mountain ridge)
  ctx.beginPath();
  ctx.moveTo(0, 512);
  for (let x = 0; x <= 2048; x += 6) {
    const h = 320
      - 62 * Math.abs(f1(x, 5, 2.2))
      - 34 * Math.abs(f1(x, 11, 0.5))
      - 14 * Math.abs(f1(x, 29, 1.1));
    ctx.lineTo(x, h);
  }
  ctx.lineTo(2048, 512);
  ctx.closePath();
  const gMid = ctx.createLinearGradient(0, 210, 0, 512);
  gMid.addColorStop(0, 'rgba(128, 166, 214, 0.88)');
  gMid.addColorStop(0.32, 'rgba(32, 62, 92, 0.95)');
  gMid.addColorStop(1, 'rgba(22, 43, 82, 1.0)');
  ctx.fillStyle = gMid;
  ctx.fill();

  // Layer 3 (Dense distant snowy evergreen treeline silhouettes wrapping all 360 degrees!)
  for (let i = 0; i < 240; i++) {
    const tx = (i / 240) * 2048;
    const th = 58 + (Math.sin(i * 12.9898) * 0.5 + 0.5) * 66;
    const tw = 14 + (Math.cos(i * 78.233) * 0.5 + 0.5) * 14;
    const baseY = 445;
    // Pine body
    ctx.fillStyle = 'rgba(18, 44, 52, 0.94)';
    ctx.beginPath();
    ctx.moveTo(tx, baseY - th);
    ctx.lineTo(tx - tw * 0.5, baseY);
    ctx.lineTo(tx + tw * 0.5, baseY);
    ctx.closePath();
    ctx.fill();
    // Soft moonlit snow highlight on tip
    ctx.fillStyle = 'rgba(186, 214, 245, 0.55)';
    ctx.beginPath();
    ctx.moveTo(tx, baseY - th);
    ctx.lineTo(tx - tw * 0.22, baseY - th * 0.62);
    ctx.lineTo(tx + tw * 0.22, baseY - th * 0.62);
    ctx.closePath();
    ctx.fill();
  }

  // Soft snow-valley fog gradient at very bottom
  const gBot = ctx.createLinearGradient(0, 415, 0, 512);
  gBot.addColorStop(0, 'rgba(22, 43, 82, 0.0)');
  gBot.addColorStop(1, 'rgba(22, 43, 82, 1.0)');
  ctx.fillStyle = gBot;
  ctx.fillRect(0, 415, 2048, 97);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const backyardFlames = [];
const campfireEmbers = [];
const skatingGroup = new THREE.Group();
const snowBunnies = [];
let wishingBellPivot = null;
let wishingBellVel = 0;
let wishingBellAng = 0;
let skaterSpinBoost = 0;
let campfireSparkBoost = 0;
const fireworkBursts = [];
let santaSleighMesh = null;
const santaTrailSparkles = [];

// Reusable Fairytale Christmas Props (Fast MeshStandardMaterial — sleek glossy look with zero heavy clearcoat double-pass!)
const sharedMatAppleRed = new THREE.MeshStandardMaterial({ color: 0xcc141e, roughness: 0.16, metalness: 0.12 });
const sharedMatAppleLeaf = new THREE.MeshStandardMaterial({ color: 0x2a8c38, roughness: 0.55 });
const sharedMatGoldRib = new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.28, metalness: 0.78, emissive: 0x6b4608, emissiveIntensity: 0.25 });
const sharedMatWhiteFur = new THREE.MeshStandardMaterial({ color: 0xfbf8f2, roughness: 0.88 });
const sharedMatCandyRed = new THREE.MeshStandardMaterial({ color: 0xd62028, roughness: 0.42 });

function createChristmasApple(scale = 1.0, withRibbon = true) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), sharedMatAppleRed);
  body.scale.set(1.06, 0.94, 1.06);
  body.position.y = 0.064;
  g.add(body);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.032, 6), new THREE.MeshStandardMaterial({ color: 0x4b2a14, roughness: 0.85 }));
  stem.position.set(0, 0.132, 0);
  stem.rotation.z = 0.16;
  g.add(stem);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), sharedMatAppleLeaf);
  leaf.scale.set(1.5, 0.3, 0.8);
  leaf.position.set(0.024, 0.136, 0);
  leaf.rotation.z = 0.35;
  g.add(leaf);
  if (withRibbon) {
    const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 10), sharedMatGoldRib);
    bowL.position.set(-0.015, 0.126, 0.014);
    bowL.rotation.y = 0.4;
    const bowR = bowL.clone();
    bowR.position.x = 0.015;
    bowR.rotation.y = -0.4;
    g.add(bowL, bowR);
  }
  g.scale.setScalar(scale);
  return g;
}

function createChristmasStocking(mainHex = 0xc91e28, cuffHex = 0xfaf5eb, scale = 1.0) {
  const g = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color: mainHex, roughness: 0.84 });
  const cuffMat = cuffHex === 0xfaf5eb ? sharedMatWhiteFur : new THREE.MeshStandardMaterial({ color: cuffHex, roughness: 0.86 });
  // White fluffy knit cuff at top
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.085, 12), cuffMat);
  cuff.position.y = -0.04;
  g.add(cuff);
  // Hanging gold ribbon loop
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 12), sharedMatGoldRib);
  loop.position.set(0, 0.02, 0);
  g.add(loop);
  // Boot leg
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.21, 12), mainMat);
  leg.position.y = -0.18;
  g.add(leg);
  // Rounded heel + toe pointing slightly forward/sideways
  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), cuffMat);
  heel.position.set(0, -0.285, 0);
  g.add(heel);
  const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.095, 6, 10), mainMat);
  foot.rotation.z = Math.PI * 0.46;
  foot.position.set(0.058, -0.295, 0);
  g.add(foot);
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.053, 10, 10), cuffMat);
  toe.position.set(0.112, -0.298, 0);
  g.add(toe);
  // Cute mini candy cane peeking out of the stocking!
  const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8), sharedMatCandyRed);
  cane.position.set(-0.022, 0.032, 0.01);
  cane.rotation.z = 0.22;
  g.add(cane);
  g.scale.setScalar(scale);
  return g;
}

function makeSantaMoonSilhouetteTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 384;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 384);

  // Subtle warm golden aura behind the dark silhouette so it reads crisply against the glowing moon!
  ctx.shadowColor = 'rgba(255, 224, 150, 0.48)';
  ctx.shadowBlur = 10;

  // Deep midnight-indigo silhouette fill
  ctx.fillStyle = '#0c152e';
  ctx.strokeStyle = '#0c152e';

  // 1. Ornate Curved Santa Sleigh (left side, flying right ->)
  ctx.save();
  ctx.translate(185, 238);
  // Sleigh runners (curved skids)
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-105, 38);
  ctx.quadraticCurveTo(0, 44, 96, 36);
  ctx.quadraticCurveTo(128, 30, 134, 4);
  ctx.stroke();
  // Runner struts
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-62, 36); ctx.lineTo(-54, 12);
  ctx.moveTo(42, 36); ctx.lineTo(48, 12);
  ctx.stroke();
  // Sleigh curved body
  ctx.beginPath();
  ctx.moveTo(-98, -22);
  ctx.quadraticCurveTo(-110, 18, -74, 22);
  ctx.lineTo(74, 22);
  ctx.quadraticCurveTo(108, 14, 110, -24);
  ctx.quadraticCurveTo(86, -8, 52, -16);
  ctx.quadraticCurveTo(10, -24, -44, -14);
  ctx.quadraticCurveTo(-76, -34, -98, -22);
  ctx.closePath();
  ctx.fill();
  // Bulging gift sack & wrapped boxes piled in back of sleigh
  ctx.beginPath();
  ctx.arc(-52, -32, 36, 0, Math.PI * 2);
  ctx.arc(-20, -26, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-76, -64, 24, 26);
  // Santa Claus sitting & waving joyfully with pompom hat!
  ctx.beginPath();
  ctx.ellipse(26, -36, 26, 32, -0.1, 0, Math.PI * 2); // jolly torso
  ctx.fill();
  ctx.beginPath();
  ctx.arc(34, -74, 16, 0, Math.PI * 2); // head
  ctx.fill();
  // Flowing Santa hat & pompom
  ctx.beginPath();
  ctx.moveTo(20, -82);
  ctx.quadraticCurveTo(4, -104, -16, -94);
  ctx.quadraticCurveTo(10, -76, 44, -84);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-20, -93, 7, 0, Math.PI * 2);
  ctx.fill();
  // Santa's raised waving arm & reins arm
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(36, -50); ctx.lineTo(66, -78); // waving hand!
  ctx.moveTo(46, -42); ctx.lineTo(86, -34); // holding reins
  ctx.stroke();
  ctx.restore();

  // 2. Four Leaping Antlered Reindeer pulling the sleigh across the Moon!
  const deerPositions = [
    { x: 430, y: 215, sc: 0.92, tilt: -0.12, rudolph: false },
    { x: 565, y: 192, sc: 0.95, tilt: -0.16, rudolph: false },
    { x: 705, y: 168, sc: 0.98, tilt: -0.18, rudolph: false },
    { x: 850, y: 145, sc: 1.02, tilt: -0.20, rudolph: true },
  ];

  // Delicate golden harness reins connecting sleigh to all 4 reindeer
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 224, 146, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(270, 204);
  deerPositions.forEach((d) => ctx.lineTo(d.x + 8, d.y - 10));
  ctx.stroke();
  ctx.restore();

  for (const d of deerPositions) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.tilt);
    ctx.scale(d.sc, d.sc);
    ctx.fillStyle = '#0c152e';
    ctx.strokeStyle = '#0c152e';
    // Graceful leaping torso
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 15, -0.08, 0, Math.PI * 2);
    ctx.fill();
    // Proud arched neck & head
    ctx.beginPath();
    ctx.moveTo(20, -6);
    ctx.quadraticCurveTo(36, -24, 44, -40);
    ctx.lineTo(54, -36);
    ctx.quadraticCurveTo(44, -14, 30, 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(53, -40, 14, 8, 0.14, 0, Math.PI * 2); // muzzle
    ctx.fill();
    // Tail tuft
    ctx.beginPath();
    ctx.ellipse(-34, -8, 8, 4, -0.6, 0, Math.PI * 2);
    ctx.fill();
    // Leaping front & hind legs
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 8); ctx.lineTo(44, 24); ctx.lineTo(58, 18); // front reach
    ctx.moveTo(14, 10); ctx.lineTo(28, 32); ctx.lineTo(42, 34);
    ctx.moveTo(-22, 8); ctx.lineTo(-48, 22); ctx.lineTo(-64, 26); // hind kick
    ctx.moveTo(-16, 10); ctx.lineTo(-34, 30); ctx.lineTo(-50, 36);
    ctx.stroke();
    // Sculpted branched antlers
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(45, -46); ctx.lineTo(36, -72); ctx.lineTo(24, -80);
    ctx.moveTo(39, -62); ctx.lineTo(50, -76);
    ctx.moveTo(49, -46); ctx.lineTo(46, -70); ctx.lineTo(58, -82);
    ctx.stroke();
    // Lead reindeer Rudolph's cozy tiny glowing red nose!
    if (d.rudolph) {
      ctx.shadowColor = 'rgba(255, 68, 68, 0.95)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ff3838';
      ctx.beginPath();
      ctx.arc(68, -38, 5.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

(function buildLiving360SnowWorld() {
  // 1. Continuous 210m-Radius Circular Rolling Alpine Snow Basin (ZERO square edges EVER!)
  const ringSegs = 72;
  const radSegs = 28;
  const basinGeo = new THREE.BufferGeometry();
  const bPos = [];
  const bUvs = [];
  const bIdx = [];
  bPos.push(0, -0.02, 0);
  bUvs.push(0.5, 0.5);
  for (let ri = 1; ri <= radSegs; ri++) {
    const t = ri / radSegs;
    const rad = Math.pow(t, 1.45) * 210.0;
    for (let ai = 0; ai < ringSegs; ai++) {
      const a = (ai / ringSegs) * Math.PI * 2;
      const vx = Math.cos(a) * rad;
      const vz = Math.sin(a) * rad;
      const vy = getCircularSnowHeight(vx, vz) - 0.02;
      bPos.push(vx, vy, vz);
      bUvs.push(vx * 0.05, vz * 0.05);
    }
  }
  for (let ai = 0; ai < ringSegs; ai++) {
    const next = (ai + 1) % ringSegs;
    bIdx.push(0, 1 + next, 1 + ai);
  }
  for (let ri = 1; ri < radSegs; ri++) {
    const r0 = 1 + (ri - 1) * ringSegs;
    const r1 = 1 + ri * ringSegs;
    for (let ai = 0; ai < ringSegs; ai++) {
      const next = (ai + 1) % ringSegs;
      bIdx.push(r0 + ai, r0 + next, r1 + next);
      bIdx.push(r0 + ai, r1 + next, r1 + ai);
    }
  }
  basinGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  basinGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUvs, 2));
  basinGeo.setIndex(bIdx);
  basinGeo.computeVertexNormals();

  horizonSnowMesh = new THREE.Mesh(
    basinGeo,
    new THREE.MeshStandardMaterial({
      color: 0xdce8f8,
      roughness: 0.52,
      metalness: 0.02,
      bumpMap: snowBumpTex,
      bumpScale: 0.015,
    })
  );
  horizonSnowMesh.receiveShadow = true;
  scene.add(horizonSnowMesh);

  // 2. 360° Seamless Painted Panoramic Forest & Alpine Mountain Cyclorama Backdrop Cylinder (R=135m)!
  const cycloramaTex = makePanoramicHorizonCycloramaTexture();
  const cyclorama = new THREE.Mesh(
    new THREE.CylinderGeometry(135, 135, 62, 64, 1, true),
    new THREE.MeshBasicMaterial({
      map: cycloramaTex,
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  cyclorama.position.y = 22;
  cyclorama.renderOrder = -12;
  scene.add(cyclorama);

  // Shared materials for Backyard Campfire, Ice Rink, Skaters, Bunnies & Wishing Bell
  const matWood = new THREE.MeshStandardMaterial({ color: 0x4c2b16, map: woodTex, roughness: 0.78 });
  const matStone = new THREE.MeshStandardMaterial({ color: 0x525866, roughness: 0.88, flatShading: true });
  const matSnow = new THREE.MeshStandardMaterial({ color: 0xedf5ff, roughness: 0.45 });
  const matRed = new THREE.MeshStandardMaterial({ color: 0xc22228, roughness: 0.58 });
  const matBrass = new THREE.MeshStandardMaterial({ color: 0xe5b84b, roughness: 0.24, metalness: 0.88 });
  const matWarmBulb = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffa838, emissiveIntensity: 1.9 });

  // 3. BACKYARD CAMPFIRE LOUNGE at Three.js (-1.6, 0.06, -5.8) — directly behind cabin!
  const campX = -1.6, campZ = -5.8;
  const campGroup = new THREE.Group();
  campGroup.position.set(campX, 0.06, campZ);
  scene.add(campGroup);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), matStone);
    st.position.set(Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62);
    st.scale.set(1.1, 0.7, 1.0);
    campGroup.add(st);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.82, 8), matWood);
    log.position.set(Math.cos(a) * 0.12, 0.16, Math.sin(a) * 0.12);
    log.rotation.set(Math.cos(a) * 0.75, a, Math.sin(a) * 0.75);
    campGroup.add(log);
  }
  const fMat1 = new THREE.MeshBasicMaterial({ color: 0xff6a14 });
  const fMat2 = new THREE.MeshBasicMaterial({ color: 0xffd24a });
  for (let i = 0; i < 4; i++) {
    const fm = new THREE.Mesh(new THREE.ConeGeometry(0.18 - i * 0.025, 0.58 - i * 0.07, 7), i % 2 === 0 ? fMat1 : fMat2);
    fm.position.set((i - 1.5) * 0.07, 0.34, ((i % 2) - 0.5) * 0.08);
    campGroup.add(fm);
    backyardFlames.push(fm);
  }
  // Two cozy log benches around the campfire
  for (const [bx, bz, ry] of [[-1.55, -0.35, 0.45], [0.25, -1.55, -1.45]]) {
    const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 1.45, 10), matWood);
    bench.rotation.z = Math.PI * 0.5;
    bench.rotation.y = ry;
    bench.position.set(bx, 0.22, bz);
    campGroup.add(bench);
    const bSnow = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.22), matSnow);
    bSnow.rotation.y = ry;
    bSnow.position.set(bx, 0.40, bz);
    campGroup.add(bSnow);
  }
  addWarmPoint('backyardCamp', 0xff7622, 11.0, 12, campX, 0.85, campZ);
  const campHit = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.1, 8), new THREE.MeshBasicMaterial({ visible: false }));
  campHit.position.set(campX, 0.55, campZ);
  campHit.userData.interact = 'campfire';
  scene.add(campHit);
  clickableTargets.push(campHit);

  // Rising glowing orange embers from backyard campfire
  for (let i = 0; i < 20; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeSoftCircleSprite('rgba(255,180,68,1)', 'rgba(255,80,10,0)'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    sp.userData = { phase: i / 20, speed: 0.28 + Math.random() * 0.22, ang: Math.random() * Math.PI * 2, rad: 0.15 + Math.random() * 0.35 };
    scene.add(sp);
    campfireEmbers.push(sp);
  }

  // 4. BACKYARD MOONLIT SKATING RINK (Clean Mirror Ice Pond + Glowing Timber Bollards — ready for Tripo H3.5 Penguin!)
  const rinkX = 3.8, rinkZ = -5.2;
  const rinkIce = new THREE.Mesh(
    new THREE.CylinderGeometry(2.55, 2.65, 0.06, 36),
    new THREE.MeshStandardMaterial({ color: 0x3b6394, roughness: 0.08, metalness: 0.28 })
  );
  rinkIce.position.set(rinkX, 0.04, rinkZ);
  rinkIce.receiveShadow = true;
  scene.add(rinkIce);
  const rinkRim = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.14, 10, 36), matSnow);
  rinkRim.rotation.x = Math.PI * 0.5;
  rinkRim.position.set(rinkX, 0.09, rinkZ);
  scene.add(rinkRim);
  // 6 glowing wooden fairy bollards circling the skating rink
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = rinkX + Math.cos(a) * 2.85, pz = rinkZ + Math.sin(a) * 2.85;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 8), matWood);
    post.position.set(px, 0.36, pz);
    scene.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), matWarmBulb);
    bulb.position.set(px, 0.76, pz);
    scene.add(bulb);
  }
  skatingGroup.position.set(rinkX, 0.08, rinkZ);
  scene.add(skatingGroup);
  const skateHit = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.4, 12), new THREE.MeshBasicMaterial({ visible: false }));
  skateHit.position.set(rinkX, 0.2, rinkZ);
  skateHit.userData.interact = 'skaters';
  scene.add(skateHit);
  clickableTargets.push(skateHit);

  // 6. BACKYARD FESTOON FAIRY-LIGHT CANOPY & BACK CABIN WALL LANTERN (wide open center — zero foreground pole blocking!)
  const festoonPosts = [[-3.5, -6.2], [5.4, -7.6]];
  for (const [fx, fz] of festoonPosts) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 2.85, 8), matWood);
    p.position.set(fx, 1.42, fz);
    scene.add(p);
  }
  const festoonSpans = [
    [new THREE.Vector3(-2.4, 2.65, -2.65), new THREE.Vector3(-3.5, 2.75, -6.2)],
    [new THREE.Vector3(-3.5, 2.75, -6.2),  new THREE.Vector3( 5.4, 2.75, -7.6)],
    [new THREE.Vector3( 5.4, 2.75, -7.6),  new THREE.Vector3( 2.4, 2.65, -2.65)],
  ];
  for (const [pA, pB] of festoonSpans) {
    for (let i = 1; i <= 7; i++) {
      const t = i / 8;
      const pt = new THREE.Vector3().lerpVectors(pA, pB, t);
      pt.y -= Math.sin(t * Math.PI) * 0.42;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), matWarmBulb);
      bulb.position.copy(pt);
      scene.add(bulb);
    }
  }
  // Back cabin wall lantern so the rear wall glows warmly!
  const backLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.26, 8), matWarmBulb);
  backLantern.position.set(-0.2, 2.25, -2.85);
  scene.add(backLantern);

  // 7. SIDE-YARD NORDIC WISHING BELL ARCH (+5.6, 0.05, -1.4) -> Click to ring & launch 3D Christmas Fireworks!
  const bx = 5.6, bz = -1.4;
  const bellArch = new THREE.Group();
  bellArch.position.set(bx, 0.05, bz);
  bellArch.rotation.y = -0.35;
  for (const ox of [-0.62, 0.62]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 2.35, 8), matWood);
    col.position.set(ox, 1.18, 0);
    bellArch.add(col);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 0.16), matWood);
  beam.position.set(0, 2.32, 0);
  bellArch.add(beam);
  const beamSnow = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 0.20), matSnow);
  beamSnow.position.set(0, 2.42, 0);
  bellArch.add(beamSnow);
  wishingBellPivot = new THREE.Group();
  wishingBellPivot.position.set(0, 2.24, 0);
  const bellCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 16, 1, true), matBrass);
  bellCone.position.y = -0.24;
  wishingBellPivot.add(bellCone);
  const bellClapper = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), matBrass);
  bellClapper.position.y = -0.44;
  wishingBellPivot.add(bellClapper);
  bellArch.add(wishingBellPivot);
  scene.add(bellArch);
  const bellHit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.8), new THREE.MeshBasicMaterial({ visible: false }));
  bellHit.position.set(bx, 1.25, bz);
  bellHit.userData.interact = 'bell';
  scene.add(bellHit);
  clickableTargets.push(bellHit);

  // 7B. FAIRYTALE MOONLIT SANTA CLAUS & REINDEER SLEIGH SILHOUETTE GLIDING ACROSS THE FULL MOON!
  const santaTex = makeSantaMoonSilhouetteTexture();
  santaSleighMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.8, 2.95),
    new THREE.MeshBasicMaterial({
      map: santaTex,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    })
  );
  santaSleighMesh.position.set(1.80, 18.85, -29.2);
  santaSleighMesh.renderOrder = 3;
  santaSleighMesh.userData.interact = 'santa';
  scene.add(santaSleighMesh);
  clickableTargets.push(santaSleighMesh);

  // Twinkling golden stardust trail drifting behind Santa's moonlit sleigh!
  const starTex = makeSoftCircleSprite('rgba(255,238,176,1)', 'rgba(255,190,82,0)');
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: starTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }));
    sp.userData = { idx: i, jitterY: (Math.random() - 0.5) * 0.75 };
    scene.add(sp);
    santaTrailSparkles.push(sp);
  }

  // 7C. COZY CHRISTMAS EVE APPLES (平安果), KNIT STOCKINGS (圣诞袜), PORCH GARLAND & VILLAGE PROPS (ZERO railway conflict!)
  // 1) Front Cabin Porch Woven Apple Basket ("平安果篮") beside doorway & bench!
  const basketGroup = new THREE.Group();
  basketGroup.position.set(-1.26, 0.72, 2.24);
  const basketBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.17, 0.19, 14),
    new THREE.MeshStandardMaterial({ color: 0x8a5628, map: woodTex, roughness: 0.82 })
  );
  basketBody.position.y = 0.095;
  basketGroup.add(basketBody);
  const basketRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 8, 18), sharedMatGoldRib);
  basketRim.rotation.x = Math.PI * 0.5;
  basketRim.position.y = 0.19;
  basketGroup.add(basketRim);
  const basketHandle = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.016, 8, 18, Math.PI), new THREE.MeshStandardMaterial({ color: 0x7c4a20, roughness: 0.8 }));
  basketHandle.position.y = 0.19;
  basketGroup.add(basketHandle);
  [[-0.08, 0.16, 0.05], [0.08, 0.16, 0.06], [0.0, 0.16, -0.07], [-0.07, 0.21, -0.03], [0.07, 0.21, -0.02], [0.0, 0.24, 0.03]].forEach(([ax, ay, az]) => {
    const ap = createChristmasApple(1.05, true);
    ap.position.set(ax, ay, az);
    basketGroup.add(ap);
  });
  scene.add(basketGroup);
  const appleBasketHit = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.45, 8), new THREE.MeshBasicMaterial({ visible: false }));
  appleBasketHit.position.set(-1.26, 0.92, 2.24);
  appleBasketHit.userData.interact = 'apple';
  scene.add(appleBasketHit);
  clickableTargets.push(appleBasketHit);

  // 2) Indoor Oak Dining Table Silver Christmas Apple Dish ("平安果盘") flush on oak tabletop (Y=1.416) beside the greeting card!
  const tableApples = new THREE.Group();
  tableApples.position.set(0.92, 1.416, 0.38);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.022, 18), matBrass);
  tableApples.add(dish);
  [[-0.048, 0.011, 0.028], [0.052, 0.011, 0.022], [0.0, 0.011, -0.05]].forEach(([ax, ay, az]) => {
    const ap = createChristmasApple(0.84, true);
    ap.position.set(ax, ay, az);
    tableApples.add(ap);
  });
  scene.add(tableApples);
  const tableAppleHit = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.22, 8), new THREE.MeshBasicMaterial({ visible: false }));
  tableAppleHit.position.set(0.92, 1.50, 0.38);
  tableAppleHit.userData.interact = 'apple';
  scene.add(tableAppleHit);
  clickableTargets.push(tableAppleHit);

  // 3) Gift-Boxed Christmas Apples tucked beside the Giant Christmas Tree & Snowman!
  [[-3.45, 0.12, 4.35], [-4.15, 0.12, 3.65], [1.95, 0.14, 4.55]].forEach(([gx, gy, gz]) => {
    const ap = createChristmasApple(1.65, true);
    ap.position.set(gx, gy, gz);
    scene.add(ap);
  });

  // 4) Cozy Knit Christmas Stockings ("圣诞袜") hanging on the Cabin Porch Railing & Doorway!
  const porchStockSpecs = [
    { x: 0.24, y: 1.24, z: 2.86, col: 0xc91e28 },
    { x: 0.80, y: 1.24, z: 2.86, col: 0x1d7a3c },
    { x: 1.36, y: 1.24, z: 2.86, col: 0xc91e28 },
    { x: 1.92, y: 1.24, z: 2.86, col: 0x1d7a3c },
    { x: -1.30, y: 2.04, z: 1.48, col: 0xc91e28 },
    { x: -0.14, y: 2.04, z: 1.48, col: 0x1d7a3c },
  ];
  for (const s of porchStockSpecs) {
    const stk = createChristmasStocking(s.col, 0xfaf5eb, 1.02);
    stk.position.set(s.x, s.y, s.z);
    scene.add(stk);
  }
  const stockingHit = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 0.45), new THREE.MeshBasicMaterial({ visible: false }));
  stockingHit.position.set(1.08, 1.12, 2.86);
  stockingHit.userData.interact = 'stocking';
  scene.add(stockingHit);
  clickableTargets.push(stockingHit);

  // 5) Glowing Evergreen & Berry Garland draped along the Front Porch Railing!
  const matGarland = new THREE.MeshStandardMaterial({ color: 0x1a562c, roughness: 0.82 });
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const gx = 0.08 + t * 2.12;
    const gy = 1.28 - Math.sin((t * 3 % 1) * Math.PI) * 0.09;
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.082, 0), matGarland);
    puff.position.set(gx, gy, 2.84);
    scene.add(puff);
    if (i % 2 === 0) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), i % 4 === 0 ? matWarmBulb : matRed);
      b.position.set(gx, gy + 0.04, 2.91);
      scene.add(b);
    }
  }

  // 6) Cozy Snow-Yard Gift Clusters & Red-White Candy Canes + Village Wooden Signpost (strictly inside yard, ZERO track overlap!)
  const matRibbonGold = sharedMatGoldRib;
  const yardGifts = [
    { x: 2.35, z: 4.75, w: 0.55, h: 0.42, d: 0.50, col: 0xc8222a, ry: 0.35 },
    { x: 2.88, z: 4.55, w: 0.42, h: 0.34, d: 0.42, col: 0x1d7038, ry: -0.25 },
    { x: 2.55, z: 4.68, w: 0.32, h: 0.26, d: 0.32, col: 0xd99b26, ry: 0.55, yOff: 0.42 },
    { x: -3.75, z: 5.25, w: 0.48, h: 0.38, d: 0.44, col: 0xb82430, ry: -0.4 },
    { x: -4.20, z: 5.50, w: 0.36, h: 0.30, d: 0.36, col: 0x24628c, ry: 0.2 },
  ];
  for (const gSpec of yardGifts) {
    const gg = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(gSpec.w, gSpec.h, gSpec.d), new THREE.MeshStandardMaterial({ color: gSpec.col, roughness: 0.56 }));
    box.castShadow = true;
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(gSpec.w + 0.02, gSpec.h + 0.02, 0.06), matRibbonGold);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, gSpec.h + 0.02, gSpec.d + 0.02), matRibbonGold);
    gg.add(box, r1, r2);
    gg.position.set(gSpec.x, (gSpec.yOff || 0) + gSpec.h * 0.5 + 0.06, gSpec.z);
    gg.rotation.y = gSpec.ry;
    scene.add(gg);
  }

  // Snow-dusted Nordic Village Wooden Signpost at (-4.85, 0.06, 7.15)
  const signGroup = new THREE.Group();
  signGroup.position.set(-4.85, 0.06, 7.15);
  const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 2.05, 8), matWood);
  sPost.position.y = 1.02;
  signGroup.add(sPost);
  const sSnowCap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), matSnow);
  sSnowCap.scale.set(1, 0.5, 1);
  sSnowCap.position.y = 2.06;
  signGroup.add(sSnowCap);
  [
    { y: 1.72, ry: 0.42, w: 0.92, col: 0xb82428 },
    { y: 1.44, ry: -0.58, w: 0.86, col: 0x1d6836 },
  ].forEach((pl) => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(pl.w, 0.20, 0.045), new THREE.MeshStandardMaterial({ color: pl.col, roughness: 0.7 }));
    board.position.set(0, pl.y, 0);
    board.rotation.y = pl.ry;
    signGroup.add(board);
    const bSnow = new THREE.Mesh(new THREE.BoxGeometry(pl.w * 0.92, 0.04, 0.055), matSnow);
    bSnow.position.set(0, pl.y + 0.11, 0);
    bSnow.rotation.y = pl.ry;
    signGroup.add(bSnow);
  });
  const signLantern = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), matWarmBulb);
  signLantern.position.set(0.28, 1.92, 0);
  signGroup.add(signLantern);
  scene.add(signGroup);

  // 8. GRAND 142m WINDING SCENIC VALLEY RAILWAY (2 Curved Steel Rails + 320 Instanced Sleepers + 18 Signal Lanterns!)
  const leftRailPts = [];
  const rightRailPts = [];
  const railSegs = 200;
  const upVec = new THREE.Vector3(0, 1, 0);
  const sideVec = new THREE.Vector3();
  for (let i = 0; i < railSegs; i++) {
    const u = i / railSegs;
    const pt = railwayCurve.getPointAt(u);
    const tan = railwayCurve.getTangentAt(u);
    sideVec.crossVectors(tan, upVec).normalize();
    leftRailPts.push(pt.clone().addScaledVector(sideVec, -0.42).setY(0.24));
    rightRailPts.push(pt.clone().addScaledVector(sideVec,  0.42).setY(0.24));
  }
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa8bd, metalness: 0.90, roughness: 0.24 });
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftRailPts, true), 220, 0.036, 6, true), railMat));
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightRailPts, true), 220, 0.036, 6, true), railMat));

  // 320 Timber Railway Sleepers via InstancedMesh (1 draw call!)
  const sleeperCount = 320;
  const sleeperInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.38, 0.08, 0.16), matWood, sleeperCount);
  sleeperInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const u = i / sleeperCount;
    const pt = railwayCurve.getPointAt(u);
    const tan = railwayCurve.getTangentAt(u);
    dummy.position.set(pt.x, 0.15, pt.z);
    dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleeperInst.setMatrixAt(i, dummy.matrix);
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  scene.add(sleeperInst);

  // 18 Warm Glowing Trackside Signal Lanterns lining the scenic curves!
  const lanternCount = 18;
  const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.07, 2.35, 7), matWood, lanternCount);
  const bulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 8), matWarmBulb, lanternCount);
  for (let i = 0; i < lanternCount; i++) {
    const u = i / lanternCount;
    const pt = railwayCurve.getPointAt(u);
    const tan = railwayCurve.getTangentAt(u);
    sideVec.crossVectors(tan, upVec).normalize();
    const outSign = (pt.x * sideVec.x + pt.z * sideVec.z) >= 0 ? 1 : -1;
    const lx = pt.x + sideVec.x * outSign * 1.65;
    const lz = pt.z + sideVec.z * outSign * 1.65;
    dummy.position.set(lx, 1.15, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, 2.38, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  scene.add(postInst, bulbInst);
})();

// 3D Christmas Sky Firework Launcher!
const fireworkTex = makeSoftCircleSprite('rgba(255,255,255,1)', 'rgba(255,200,120,0)');
function launchChristmasFirework(customCenter = null, scale = 1.0) {
  const palettes = [
    [0xffd55a, 0xff6238, 0xfff4c8],
    [0x72e6ff, 0xa88aff, 0xffffff],
    [0xff4458, 0x3ef08a, 0xffd858],
  ];
  const pal = scale < 0.5 ? [0x88e6ff, 0xd8b8ff, 0xfff6d8] : palettes[Math.floor(Math.random() * palettes.length)];
  const center = customCenter || new THREE.Vector3(
    (Math.random() - 0.5) * 14,
    11.5 + Math.random() * 5.0,
    -6.0 + (Math.random() - 0.5) * 12
  );
  const count = scale < 0.5 ? 36 : 72;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const cObj = new THREE.Color();
  for (let i = 0; i < count; i++) {
    pos[i * 3 + 0] = center.x;
    pos[i * 3 + 1] = center.y;
    pos[i * 3 + 2] = center.z;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    const spd = (2.6 + Math.random() * 4.4) * scale;
    vel[i * 3 + 0] = Math.sin(ph) * Math.cos(th) * spd;
    vel[i * 3 + 1] = (Math.cos(ph) * spd + 1.2 * scale);
    vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * spd;
    cObj.setHex(pal[i % pal.length]);
    col[i * 3 + 0] = cObj.r; col[i * 3 + 1] = cObj.g; col[i * 3 + 2] = cObj.b;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    map: fireworkTex,
    size: scale < 0.5 ? 0.14 : 0.42,
    vertexColors: true,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  fireworkBursts.push({ pts, geo, mat, vel, age: 0, life: scale < 0.5 ? 1.5 : 2.3, grav: scale < 0.5 ? 0.45 : 2.6 });
  if (scale >= 0.5) {
    sound.playBell(659.25, 0.8, 0.07);
    sound.playBell(987.77, 0.7, 0.05);
  }
}

// =====================================================================
// 9. Live GPU Animated 3D Falling Snowflakes (Full 56m x 56m 360° Winter Snow!)
// =====================================================================
const MAX_SNOW = 1800;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(MAX_SNOW * 3);
const snowVel = new Float32Array(MAX_SNOW * 3);
for (let i = 0; i < MAX_SNOW; i++) {
  snowPos[i * 3 + 0] = (Math.random() - 0.5) * 56;
  snowPos[i * 3 + 1] = Math.random() * 16 + 0.2;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 56;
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

// Live Animated Rising Steam Puffs from the Moving Polar Express Locomotive Smokestack!
const trainSteamPuffs = [];
const steamTex = makeSoftCircleSprite('rgba(235,244,255,1)', 'rgba(180,205,235,0)');
for (let i = 0; i < 22; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: steamTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  }));
  sp.userData = { age: i / 22, life: 1.9 + Math.random() * 0.6, vx: 0, vy: 0, vz: 0, active: false };
  smokeGroup.add(sp);
  trainSteamPuffs.push(sp);
}

// Delicate Curling Hot Coffee & Dungeon Meshi Stew Steam Wisps on the Dining Table!
// Guest cup: Blender (0.34, -0.34, 1.505) -> Three.js (0.34, 1.505, +0.34)
// Host cup:  Blender (0.86, +0.24, 1.505) -> Three.js (0.86, 1.505, -0.24)
// Senshi Stew Pot: Blender (0.42, -0.04, 1.545) -> Three.js (0.42, 1.545, +0.04)
const coffeeSteamPuffs = [];
const coffeeOrigins = [
  { x: 0.34, y: 1.515, z:  0.34, scale: 1.0 },
  { x: 0.86, y: 1.515, z: -0.24, scale: 1.0 },
  { x: 0.42, y: 1.555, z:  0.04, scale: 1.75 },
  { x: -0.36, y: 1.24, z: -0.36, scale: 0.85 }, // Warm cocoa mug held by Chibi Christmas Rem!
];
for (const orig of coffeeOrigins) {
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: steamTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }));
    sp.userData = {
      ox: orig.x, oy: orig.y, oz: orig.z,
      sMul: orig.scale,
      phase: i / 7,
      speed: 0.32 + Math.random() * 0.12,
      sway: Math.random() * Math.PI * 2,
    };
    scene.add(sp);
    coffeeSteamPuffs.push(sp);
  }
}

// =====================================================================
// 11. Cinema-Composed Camera Presets (Foreground Subject + Rich Background!)
// =====================================================================
const CAM_ORDER = ['hero', 'inside', 'window', 'rem', 'feast', 'train', 'backyard', 'tree', 'aerial'];
let activeCamKey = 'hero';

const CAM_PRESETS = {
  // Wide Balanced Hero Panorama (Cabin + 9.2m Tree + Snowman + Reindeer + Sweeping Train + Framed Spruces — never too close!)
  hero:     { pos: new THREE.Vector3(-6.4,  5.20, 26.8), target: new THREE.Vector3(-1.10, 3.20,  1.50) },
  // Open doorway welcome: Chibi Rem + Oak Feast Table + Blazing Fireplace + Panoramic Window!
  inside:   { pos: new THREE.Vector3(-0.84, 1.56,  1.16), target: new THREE.Vector3( 0.22, 1.26, -0.32) },
  // TRUE Inside-Looking-Out Panoramic Window View: Sitting warm inside the cabin gazing out through floor-to-ceiling glass at the snow & Polar Express!
  window:   { pos: new THREE.Vector3( 0.92, 1.62, -0.38), target: new THREE.Vector3( 0.25, 1.48,  8.80) },
  // Chibi Christmas Rem foreground + warm glowing Christmas feast & stone fireplace backdrop!
  rem:      { pos: new THREE.Vector3(-0.68, 1.42,  0.78), target: new THREE.Vector3(-0.20, 1.22, -0.45) },
  // Seated dining feast close-up: steaming coffee + dynamic greeting card + Dungeon Meshi stew + turkey!
  feast:    { pos: new THREE.Vector3( 0.18, 1.78,  1.18), target: new THREE.Vector3( 0.68, 1.46, -0.05) },
  // Middle-earth corner: One Ring + Gandalf's glowing crystal staff + fireplace hearth!
  lotr:     { pos: new THREE.Vector3(-0.18, 1.72,  0.48), target: new THREE.Vector3( 1.28, 1.50, -0.28) },
  // Living 360 Backyard Campfire (right-center) + Moonlit Skating Rink & Tripo Penguin (left-center) + Glowing Cabin Rear!
  backyard: { pos: new THREE.Vector3( 1.55, 3.85, -14.8), target: new THREE.Vector3( 1.25, 0.95, -5.20) },
  plaque:   { pos: new THREE.Vector3(-0.72, 2.42,  6.15), target: new THREE.Vector3(-0.72, 2.74,  3.12) },
  // Giant Christmas Tree (left foreground) paired with Glowing Cabin + Snowman + Railway (right background)!
  tree:     { pos: new THREE.Vector3(-12.2, 3.25, 10.6), target: new THREE.Vector3(-2.75, 3.60,  1.35) },
  // Snowman foreground framed against the warm glowing Christmas Cabin porch & panoramic window!
  snowman:  { pos: new THREE.Vector3(-5.15, 1.82,  9.75), target: new THREE.Vector3(-0.95, 1.85,  2.40) },
  // Reindeer foreground framed against stone chimney, glowing cabin windows & Giant Tree behind!
  reindeer: { pos: new THREE.Vector3( 6.45, 2.35,  9.25), target: new THREE.Vector3(-0.45, 2.15,  1.50) },
  // Full snow-valley aerial diorama view
  aerial:   { pos: new THREE.Vector3(-12.8, 15.2, 24.5), target: new THREE.Vector3(-0.6,  2.30,  1.10) },
};

const btnBackHero = document.getElementById('btn-back-hero');
let camAnim = null;
function setDoorOpen(open, silent = false) {
  doorOpen = open;
  const btnDoor = document.getElementById('btn-door');
  if (btnDoor) {
    btnDoor.classList.toggle('active', doorOpen);
    btnDoor.textContent = doorOpen ? '🚪 关闭大门' : '🚪 推开大门';
  }
  if (!silent) {
    sound.playDoorCreak(doorOpen);
    showToast(doorOpen ? `🚪 大门已为 ${guestName} 推开，屋里热咖啡与烤火鸡正香呢！` : '🚪 木屋大门已轻轻合上，挡住屋外风雪');
  }
}

function isPointInsideCabin(v) {
  return Math.abs(v.x) < 2.55 && v.z > -2.45 && v.z < 1.48 && v.y < 3.45;
}

function flyToPreset(key) {
  activeCamKey = key;
  document.querySelectorAll('.cam-btn').forEach((b) => {
    const isAct = b.dataset.cam === key;
    b.classList.toggle('active', isAct);
    if (isAct) b.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  });
  if (btnBackHero) {
    btnBackHero.classList.toggle('hidden', key === 'hero');
  }
  const targetIsIndoor = key === 'inside' || key === 'feast' || key === 'rem' || key === 'lotr' || key === 'window';
  if (targetIsIndoor) {
    if (!doorOpen) {
      setDoorOpen(true, false);
    } else if (key === 'rem') {
      showToast(`💙 蕾姆正捧着热可可等你，按 ▶ 或点 3D 标记可随时切下一个视角！`, 3400);
    } else if (key === 'feast') {
      showToast(`☕ ${guestName}，点击餐桌上的红色立式贺卡即可拆开你的专属祝福！`, 3400);
    }
  }
  if (key === 'train') {
    followTrain = true;
    camAnim = null;
    return;
  }
  followTrain = false;
  const p = CAM_PRESETS[key];
  if (!p) return;

  const startPos = camera.position.clone();
  const startTgt = controls.target.clone();
  const startIn = isPointInsideCabin(startPos);
  const endIn = isPointInsideCabin(p.pos) || targetIsIndoor;

  // DOORWAY-GUIDED ENTRY / EXIT FLIGHT PATH:
  // Crossing between outdoors and indoors ALWAYS opens the wooden door and glides cleanly THROUGH the doorway (-0.72, 1.56, 1.40) — NEVER through windows or walls!
  if (!startIn && endIn) {
    setDoorOpen(true, false);
    const pts = [startPos];
    if (startPos.z < 2.4) {
      // Starting from backyard or side of cabin -> swing around front yard first so we NEVER clip back/side walls!
      pts.push(new THREE.Vector3(startPos.x >= 0 ? 5.6 : -5.6, 2.35, 6.4));
    }
    pts.push(
      new THREE.Vector3(-0.72, 1.72, 4.35), // Front porch steps directly facing the open door
      new THREE.Vector3(-0.72, 1.62, 2.15), // Stepping onto porch landing
      new THREE.Vector3(-0.72, 1.56, 1.24), // Cleanly THROUGH the open wooden doorway!
      p.pos.clone()
    );
    const tgts = [startTgt];
    if (startPos.z < 2.4) {
      tgts.push(new THREE.Vector3(-0.72, 1.60, 1.40));
    }
    tgts.push(
      new THREE.Vector3(-0.72, 1.54, 0.80),
      new THREE.Vector3(-0.72, 1.48, 0.10),
      new THREE.Vector3(-0.20, 1.38, -0.25),
      p.target.clone()
    );
    camAnim = {
      posCurve: new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5),
      tgtCurve: new THREE.CatmullRomCurve3(tgts, false, 'centripetal', 0.5),
      t: 0,
      duration: startPos.z < 2.4 ? 2.55 : 2.10,
    };
    return;
  }

  if (startIn && !endIn) {
    setDoorOpen(true, false);
    const pts = [
      startPos,
      new THREE.Vector3(-0.72, 1.56, 1.32), // Step back out cleanly through the open doorway!
      new THREE.Vector3(-0.72, 1.72, 3.85), // Clear of porch roof
    ];
    if (p.pos.z < 2.0) {
      pts.push(new THREE.Vector3(p.pos.x >= 0 ? 5.8 : -5.8, 2.55, 6.2));
    }
    pts.push(p.pos.clone());
    const tgts = [
      startTgt,
      new THREE.Vector3(-0.72, 1.58, 3.40),
      new THREE.Vector3(-0.72, 1.85, 1.40),
    ];
    if (p.pos.z < 2.0) {
      tgts.push(new THREE.Vector3(0.0, 1.60, -1.0));
    }
    tgts.push(p.target.clone());
    camAnim = {
      posCurve: new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5),
      tgtCurve: new THREE.CatmullRomCurve3(tgts, false, 'centripetal', 0.5),
      t: 0,
      duration: 1.95,
    };
    return;
  }

  camAnim = {
    startPos,
    startTgt,
    endPos: p.pos.clone(),
    endTgt: p.target.clone(),
    t: 0,
    duration: 1.25,
  };
}

function stepPreset(delta) {
  const idx = CAM_ORDER.indexOf(activeCamKey);
  const nextIdx = ((idx < 0 ? 0 : idx) + delta + CAM_ORDER.length) % CAM_ORDER.length;
  flyToPreset(CAM_ORDER[nextIdx]);
}

const btnCamPrev = document.getElementById('btn-cam-prev');
const btnCamNext = document.getElementById('btn-cam-next');
if (btnCamPrev) btnCamPrev.addEventListener('click', () => { if (typeof stopStoryTour === 'function') stopStoryTour(true); stepPreset(-1); });
if (btnCamNext) btnCamNext.addEventListener('click', () => { if (typeof stopStoryTour === 'function') stopStoryTour(true); stepPreset(1); });
if (btnBackHero) btnBackHero.addEventListener('click', () => { if (typeof stopStoryTour === 'function') stopStoryTour(true); flyToPreset('hero'); });

// Smooth WASD Free-Walk Navigation (never feel stuck inside a close-up!)
const keysDown = new Set();
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'a' || k === 's' || k === 'd') {
    keysDown.add(k);
    camAnim = null;
    followTrain = false;
    if (typeof stopStoryTour === 'function') stopStoryTour(true);
  }
});
window.addEventListener('keyup', (e) => {
  keysDown.delete(e.key.toLowerCase());
});

// Double-click anywhere on empty 3D background to smoothly pull back to Hero Panorama!
renderer.domElement.addEventListener('dblclick', () => {
  if (activeCamKey !== 'hero') {
    flyToPreset('hero');
    showToast('🏔️ 已退回雪夜小镇全景');
  }
});

// Cancel camera flight / train tracking / story tour if user drags manually
controls.addEventListener('start', () => {
  camAnim = null;
  followTrain = false;
  if (typeof stopStoryTour === 'function') stopStoryTour(true);
});

// =====================================================================
// 12. UI Controls & Atmosphere Switcher
// =====================================================================
let fireScale = 1.0;

const MOODS = {
  twilight: {
    top: 0x07132e, mid: 0x132b59, horizon: 0x28497d, fog: 0x162b52, fogD: 0.0115,
    aurora: 0.0, moonCol: 0x9bc4ff, moonInt: 1.45, hemiSky: 0x7ea8ee, hemiInt: 0.92, exp: 1.06,
  },
  aurora: {
    top: 0x051426, mid: 0x0d2e44, horizon: 0x1b4c5e, fog: 0x0f2a3e, fogD: 0.0110,
    aurora: 1.0, moonCol: 0x8be6d4, moonInt: 1.38, hemiSky: 0x5eb8b0, hemiInt: 0.94, exp: 1.08,
  },
  cozy: {
    top: 0x16142e, mid: 0x30264c, horizon: 0x614454, fog: 0x2c243d, fogD: 0.0098,
    aurora: 0.0, moonCol: 0xffdca8, moonInt: 1.42, hemiSky: 0xdca974, hemiInt: 1.02, exp: 1.14,
  },
};
let activeMoodExp = MOODS.cozy.exp;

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
  activeMoodExp = m.exp;
  renderer.toneMappingExposure = m.exp;

  document.querySelectorAll('#mood-buttons .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mood === key);
  });
}

document.querySelectorAll('#mood-buttons .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => setMood(btn.dataset.mood));
});
// Default Atmosphere Filter: Warm Gold Christmas Eve ("暖金平安夜")!
setMood('cozy');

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
  baseBloomStrength = (pct / 100) * 0.75;
});

const sliderFire = document.getElementById('slider-fire');
const valFire = document.getElementById('val-fire');
sliderFire.addEventListener('input', () => {
  const pct = Number(sliderFire.value);
  valFire.textContent = `${pct}%`;
  fireScale = pct / 100;
});

// Toggle buttons
const btnDoor = document.getElementById('btn-door');
if (btnDoor) {
  btnDoor.addEventListener('click', () => setDoorOpen(!doorOpen));
}

// Architectural Dollhouse Cutaway Mode ("🏠 透视屋内" — makes outer log walls & roof crystal-translucent so you can see inside from outside!)
const btnCutaway = document.getElementById('btn-cutaway');
function setCutaway(enabled) {
  cutawayEnabled = enabled;
  for (const obj of cutawayShellMeshes) {
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      if (enabled) {
        if (m.userData._origTransparent === undefined) {
          m.userData._origTransparent = m.transparent;
          m.userData._origOpacity = m.opacity;
          m.userData._origDepthWrite = m.depthWrite;
        }
        m.transparent = true;
        m.opacity = 0.14;
        m.depthWrite = false;
      } else if (m.userData._origTransparent !== undefined) {
        m.transparent = m.userData._origTransparent;
        m.opacity = m.userData._origOpacity;
        m.depthWrite = m.userData._origDepthWrite;
      }
      m.needsUpdate = true;
    }
  }
  if (btnCutaway) {
    btnCutaway.classList.toggle('active', enabled);
    btnCutaway.textContent = enabled ? '🏠 恢复实墙' : '🏠 透视屋内';
  }
  showToast(enabled ? '🏠 建筑透视模式已开启：从全景/火车也能一眼看清屋内的蕾姆与圣诞大餐！' : '🏠 已恢复实木屋顶与原木外墙', 3200);
}
if (btnCutaway) {
  btnCutaway.addEventListener('click', () => setCutaway(!cutawayEnabled));
}

// Mini Christmas Vinyl Music Player Bar + Greeting Card Sync
const musicDock = document.getElementById('music-dock');
const musicTrackName = document.getElementById('music-track-name');
const btnBgm = document.getElementById('btn-bgm');
const btnMusicToggle = document.getElementById('btn-music-toggle');
const btnMusicPrev = document.getElementById('btn-music-prev');
const btnMusicNext = document.getElementById('btn-music-next');
const btnFireSfx = document.getElementById('btn-fire-sfx');
const sliderVol = document.getElementById('slider-vol');
const btnCardBgm = document.getElementById('btn-card-bgm');

function syncMusicPlayerUi() {
  const playing = sound.bgmPlaying;
  if (musicDock) musicDock.classList.toggle('playing', playing);
  if (musicTrackName) musicTrackName.textContent = sound.getCurrentTrack().title;
  if (btnMusicToggle) btnMusicToggle.textContent = playing ? '⏸' : '▶';
  if (btnCardBgm) {
    btnCardBgm.classList.toggle('active', playing);
    btnCardBgm.textContent = playing ? '🔇 暂停圣诞音乐' : '🎵 开启圣诞音乐';
  }
}
syncMusicPlayerUi();

function handleBgmToggle() {
  const playing = sound.toggleMusicBox();
  syncMusicPlayerUi();
  showToast(playing ? `🎵 正在播放：${sound.getCurrentTrack().title}` : '🔇 圣诞背景音乐已暂停');
}
if (btnBgm) btnBgm.addEventListener('click', handleBgmToggle);
if (btnMusicToggle) btnMusicToggle.addEventListener('click', handleBgmToggle);
if (btnCardBgm) btnCardBgm.addEventListener('click', handleBgmToggle);
if (btnMusicPrev) {
  btnMusicPrev.addEventListener('click', () => {
    sound.prevTrack(true);
    showToast(`⏮ 切歌：${sound.getCurrentTrack().title}`);
  });
}
if (btnMusicNext) {
  btnMusicNext.addEventListener('click', () => {
    sound.nextTrack(true);
    showToast(`⏭ 切歌：${sound.getCurrentTrack().title}`);
  });
}
if (btnFireSfx) {
  btnFireSfx.addEventListener('click', () => {
    const on = sound.toggleFireplaceAmbience();
    btnFireSfx.classList.toggle('active', on);
    showToast(on ? '🔥 壁炉橡木柴火噼啪白噪音已开启' : '🔇 壁炉柴火声已静音');
  });
}
if (sliderVol) {
  sliderVol.addEventListener('input', () => {
    sound.setVolume(Number(sliderVol.value) / 100);
  });
}

// =====================================================================
// 12B. 3D Spatial Floating Interactive Hotspots (GitHub Three.js Showcase Style!)
// =====================================================================
const hotspotLayer = document.getElementById('hotspot-layer');
let hotspotsEnabled = true;
const HS_CONFIG = [
  // Front-only doorway pin (ONLY visible outside in front of cabin when door is closed!)
  { id: 'door',     label: '推开木门',   icon: '🚪', pos: new THREE.Vector3(-0.72, 1.85,  1.48), scope: 'outdoor', frontOnly: true, hideWhenDoorOpen: true, maxDist: 17, nearDist: 10, theme: '',              onClick: () => flyToPreset('inside') },
  // Live locomotive pin (ONLY visible when locomotive is in sight, not behind cabin, and not already chasing!)
  { id: 'train',    label: '极地特快',   icon: '🚂', pos: new THREE.Vector3( 0,    2.4,   0   ), scope: 'outdoor', dynamicTrain: true, hideOnCam: 'train', maxDist: 24, nearDist: 15, theme: '',          onClick: () => { flyToPreset('train'); triggerInteraction('train'); } },
  { id: 'tree',     label: '圣诞树许愿墙', icon: '🎄', pos: new THREE.Vector3(-5.65, 5.20,  2.05), scope: 'outdoor', maxDist: 28, nearDist: 16, theme: '',              onClick: () => { flyToPreset('tree'); openWishModal(); } },
  // Backyard interactive pins (ONLY visible when looking at the backyard / side-yard without cabin occlusion!)
  { id: 'campfire', label: '后院篝火',   icon: '🔥', pos: new THREE.Vector3(-1.60, 1.25, -5.80), scope: 'outdoor', maxDist: 17, nearDist: 11, theme: '',              onClick: () => { flyToPreset('backyard'); triggerInteraction('campfire'); } },
  { id: 'skaters',  label: '月光冰湖',   icon: '⛸️', pos: new THREE.Vector3( 3.80, 1.15, -5.20), scope: 'outdoor', maxDist: 17, nearDist: 11, theme: 'theme-ice',     onClick: () => { flyToPreset('backyard'); triggerInteraction('skaters'); } },
  { id: 'bell',     label: '敲钟放烟花', icon: '🔔', pos: new THREE.Vector3( 5.60, 2.55, -1.40), scope: 'outdoor', maxDist: 18, nearDist: 11, theme: '',              onClick: () => triggerInteraction('bell') },
  // Indoor pins (ONLY visible inside the cabin when close & not already zoomed onto that exact item!)
  { id: 'rem',      label: '圣诞蕾姆',   icon: '💙', pos: new THREE.Vector3(-0.34, 1.86, -0.54), scope: 'indoor',  hideOnCam: 'rem',   maxDist: 3.8, nearDist: 2.3, theme: 'theme-ice',     onClick: () => { flyToPreset('rem'); triggerInteraction('rem'); } },
  { id: 'card',     label: '专属贺卡',   icon: '💌', pos: new THREE.Vector3( 0.60, 1.66,  0.40), scope: 'indoor',  maxDist: 3.6, nearDist: 2.2, theme: 'theme-crimson', onClick: () => { flyToPreset('feast'); openCardModal(); } },
  { id: 'meshi',    label: '迷宫饭浓汤', icon: '🍲', pos: new THREE.Vector3( 0.42, 1.72,  0.04), scope: 'indoor',  maxDist: 3.2, nearDist: 2.0, theme: '',              onClick: () => { flyToPreset('feast'); triggerInteraction('meshi'); } },
  { id: 'ring',     label: '至尊魔戒',   icon: '💍', pos: new THREE.Vector3( 1.28, 1.56, -0.22), scope: 'indoor',  hideOnCam: 'lotr',  maxDist: 3.4, nearDist: 2.1, theme: '',              onClick: () => { flyToPreset('lotr'); triggerInteraction('ring'); } },
  { id: 'sting',    label: '精灵刺针',   icon: '⚔️', pos: new THREE.Vector3(-2.02, 2.16,  0.35), scope: 'indoor',  maxDist: 3.4, nearDist: 2.2, theme: 'theme-ice',     onClick: () => { triggerInteraction('sting'); } },
  { id: 'exit',     label: '走出屋外',   icon: '🏔️', pos: new THREE.Vector3(-0.78, 1.92,  1.36), scope: 'indoor',  maxDist: 4.0, nearDist: 2.6, theme: 'theme-ice',     onClick: () => flyToPreset('hero') },
];

// Fast ray-vs-cabin AABB occlusion check so outdoor pins behind the cabin NEVER bleed through log walls!
const cabinOccluderBox = new THREE.Box3(new THREE.Vector3(-2.85, 0.2, -2.85), new THREE.Vector3(2.85, 4.9, 1.65));
const _occRay = new THREE.Ray();
const _occHit = new THREE.Vector3();
const _occBoxPt = new THREE.Vector3();
function isBlockedByCabin(camPos, targetPos) {
  const dir = _occHit.subVectors(targetPos, camPos);
  const dist = dir.length();
  if (dist < 0.2) return false;
  _occRay.origin.copy(camPos);
  _occRay.direction.copy(dir).divideScalar(dist);
  const hitPt = _occRay.intersectBox(cabinOccluderBox, _occBoxPt);
  if (!hitPt) return false;
  return camPos.distanceTo(hitPt) < dist - 0.6;
}

const hotspotNodes = [];
if (hotspotLayer) {
  for (const cfg of HS_CONFIG) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `hs-pin compact ${cfg.theme}`.trim();
    el.innerHTML = `<span class="hs-dot"></span><span class="hs-label">${cfg.icon} ${cfg.label}</span>`;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof stopStoryTour === 'function') stopStoryTour(true);
      cfg.onClick();
    });
    hotspotLayer.appendChild(el);
    hotspotNodes.push({ cfg, el });
  }
}

const btnHotspots = document.getElementById('btn-hotspots');
if (btnHotspots && hotspotLayer) {
  btnHotspots.addEventListener('click', () => {
    hotspotsEnabled = !hotspotsEnabled;
    btnHotspots.classList.toggle('active', hotspotsEnabled);
    hotspotLayer.classList.toggle('hotspots-off', !hotspotsEnabled);
    showToast(hotspotsEnabled ? '📍 3D 空间探索标记已显示' : '📍 3D 空间标记已隐藏');
  });
}

// =====================================================================
// 12C. Guided 6-Chapter Cinematic Story Tour (three-story-controls inspired!)
// =====================================================================
const tourCaption = document.getElementById('tour-caption');
const tourStepBadge = document.getElementById('tour-step-badge');
const tourTitleEl = document.getElementById('tour-title');
const tourDescEl = document.getElementById('tour-desc');
const btnTour = document.getElementById('btn-tour');
const btnStopTour = document.getElementById('btn-stop-tour');

let tourRunning = false;
let tourTimer = null;

function getStoryChapters() {
  return [
    {
      cam: 'hero', duration: 5200, title: '雪夜小镇全景',
      desc: '蓝调冬夜雪花纷飞，「饥饿状态的食物」林中小屋暖灯初上，极地特快正绕着 9 米圣诞树徐徐前行。',
      action: () => {},
    },
    {
      cam: 'inside', duration: 5200, title: '推开雕花木门',
      desc: `雕花木门为你缓缓向内推开，壁炉里的橡木柴火噼啪作响，扑面而来的是烤火鸡与现磨咖啡的香气。`,
      action: () => setDoorOpen(true, false),
    },
    {
      cam: 'rem', duration: 5400, title: '圣诞装蕾姆微笑迎客',
      desc: `圣诞女仆斗篷装的 Q版蕾姆正捧着冒热气的热可可站在地毯旁，笑盈盈迎接远道而来的 ${guestName}。`,
      action: () => sound.playSparkle(),
    },
    {
      cam: 'feast', duration: 5800, title: '迷宫饭浓汤 · 圣诞大餐 · 专属贺卡',
      desc: `橡木餐桌上摆满森西的红龙行走菇浓汤、金黄烤火鸡与拉花热咖啡，手边立着写有「${guestName}」名字的圣诞贺卡。`,
      action: () => {},
    },
    {
      cam: 'lotr', duration: 5200, title: '中土奇幻彩蛋 · 至尊魔戒与法杖',
      desc: '餐桌一角的丝绒垫上静卧着微燃精灵火光的至尊魔戒，壁炉旁倚靠着甘道夫的星光巫师杖，木墙上挂着精灵短剑「刺针」。',
      action: () => { ringFlareTimer = 3.5; sound.playBell(440, 0.7, 0.06); },
    },
    {
      cam: 'train', duration: 6400, title: '极地特快 · 下一站「饥饿状态的食物 站」',
      desc: '汽笛划破雪夜长空，跟随机车沿内圈雪道零遮挡穿越圣诞村，祝你圣诞快乐、胃暖心暖！',
      action: () => { sound.playTrainWhistle(); steamBurstTimer = 3.0; },
    },
  ];
}

function stopStoryTour(silent = false) {
  if (!tourRunning) return;
  tourRunning = false;
  if (tourTimer) clearTimeout(tourTimer);
  tourTimer = null;
  if (tourCaption) tourCaption.classList.add('hidden');
  if (btnTour) {
    btnTour.classList.remove('active');
    btnTour.textContent = '🎬 沉浸巡礼';
  }
  if (!silent) showToast('🎬 已退出沉浸巡礼，现在可自由探索');
}

function startStoryTour() {
  if (tourRunning) {
    stopStoryTour(false);
    return;
  }
  const chapters = getStoryChapters();
  tourRunning = true;
  if (btnTour) {
    btnTour.classList.add('active');
    btnTour.textContent = '⏹ 停止巡礼';
  }
  if (tourCaption) tourCaption.classList.remove('hidden');

  let step = 0;
  const runStep = () => {
    if (!tourRunning) return;
    if (step >= chapters.length) {
      stopStoryTour(true);
      showToast('✨ 圣诞小屋沉浸巡礼完毕，点击任意 3D 标记继续互动吧！', 3600);
      return;
    }
    const ch = chapters[step];
    if (tourStepBadge) tourStepBadge.textContent = `${step + 1} / ${chapters.length}`;
    if (tourTitleEl) tourTitleEl.textContent = ch.title;
    if (tourDescEl) tourDescEl.textContent = ch.desc;
    flyToPreset(ch.cam);
    if (ch.action) ch.action();
    step++;
    tourTimer = setTimeout(runStep, ch.duration);
  };
  runStep();
}

if (btnTour) btnTour.addEventListener('click', startStoryTour);
if (btnStopTour) btnStopTour.addEventListener('click', () => stopStoryTour(false));

// Welcome Name-Entry Modal & Dynamic Personalized Greeting Card Modal
const welcomeModal = document.getElementById('welcome-modal');
const welcomeForm = document.getElementById('welcome-form');
const inputGuestName = document.getElementById('input-guest-name');
const btnWelcomeOutside = document.getElementById('btn-welcome-outside');
const btnGuestBadge = document.getElementById('btn-guest-badge');

function openWelcomeModal() {
  if (!welcomeModal) return;
  if (inputGuestName) {
    inputGuestName.value = guestName === '亲爱的朋友' ? '' : guestName;
  }
  welcomeModal.classList.remove('hidden');
  setTimeout(() => inputGuestName && inputGuestName.focus(), 80);
}
function closeWelcomeModal() {
  if (welcomeModal) welcomeModal.classList.add('hidden');
}

if (welcomeForm) {
  welcomeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const typed = (inputGuestName?.value || '').trim();
    applyGuestName(typed || '亲爱的朋友', true);
    closeWelcomeModal();
    sound.playSparkle();
    flyToPreset('feast');
    showToast(`🎄 欢迎 ${guestName}！餐桌上已放好写着你名字的圣诞贺卡与热咖啡 ☕`, 3800);
  });
}
if (btnWelcomeOutside) {
  btnWelcomeOutside.addEventListener('click', () => {
    const typed = (inputGuestName?.value || '').trim();
    if (typed) applyGuestName(typed, true);
    closeWelcomeModal();
    showToast(`❄️ 欢迎 ${guestName}！随时点击大门或底部「☕ 餐桌大餐与贺卡」进屋拆贺卡`, 3400);
  });
}
const welcomeCloseBg = document.getElementById('welcome-close-bg');
if (welcomeCloseBg) welcomeCloseBg.addEventListener('click', closeWelcomeModal);
if (btnGuestBadge) btnGuestBadge.addEventListener('click', openWelcomeModal);

const cardModal = document.getElementById('card-modal');
const cardEnvelopeStage = document.getElementById('card-envelope-stage');
const cardLetterStage = document.getElementById('card-letter-stage');
let cardUnsealTimer = null;

function resetCardToSealed() {
  if (cardUnsealTimer) { clearTimeout(cardUnsealTimer); cardUnsealTimer = null; }
  if (cardEnvelopeStage) {
    cardEnvelopeStage.classList.remove('hidden', 'is-opening');
  }
  if (cardLetterStage) {
    cardLetterStage.classList.add('hidden');
  }
}

function unsealGreetingCard() {
  if (!cardEnvelopeStage || cardEnvelopeStage.classList.contains('is-opening')) return;
  sound.playSparkle();
  sound.playBell(880.0, 0.45, 0.05);
  cardEnvelopeStage.classList.add('is-opening');
  cardUnsealTimer = setTimeout(() => {
    cardEnvelopeStage.classList.add('hidden');
    if (cardLetterStage) cardLetterStage.classList.remove('hidden');
  }, 560);
}

function openCardModal() {
  applyGuestName(guestName, false);
  resetCardToSealed();
  sound.playBell(659.25, 0.35, 0.04);
  if (cardModal) cardModal.classList.remove('hidden');
}
function closeCardModal() {
  if (cardUnsealTimer) { clearTimeout(cardUnsealTimer); cardUnsealTimer = null; }
  if (cardModal) cardModal.classList.add('hidden');
}
if (cardEnvelopeStage) {
  cardEnvelopeStage.addEventListener('click', unsealGreetingCard);
  cardEnvelopeStage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); unsealGreetingCard(); }
  });
}
const btnCardReseal = document.getElementById('btn-card-reseal');
if (btnCardReseal) {
  btnCardReseal.addEventListener('click', () => {
    sound.playBell(523.25, 0.3, 0.04);
    resetCardToSealed();
  });
}

const btnCard = document.getElementById('btn-card');
if (btnCard) btnCard.addEventListener('click', openCardModal);
const btnCloseCard = document.getElementById('btn-close-card');
if (btnCloseCard) btnCloseCard.addEventListener('click', closeCardModal);
const cardCloseBg = document.getElementById('card-close-bg');
if (cardCloseBg) cardCloseBg.addEventListener('click', closeCardModal);

const btnCardRename = document.getElementById('btn-card-rename');
if (btnCardRename) {
  btnCardRename.addEventListener('click', () => {
    closeCardModal();
    openWelcomeModal();
  });
}
const btnCardShare = document.getElementById('btn-card-share');
if (btnCardShare) {
  btnCardShare.addEventListener('click', async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?to=${encodeURIComponent(guestName)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(`🔗 已复制「致 ${guestName}」的专属贺卡链接！`, 3000);
    } catch {
      showToast(`🔗 专属链接参数：?to=${guestName}`, 3200);
    }
  });
}

// =====================================================================
// 12D. Interactive 3D Christmas Tree Wish & Guestbook System (Shared + Persistent!)
// =====================================================================
const WISH_LOCAL_KEY = 'christmas_tree_wishes_v1';
// Shared guestbook API (EdgeOne Pages Function + KV, see functions/api/wishes.js).
// On the EdgeOne mirror the API is same-origin. On the GitHub Pages mirror it
// must point at the EdgeOne domain: fill WISH_API_REMOTE once that domain is
// known, e.g. 'https://christmas-cabin-3d.edgeone.app/api/wishes'.
const WISH_API_REMOTE = 'https://christmas-cabin-3d-e6v.pages.dev/api/wishes';
const WISH_API = (location.hostname.endsWith('.github.io') && WISH_API_REMOTE)
  ? WISH_API_REMOTE
  : './api/wishes';
const ORN_EMOJI = { apple: '🍎', star: '⭐', stocking: '🧦', snowflake: '❄️' };
const DEFAULT_WISHES = [
  { id: 'seed-1', name: '饥饿状态的食物', message: '欢迎来到我的冬日林中圣诞小屋！推门进来喝杯热咖啡、吃顿圣诞大餐，愿新的一年胃暖心暖、万事顺意！', ornament: 'apple', createdAt: '2026-12-24 20:00' },
  { id: 'seed-2', name: '蕾姆', message: 'メリークリスマス、ご主人様！热可可和红苹果都准备好了，不管外面的雪下多大，屋里永远为你留着最暖的灯火。', ornament: 'snowflake', createdAt: '2026-12-24 20:15' },
  { id: 'seed-3', name: '森西 · 迷宫饭', message: '行走菇炖红龙肉浓汤已经咕嘟冒泡啦！好好吃饭可是生者的特权，圣诞夜一定要吃得热乎乎的！', ornament: 'star', createdAt: '2026-12-24 20:30' },
  { id: 'seed-4', name: '极地特快列车长', message: '下一站「饥饿状态的食物 站」！只要心怀期待，铃铛的声音就会一直为你响起，圣诞快乐！', ornament: 'stocking', createdAt: '2026-12-24 21:00' },
];

let treeWishes = [];
let selectedWishOrnament = 'apple';
const treeWishOrnamentsGroup = new THREE.Group();
scene.add(treeWishOrnamentsGroup);
const treeWishHitProxies = [];

const matWishStar = new THREE.MeshStandardMaterial({ color: 0xffd65a, emissive: 0xffaa24, emissiveIntensity: 1.35, roughness: 0.25, metalness: 0.72 });
const matWishSnow = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x5cb8ff, emissiveIntensity: 1.25, roughness: 0.18, metalness: 0.35 });

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function build3DTreeWishOrnaments() {
  // Remove old ornaments & hit proxies cleanly
  while (treeWishOrnamentsGroup.children.length > 0) {
    treeWishOrnamentsGroup.remove(treeWishOrnamentsGroup.children[0]);
  }
  while (treeWishHitProxies.length > 0) {
    const oldHit = treeWishHitProxies.pop();
    const idx = clickableTargets.indexOf(oldHit);
    if (idx >= 0) clickableTargets.splice(idx, 1);
  }

  // Hang up to 28 glowing 3D ornaments in a golden-angle spiral on the 9.2m Giant Christmas Tree (-5.65, y, 2.05)!
  const cx = -5.65, cz = 2.05;
  const maxShow = Math.min(treeWishes.length, 28);
  for (let i = 0; i < maxShow; i++) {
    const w = treeWishes[i];
    const t = maxShow <= 1 ? 0.45 : i / Math.max(maxShow, 8);
    const y = 2.15 + Math.min(1, t) * 4.85;
    // Outer cone radius of the 9.2m Giant Tree tapers smoothly from ~2.55m at y=2.15 to ~0.78m at y=7.0!
    const r = 2.58 - ((y - 2.15) / 4.85) * 1.78;
    const ang = i * 2.39996 + 0.55; // Golden angle so wishes spread evenly around all sides of the tree!
    const wx = cx + Math.cos(ang) * r;
    const wz = cz + Math.sin(ang) * r;

    const holder = new THREE.Group();
    holder.position.set(wx, y, wz);
    holder.rotation.y = Math.atan2(wx - cx, wz - cz);
    holder.userData.swayPhase = i * 1.3;

    let meshObj;
    if (w.ornament === 'apple') {
      meshObj = createChristmasApple(1.85, true);
    } else if (w.ornament === 'stocking') {
      meshObj = createChristmasStocking(0xd6242c, 0xfaf5eb, 0.86);
    } else if (w.ornament === 'snowflake') {
      meshObj = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), matWishSnow);
    } else {
      meshObj = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), matWishStar);
    }
    holder.add(meshObj);

    // Subtle warm hanging glow bead
    const hitSphere = new THREE.Mesh(new THREE.SphereGeometry(0.30, 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hitSphere.userData.interact = 'wish_ornament';
    hitSphere.userData.wish = w;
    holder.add(hitSphere);
    clickableTargets.push(hitSphere);
    treeWishHitProxies.push(hitSphere);

    treeWishOrnamentsGroup.add(holder);
  }
}

function renderWishWall() {
  const listEl = document.getElementById('wish-list');
  const countEl = document.getElementById('wish-count-badge');
  if (countEl) countEl.textContent = String(treeWishes.length);
  // Update live wish count on the 3D Giant Christmas Tree floating pin!
  const treePin = hotspotNodes.find((n) => n.cfg.id === 'tree');
  if (treePin) {
    const lbl = treePin.el.querySelector('.hs-label');
    if (lbl) lbl.textContent = `🎄 圣诞树心愿墙 (${treeWishes.length})`;
  }
  if (!listEl) return;
  listEl.innerHTML = treeWishes.map((w) => {
    const em = ORN_EMOJI[w.ornament] || '⭐';
    return `
      <div class="wish-item">
        <div class="wish-item-badge">${em}</div>
        <div class="wish-item-body">
          <div class="wish-item-meta">
            <span class="wish-item-name">${escapeHtml(w.name)}</span>
            <span class="wish-item-time">${escapeHtml(w.createdAt || '')}</span>
          </div>
          <div class="wish-item-text">${escapeHtml(w.message)}</div>
        </div>
      </div>
    `;
  }).join('');
  build3DTreeWishOrnaments();
}

function readLocalWishes() {
  try {
    const saved = JSON.parse(localStorage.getItem(WISH_LOCAL_KEY) || 'null');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

async function postWishToServer(wish) {
  const resp = await fetch(WISH_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: wish.name,
      message: wish.message,
      ornament: wish.ornament,
      clientId: wish.id,
    }),
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  return data && Array.isArray(data.wishes) ? data.wishes : null;
}

let wishSyncInFlight = false;
async function loadTreeWishes() {
  const localWishes = readLocalWishes();
  try {
    const resp = await fetch(WISH_API, { cache: 'no-store' });
    if (resp.ok) {
      const data = await resp.json();
      if (data && Array.isArray(data.wishes)) {
        treeWishes = data.wishes;
        // Auto-upload wishes written earlier while only local storage existed
        // (excluding seeds and anything the server already has). The server
        // dedupes by clientId, so re-uploads cannot create duplicates.
        const serverIds = new Set(treeWishes.map((w) => w.id));
        const localOnly = localWishes.filter(
          (w) => w && w.id && !String(w.id).startsWith('seed-') && !serverIds.has(w.id) && w.message
        );
        if (localOnly.length > 0 && !wishSyncInFlight) {
          wishSyncInFlight = true;
          try {
            for (const wish of localOnly) {
              const updated = await postWishToServer(wish);
              if (updated) treeWishes = updated;
            }
          } catch {}
          wishSyncInFlight = false;
        }
        try { localStorage.setItem(WISH_LOCAL_KEY, JSON.stringify(treeWishes)); } catch {}
        renderWishWall();
        return;
      }
    }
  } catch {}
  // Seamless fallback for static/offline hosting (e.g. GitHub Pages)
  treeWishes = localWishes.length > 0 ? localWishes : [...DEFAULT_WISHES];
  renderWishWall();
}

const wishModal = document.getElementById('wish-modal');
const wishForm = document.getElementById('wish-form');
const wishNameInput = document.getElementById('wish-name-input');
const wishMsgInput = document.getElementById('wish-msg-input');

function openWishModal() {
  if (wishNameInput && !wishNameInput.value.trim() && guestName && guestName !== '亲爱的朋友') {
    wishNameInput.value = guestName;
  }
  sound.playSparkle();
  if (wishModal) wishModal.classList.remove('hidden');
  loadTreeWishes();
}
function closeWishModal() {
  if (wishModal) wishModal.classList.add('hidden');
}

const btnWishTree = document.getElementById('btn-wish-tree');
if (btnWishTree) btnWishTree.addEventListener('click', () => { flyToPreset('tree'); openWishModal(); });
const btnCloseWish = document.getElementById('btn-close-wish');
if (btnCloseWish) btnCloseWish.addEventListener('click', closeWishModal);
const wishCloseBg = document.getElementById('wish-close-bg');
if (wishCloseBg) wishCloseBg.addEventListener('click', closeWishModal);

document.querySelectorAll('#wish-orn-picker .orn-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedWishOrnament = btn.dataset.orn || 'apple';
    document.querySelectorAll('#wish-orn-picker .orn-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });
});

if (wishForm) {
  wishForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = (wishNameInput?.value || guestName || '雪夜来客').trim().slice(0, 18) || '雪夜来客';
    const message = (wishMsgInput?.value || '').trim().slice(0, 120);
    if (!message) return;

    const clientId = `wish-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let savedViaServer = false;
    try {
      const updated = await postWishToServer({
        id: clientId, name, message, ornament: selectedWishOrnament,
      });
      if (updated) {
        treeWishes = updated;
        savedViaServer = true;
      }
    } catch {}

    if (!savedViaServer) {
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const createdAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
      treeWishes.unshift({ id: clientId, name, message, ornament: selectedWishOrnament, createdAt });
    }
    try { localStorage.setItem(WISH_LOCAL_KEY, JSON.stringify(treeWishes)); } catch {}

    if (wishMsgInput) wishMsgInput.value = '';
    renderWishWall();
    sound.playSparkle();
    sound.playBell(880.0, 0.5, 0.06);
    launchChristmasFirework(new THREE.Vector3(-5.65, 9.8, 2.05), 0.72);
    if (savedViaServer) {
      showToast(`🎄 ${name} 的心愿已挂上 9 米圣诞树！(${ORN_EMOJI[selectedWishOrnament] || '⭐'})`, 4000);
    } else {
      showToast(`🎄 ${name} 的心愿仅保存在本机，联网后打开会自动补传`, 4600);
    }
  });
}

loadTreeWishes();

const btnFirework = document.getElementById('btn-firework');
if (btnFirework) {
  btnFirework.addEventListener('click', () => {
    launchChristmasFirework();
    setTimeout(() => launchChristmasFirework(), 320);
    showToast(`🎆 圣诞夜空烟花绽放！祝 ${guestName} 圣诞快乐！`, 3000);
  });
}

const btnTrain = document.getElementById('btn-train');
if (btnTrain) {
  btnTrain.addEventListener('click', () => {
    trainRunning = !trainRunning;
    btnTrain.classList.toggle('active', trainRunning);
    btnTrain.textContent = trainRunning ? '🚂 列车运行' : '🚂 列车已停';
  });
}

// 3D Raycaster Interactive Easter Eggs (Drag-Safe for Desktop & Mobile Touch!)
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let downX = 0, downY = 0;

function cycleTreeLights() {
  treeLightMode = (treeLightMode + 1) % TREE_LIGHT_MODES.length;
  const mode = TREE_LIGHT_MODES[treeLightMode];
  treeFairyMats.forEach((m, idx) => {
    m.emissive.setHex(mode.colors[idx % mode.colors.length]);
  });
  sound.playSparkle();
  showToast(`🎄 巨型圣诞树彩灯切换：${mode.name}`);
}

function triggerInteraction(kind) {
  if (kind === 'door') {
    setDoorOpen(!doorOpen);
  } else if (kind === 'plaque') {
    sound.playSparkle();
    showToast('🪵 专属门牌：「饥饿状态的食物」— 今晚圣诞大餐管饱！');
    flyToPreset('plaque');
  } else if (kind === 'train') {
    sound.playTrainWhistle();
    steamBurstTimer = 2.6;
    showToast('🚂 呜——极地特快鸣笛致意！下一站：饥饿状态的食物 站');
  } else if (kind === 'fireplace') {
    const roaring = fireScale < 1.35;
    fireScale = roaring ? 1.55 : 0.75;
    sliderFire.value = String(Math.round(fireScale * 100));
    valFire.textContent = `${Math.round(fireScale * 100)}%`;
    sound.playBell(roaring ? 523.25 : 392.0, 0.4, 0.06);
    showToast(roaring ? '🔥 添了一把橡木柴！壁炉燃起熊熊暖火' : '🕯️ 壁炉调为柔和微光模式');
  } else if (kind === 'tree') {
    cycleTreeLights();
  } else if (kind === 'rem') {
    remAnimTimer = 2.6;
    sound.playSparkle();
    playRemJapaneseVoice();
    // Burst of delicate ice-blue snow sparkles right beside Chibi Rem!
    launchChristmasFirework(new THREE.Vector3(-0.34, 1.55, -0.54), 0.16);
    showToast(`💙 蕾姆：「メリークリスマス、ご主人様！欢迎回来 ${guestName}，热可可和圣诞大餐已备好~」`, 4400);
  } else if (kind === 'reindeer') {
    reindeerAnimTimer = 2.2;
    sound.playSparkle();
    showToast('🦌 圣诞驯鹿抖落鹿角上的晶莹雪花，叮当响起雪橇铃声！', 3400);
  } else if (kind === 'snowman') {
    snowmanAnimTimer = 2.2;
    sound.playBell(783.99, 0.45, 0.06);
    showToast('⛄ 胖雪人开心地扭了扭红围巾，抖落一身蓬松雪花！', 3200);
  } else if (kind === 'card') {
    openCardModal();
  } else if (kind === 'meshi') {
    sound.playSparkle();
    showToast(`🍲 迷宫饭特供「行走菇炖红龙肉浓汤」咕嘟冒泡！森西提示：吃饭可是生者的特权！`, 3600);
  } else if (kind === 'ring') {
    ringFlareTimer = 3.2;
    sound.playBell(293.66, 0.9, 0.08);
    sound.playBell(440.0, 0.8, 0.06);
    showToast(`💍 至尊魔戒在炉火微光下浮现出精灵火文：「One Ring to rule them all…」`, 3600);
  } else if (kind === 'sting') {
    stingFlareTimer = 3.4;
    sound.playBell(880.0, 0.7, 0.07);
    sound.playBell(1318.5, 0.6, 0.05);
    showToast(`⚔️ 精灵短剑「刺针」亮起幽蓝微光——检测到门外有嘴馋的哥布林在偷看圣诞大餐！`, 3600);
  } else if (kind === 'staff') {
    sound.playSparkle();
    showToast(`🧙‍♂️ 甘道夫的灰袍巫师杖泛起星光：「You shall not pass… 除了来吃大餐的 ${guestName}！」`, 3600);
  } else if (kind === 'redbook') {
    sound.playBell(523.25, 0.5, 0.06);
    showToast(`📖 《西境红皮书》：从袋底洞到「饥饿状态的食物」的圣诞小屋，一段温暖奇幻之旅`, 3400);
  } else if (kind === 'campfire') {
    campfireSparkBoost = 2.8;
    sound.playBell(392.0, 0.5, 0.06);
    showToast('🔥 往后院篝火添了根松木！火星飞向雪夜，烤棉花糖香喷喷~', 3400);
  } else if (kind === 'skaters') {
    skaterSpinBoost = 3.2;
    sound.playSparkle();
    showToast('⛸️ Tripo 4K 滑冰小企鹅在月光冰湖上转了个漂亮的后外点冰跳，红围巾飞扬！', 3400);
  } else if (kind === 'santa') {
    sound.playSparkle();
    launchChristmasFirework(new THREE.Vector3(1.8, 17.5, -24.0), 1.0);
    showToast(`🎅 圣诞老人正驾着驯鹿雪橇掠过明月，把平安夜大礼送往「饥饿状态的食物」小屋！`, 4000);
  } else if (kind === 'apple') {
    sound.playBell(659.25, 0.5, 0.06);
    showToast(`🍎 亮晶晶的平安夜红苹果！祝 ${guestName} 岁岁平安、甜甜蜜蜜！`, 3600);
  } else if (kind === 'stocking') {
    sound.playBell(783.99, 0.45, 0.06);
    showToast(`🧦 门廊挂满鼓鼓囊囊的圣诞袜，里面塞着拐杖糖和圣诞老人的神秘小礼物！`, 3600);
  } else if (kind === 'bunny') {
    snowBunnies.forEach((b) => { b.userData.boost = 1.8; });
    sound.playBell(1046.5, 0.35, 0.05);
    showToast('🐇 雪地小白兔竖起长耳朵蹦得好高，抖落一身蓬松雪花！', 3200);
  } else if (kind === 'bell' || kind === 'firework') {
    wishingBellVel = 5.5;
    launchChristmasFirework();
    setTimeout(() => launchChristmasFirework(), 340);
    showToast(`🔔 圣诞许愿钟敲响！夜空为 ${guestName} 绽放圣诞烟花 🎆`, 3600);
  } else if (kind === 'coffee') {
    sound.playSparkle();
    showToast(`☕ 现磨拉花热咖啡正冒着白气！${guestName}，快趁热喝一口暖暖身子~`, 3200);
  } else if (kind === 'feast') {
    sound.playSparkle();
    showToast(`🍗 圣诞大餐管饱：金黄烤火鸡 + 树根蛋糕 + 格子派 + 热红酒 + 姜饼人！`, 3200);
  }
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  downX = e.clientX;
  downY = e.clientY;
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
  if (dist > 8 || clickableTargets.length === 0) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(clickableTargets, false);
  if (hits.length > 0 && hits[0].object.userData.interact) {
    if (hits[0].object.userData.interact === 'wish_ornament' && hits[0].object.userData.wish) {
      const w = hits[0].object.userData.wish;
      sound.playBell(880.0, 0.4, 0.05);
      showToast(`${ORN_EMOJI[w.ornament] || '⭐'} ${w.name} 的圣诞树留言：「${w.message}」`, 4600);
    } else {
      triggerInteraction(hits[0].object.userData.interact);
    }
  }
});

if (!isMobile) {
  let lastHoverCheck = 0;
  renderer.domElement.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - lastHoverCheck < 110 || clickableTargets.length === 0) return;
    lastHoverCheck = now;
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(clickableTargets, false);
    wrap.classList.toggle('can-click', hits.length > 0);
  });
}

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
// Auto-collapse right control drawer on phones & medium windows so the 3D cabin & reindeer shine unobstructed!
if (isMobile || window.innerWidth < 1180) {
  setCollapsed(true);
}

const btnHideHud = document.getElementById('btn-hide-hud');
const btnHideHudInline = document.getElementById('btn-hide-hud-inline');
function toggleHud() {
  const hidden = document.body.classList.toggle('hud-hidden');
  if (btnHideHud) btnHideHud.textContent = hidden ? '👁️ 显示控制' : '👁️ 纯净';
}
if (btnHideHud) btnHideHud.addEventListener('click', toggleHud);
if (btnHideHudInline) {
  btnHideHudInline.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleHud();
  });
}
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.key === 'h' || e.key === 'H') toggleHud();
  if (e.key === 'o' || e.key === 'O') setDoorOpen(!doorOpen);
  if (e.key === 'ArrowRight') { if (typeof stopStoryTour === 'function') stopStoryTour(true); stepPreset(1); }
  if (e.key === 'ArrowLeft')  { if (typeof stopStoryTour === 'function') stopStoryTour(true); stepPreset(-1); }
  if (e.key === ' ') {
    e.preventDefault();
    if (typeof stopStoryTour === 'function') stopStoryTour(true);
    flyToPreset('hero');
  }
  if (e.key === 'Escape') {
    galleryModal.classList.add('hidden');
    closeCardModal();
    closeWelcomeModal();
    stopStoryTour(true);
  }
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
let currentGallerySrc = './gallery/polar_hero.png';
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
// Pre-allocated scratch vectors for ZERO per-frame GC pauses in animate()!
const _wasdFwd = new THREE.Vector3();
const _wasdRight = new THREE.Vector3();
const _wasdMove = new THREE.Vector3();
const _chasePos = new THREE.Vector3();
const _chaseTgt = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) { clock.getDelta(); return; }
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  skyUniforms.uTime.value = elapsed;

  // Smooth camera preset ease-in-out flight (supports multi-waypoint doorway CatmullRom path!)
  if (camAnim) {
    camAnim.t += dt / camAnim.duration;
    const u = Math.min(1, camAnim.t);
    const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    if (camAnim.posCurve) {
      camAnim.posCurve.getPoint(ease, camera.position);
      camAnim.tgtCurve.getPoint(ease, controls.target);
    } else {
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTgt, camAnim.endTgt, ease);
    }
    if (u >= 1) camAnim = null;
  }

  // Smooth WASD Free-Walk Movement (zero-allocation!)
  if (keysDown.size > 0) {
    camera.getWorldDirection(_wasdFwd);
    _wasdFwd.y = 0;
    if (_wasdFwd.lengthSq() > 0.0001) _wasdFwd.normalize();
    _wasdRight.crossVectors(_wasdFwd, THREE.Object3D.DEFAULT_UP).normalize();
    _wasdMove.set(0, 0, 0);
    if (keysDown.has('w')) _wasdMove.add(_wasdFwd);
    if (keysDown.has('s')) _wasdMove.sub(_wasdFwd);
    if (keysDown.has('d')) _wasdMove.add(_wasdRight);
    if (keysDown.has('a')) _wasdMove.sub(_wasdRight);
    if (_wasdMove.lengthSq() > 0.0001) {
      const speed = (Math.abs(camera.position.x) < 3.0 && Math.abs(camera.position.z) < 3.0) ? 2.6 : 6.2;
      _wasdMove.normalize().multiplyScalar(speed * dt);
      camera.position.add(_wasdMove);
      controls.target.add(_wasdMove);
    }
  }

  // Live Fireplace Flicker & Cozy Warm Interior Pulse (zero Object.entries array allocation!)
  const flicker = 0.88 + 0.12 * Math.sin(elapsed * 9.5) + 0.08 * Math.sin(elapsed * 17.3);
  if (warmLights.fireplace) warmLights.fireplace.light.intensity = warmLights.fireplace.baseIntensity * fireScale * flicker;
  if (warmLights.backyardCamp) warmLights.backyardCamp.light.intensity = warmLights.backyardCamp.baseIntensity * flicker;
  if (warmLights.chandelier) warmLights.chandelier.light.intensity = warmLights.chandelier.baseIntensity * fireScale * (0.96 + 0.04 * Math.sin(elapsed * 3.1));
  if (warmLights.porchLamp) warmLights.porchLamp.light.intensity = warmLights.porchLamp.baseIntensity * (0.97 + 0.03 * Math.sin(elapsed * 2.7));
  for (let i = 0; i < flameMeshes.length; i++) {
    const fm = flameMeshes[i];
    fm.scale.y = (0.92 + 0.14 * Math.sin(elapsed * 12.0 + i * 2.1));
  }

  // Smooth Openable Cabin Front Door Hinge Animation (swings cleanly inward +96 deg!)
  if (doorPivot) {
    const targetAngle = doorOpen ? 1.68 : 0.0;
    doorAngle += (targetAngle - doorAngle) * (1 - Math.exp(-5.2 * dt));
    doorPivot.rotation.y = doorAngle;
  }

  // Never allow camera to clip underground below snow meadow!
  if (camera.position.y < 0.45) camera.position.y = 0.45;

  // Keep 360° Starry Sky Dome locked to camera center -> ZERO square box edges or clipping EVER!
  skyDome.position.copy(camera.position);

  // Smooth automatic indoor bloom & exposure adaptation: bright moonlit snow outdoors, crisp haze-free cozy indoors!
  const camInsideCabin = Math.abs(camera.position.x) < 2.65 && camera.position.z > -2.55 && camera.position.z < 2.15 && camera.position.y < 3.6;
  const targetBloom = camInsideCabin ? baseBloomStrength * 0.26 : baseBloomStrength;
  bloomPass.strength += (targetBloom - bloomPass.strength) * (1 - Math.exp(-6.0 * dt));
  const targetExp = camInsideCabin ? 0.94 : activeMoodExp;
  renderer.toneMappingExposure += (targetExp - renderer.toneMappingExposure) * (1 - Math.exp(-4.5 * dt));
  sound.updateFireplaceProximity(camInsideCabin);

  // Animate Living 360° Backyard: Campfire Flames & Embers, Dancing Ice Skaters, Hopping Bunnies, Swinging Bell, Fireworks!
  if (campfireSparkBoost > 0) campfireSparkBoost = Math.max(0, campfireSparkBoost - dt);
  for (let i = 0; i < backyardFlames.length; i++) {
    const f = backyardFlames[i];
    const boost = campfireSparkBoost > 0 ? 1.38 : 1.0;
    f.scale.y = (0.85 + 0.25 * Math.sin(elapsed * 13.0 + i * 1.7)) * boost;
  }
  for (const sp of campfireEmbers) {
    sp.userData.phase = (sp.userData.phase + dt * sp.userData.speed * (campfireSparkBoost > 0 ? 1.8 : 1.0)) % 1.0;
    const p = sp.userData.phase;
    const r = sp.userData.rad * (1 + p * 0.8);
    sp.position.set(
      -1.6 + Math.cos(sp.userData.ang + p * 3.0) * r,
      0.35 + p * (campfireSparkBoost > 0 ? 3.8 : 2.5),
      -5.8 + Math.sin(sp.userData.ang + p * 3.0) * r
    );
    const sc = (0.09 - p * 0.05) * (campfireSparkBoost > 0 ? 1.4 : 1.0);
    sp.scale.set(sc, sc, 1);
    sp.material.opacity = Math.sin(p * Math.PI) * 0.85;
  }
  // Figure-8 Ice Skating Dance for Tripo H3.5 4K Winter Penguin on the Moonlit Rink!
  if (skaterSpinBoost > 0) skaterSpinBoost = Math.max(0, skaterSpinBoost - dt);
  skatingGroup.children.forEach((sk, idx) => {
    sk.rotation.order = 'YXZ';
    const t = elapsed * (skaterSpinBoost > 0 ? 1.45 : 0.66) + idx * Math.PI;
    const nx = Math.sin(t) * 1.38;
    const nz = Math.sin(t * 2.0) * 0.68;
    const vx = Math.cos(t) * 1.38;
    const vz = Math.cos(t * 2.0) * 1.36;
    sk.position.x = nx;
    sk.position.z = nz;
    sk.position.y = skaterSpinBoost > 0 ? Math.abs(Math.sin(elapsed * 8.5)) * 0.34 : 0.02 + Math.abs(Math.sin(t * 2.0)) * 0.025;
    sk.rotation.y = Math.atan2(vx, vz) + (skaterSpinBoost > 0 ? elapsed * 9.5 : 0);
    sk.rotation.z = -Math.sin(t * 2.0) * 0.11;
  });
  // Hopping Snow Bunnies!
  for (const b of snowBunnies) {
    if (b.userData.boost > 0) b.userData.boost = Math.max(0, b.userData.boost - dt);
    const a = elapsed * b.userData.speed + b.userData.phase;
    const hopFreq = b.userData.boost > 0 ? 9.0 : 4.2;
    const hopH = Math.pow(Math.max(0, Math.sin(elapsed * hopFreq + b.userData.phase)), 1.6) * (b.userData.boost > 0 ? 0.55 : 0.22);
    b.position.set(
      b.userData.cx + Math.cos(a) * b.userData.orbitR,
      0.06 + hopH,
      b.userData.cz + Math.sin(a) * b.userData.orbitR
    );
    b.rotation.y = -a;
  }
  // Animate Santa Claus & Reindeer Sleigh Silhouette gliding gracefully across the Glowing Full Moon!
  if (santaSleighMesh) {
    // Gentle continuous sweep right across the moon face (1.8, 18.8, -32) so Santa is ALWAYS visibly framed in the moonlit sky!
    const cycle = (elapsed * 0.075) % 1.0; // ~13.3s gentle loop across the moon disc
    const sx = -2.4 + cycle * 8.6;
    const sy = 18.45 + Math.sin(cycle * Math.PI) * 1.15 + Math.sin(elapsed * 2.2) * 0.14;
    santaSleighMesh.position.set(sx, sy, -29.2);
    santaSleighMesh.rotation.z = 0.08 * Math.cos(cycle * Math.PI);
    // Twinkling golden stardust sparkles trailing behind the sleigh!
    for (let i = 0; i < santaTrailSparkles.length; i++) {
      const sp = santaTrailSparkles[i];
      const lag = (i + 1) * 0.34;
      const alpha = (1.0 - i / santaTrailSparkles.length) * (0.45 + 0.45 * Math.sin(elapsed * 6.5 + i * 1.7));
      sp.position.set(sx - 2.6 - lag, sy - 0.18 - lag * 0.06 + sp.userData.jitterY * 0.45, -29.15);
      const sc = 0.24 + (1.0 - i / santaTrailSparkles.length) * 0.34;
      sp.scale.set(sc, sc, 1);
      sp.material.opacity = alpha * Math.sin(cycle * Math.PI);
    }
  }

  // Gently sway all hanging 3D Christmas Tree Wish Ornaments in the winter breeze!
  for (let i = 0; i < treeWishOrnamentsGroup.children.length; i++) {
    const h = treeWishOrnamentsGroup.children[i];
    h.rotation.z = Math.sin(elapsed * 2.0 + (h.userData.swayPhase || 0)) * 0.08;
  }

  // Swinging Brass Wishing Bell physics!
  if (wishingBellPivot) {
    wishingBellVel += (-18.0 * wishingBellAng - 1.6 * wishingBellVel) * dt;
    wishingBellAng += wishingBellVel * dt;
    wishingBellPivot.rotation.z = wishingBellAng;
  }
  // Live 3D Christmas Firework Bursts!
  for (let i = fireworkBursts.length - 1; i >= 0; i--) {
    const fw = fireworkBursts[i];
    fw.age += dt;
    if (fw.age >= fw.life) {
      scene.remove(fw.pts);
      fw.geo.dispose();
      fw.mat.dispose();
      fireworkBursts.splice(i, 1);
      continue;
    }
    const pArr = fw.geo.attributes.position.array;
    const vArr = fw.vel;
    const drag = Math.exp(-1.1 * dt);
    for (let j = 0; j < pArr.length; j += 3) {
      vArr[j + 0] *= drag;
      vArr[j + 1] = vArr[j + 1] * drag - (fw.grav || 2.6) * dt;
      vArr[j + 2] *= drag;
      pArr[j + 0] += vArr[j + 0] * dt;
      pArr[j + 1] += vArr[j + 1] * dt;
      pArr[j + 2] += vArr[j + 2] * dt;
    }
    fw.geo.attributes.position.needsUpdate = true;
    fw.mat.opacity = Math.max(0, 1.0 - Math.pow(fw.age / fw.life, 1.6));
  }

  // Smart, Minimal, Sightline-Aware 3D Spatial Hotspots (ONLY shown when genuinely in view & unoccluded!)
  if (hotspotsEnabled && hotspotNodes.length > 0) {
    const hw = window.innerWidth * 0.5;
    const hh = window.innerHeight * 0.5;
    for (const item of hotspotNodes) {
      const { cfg, el } = item;
      if (cfg.dynamicTrain && trainCars[0]) {
        cfg.pos.set(trainCars[0].position.x, trainCars[0].position.y + 2.35, trainCars[0].position.z);
      }
      const dist = camera.position.distanceTo(cfg.pos);
      let visible = (cfg.scope === 'indoor') ? camInsideCabin : !camInsideCabin;
      if (visible && cfg.hideWhenDoorOpen && doorOpen) visible = false;
      if (visible && cfg.hideOnCam && activeCamKey === cfg.hideOnCam) visible = false;
      if (visible && cfg.id === 'train' && followTrain) visible = false;
      if (visible && cfg.frontOnly && (camera.position.z < 1.8 || Math.abs(camera.position.x) > 12.0)) visible = false;
      if (visible && cfg.maxDist && dist > cfg.maxDist) visible = false;
      if (visible && cfg.scope === 'outdoor' && isBlockedByCabin(camera.position, cfg.pos)) visible = false;

      if (!visible) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }
      const proj = cfg.pos.clone().project(camera);
      // Must genuinely be inside the active viewport (not right on the offscreen edge!)
      if (proj.z > 1.0 || Math.abs(proj.x) > 0.86 || Math.abs(proj.y) > 0.82) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }
      const sx = (proj.x * hw) + hw;
      const sy = (-proj.y * hh) + hh;
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.classList.toggle('near', dist < (cfg.nearDist || 8.0));
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
    }
  }

  // Gentle beckoning shimmer on the clickable indoor Christmas greeting card seal & LOTR artifacts
  if (greetingCardSeal) {
    greetingCardSeal.emissiveIntensity = 0.75 + 0.35 * Math.sin(elapsed * 3.4);
  }
  if (ringFlareTimer > 0) ringFlareTimer = Math.max(0, ringFlareTimer - dt);
  if (stingFlareTimer > 0) stingFlareTimer = Math.max(0, stingFlareTimer - dt);
  if (oneRingMat) {
    oneRingMat.emissiveIntensity = (ringFlareTimer > 0 ? 3.2 : 0.90) + 0.25 * Math.sin(elapsed * 2.8);
  }
  if (stingBladeMat) {
    stingBladeMat.emissiveIntensity = (stingFlareTimer > 0 ? 3.0 : 0.55) + 0.18 * Math.sin(elapsed * 2.2);
  }
  if (staffCrystalMat) {
    staffCrystalMat.emissiveIntensity = 1.6 + 0.35 * Math.sin(elapsed * 2.5);
  }
  if (steamBurstTimer > 0) {
    steamBurstTimer = Math.max(0, steamBurstTimer - dt);
  }

  // Subtle fairy light shimmer (smooth cozy warmth!)
  for (let i = 0; i < fairyMeshes.length; i++) {
    fairyMeshes[i].emissiveIntensity = (i === 0 ? 1.55 : 1.40) * (0.92 + 0.08 * Math.sin(elapsed * 3.8 + i * 1.9));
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
        pos[idx + 1] = 15.8 + Math.random() * 1.5;
        pos[idx + 0] = (Math.random() - 0.5) * 56;
        pos[idx + 2] = (Math.random() - 0.5) * 56;
      }
      if (pos[idx + 0] > 28) pos[idx + 0] = -28;
    }
    snowGeo.attributes.position.needsUpdate = true;
  }

  // Living Idle & Interactive Animations for Chibi Rem, Reindeer & Snowman (Quaternion delta = zero Euler flip!)
  if (remRoot) {
    if (remAnimTimer > 0) {
      remAnimTimer = Math.max(0, remAnimTimer - dt);
      const p = 1.0 - remAnimTimer / 2.6;
      const bounce = Math.abs(Math.sin(p * Math.PI * 3.0)) * 0.11 * (1.0 - p * 0.4);
      const bow = Math.max(0, Math.sin(p * Math.PI * 2.0) * 0.14);
      const yaw = Math.sin(p * Math.PI * 4.0) * 0.18;
      remRoot.position.y = remBaseY + bounce;
      _heroEuler.set(bow, yaw, 0, 'YXZ');
      remRoot.quaternion.copy(remBaseQuat).multiply(_heroDeltaQuat.setFromEuler(_heroEuler));
    } else {
      // Gentle living breathing & warm swaying idle
      remRoot.position.y = remBaseY + Math.sin(elapsed * 2.4) * 0.008;
      _heroEuler.set(0, Math.sin(elapsed * 1.1) * 0.045, Math.sin(elapsed * 1.1) * 0.014, 'YXZ');
      remRoot.quaternion.copy(remBaseQuat).multiply(_heroDeltaQuat.setFromEuler(_heroEuler));
    }
  }
  if (reindeerRoot) {
    if (reindeerAnimTimer > 0) {
      reindeerAnimTimer = Math.max(0, reindeerAnimTimer - dt);
      const p = 1.0 - reindeerAnimTimer / 2.2;
      reindeerRoot.position.y = reindeerBaseY + Math.abs(Math.sin(p * Math.PI * 3.0)) * 0.24 * (1 - p * 0.3);
      _heroEuler.set(0, Math.sin(p * Math.PI * 2.0) * 0.22, Math.sin(p * Math.PI * 4.0) * 0.10, 'YXZ');
      reindeerRoot.quaternion.copy(reindeerBaseQuat).multiply(_heroDeltaQuat.setFromEuler(_heroEuler));
    } else {
      reindeerRoot.position.y = reindeerBaseY;
      _heroEuler.set(0, Math.sin(elapsed * 0.7) * 0.035, Math.sin(elapsed * 1.3) * 0.015, 'YXZ');
      reindeerRoot.quaternion.copy(reindeerBaseQuat).multiply(_heroDeltaQuat.setFromEuler(_heroEuler));
    }
  }
  if (snowmanRoot) {
    if (snowmanAnimTimer > 0) {
      snowmanAnimTimer = Math.max(0, snowmanAnimTimer - dt);
      const p = 1.0 - snowmanAnimTimer / 2.2;
      snowmanRoot.position.y = snowmanBaseY + Math.abs(Math.sin(p * Math.PI * 3.0)) * 0.22;
      _heroEuler.set(0, Math.sin(p * Math.PI * 2.0) * 0.35, Math.sin(p * Math.PI * 6.0) * 0.14, 'YXZ');
      snowmanRoot.quaternion.copy(snowmanBaseQuat).multiply(_heroDeltaQuat.setFromEuler(_heroEuler));
    } else {
      snowmanRoot.position.y = snowmanBaseY;
      _heroEuler.set(0, Math.sin(elapsed * 0.9) * 0.03, Math.sin(elapsed * 1.6) * 0.022, 'YXZ');
      snowmanRoot.quaternion.copy(snowmanBaseQuat).multiply(_heroDeltaQuat.setFromEuler(_heroEuler));
    }
  }

  // Live Polar Express Grand 142m Winding Valley Railway Spline Animation + Chase Camera!
  if (trainCars[0]) {
    if (trainRunning) {
      // Smooth majestic Polar Express cruise (~4.6 m/s across the 142m snowy pine valley!)
      trainU = (trainU + (4.6 * dt) / railwayLength) % 1.0;
    }
    for (let i = 0; i < 4; i++) {
      const car = trainCars[i];
      if (!car) continue;
      const uCar = ((trainU - TRAIN_CAR_DIST_M[i] / railwayLength) % 1.0 + 1.0) % 1.0;
      const pt = railwayCurve.getPointAt(uCar);
      const tan = railwayCurve.getTangentAt(uCar);
      car.position.set(pt.x, TRACK_Y, pt.z);
      car.rotation.set(0, Math.atan2(-tan.z, tan.x), 0);
    }

    // Update live sweeping golden headlight beam & warm coach glow!
    const loco = trainCars[0];
    const dirX = Math.cos(loco.rotation.y);
    const dirZ = -Math.sin(loco.rotation.y);
    trainHeadlight.position.set(loco.position.x + dirX * 1.62, loco.position.y + 1.24, loco.position.z + dirZ * 1.62);
    trainHeadTarget.position.set(loco.position.x + dirX * 9.5, 0.35, loco.position.z + dirZ * 9.5);
    if (trainCars[2]) {
      trainCoachLight.position.set(trainCars[2].position.x, trainCars[2].position.y + 1.4, trainCars[2].position.z);
    }

    // Puff billowing white steam from the moving locomotive's smokestack!
    if (smokeGroup.visible) {
      const stackX = loco.position.x + dirX * 1.16;
      const stackY = loco.position.y + 2.18;
      const stackZ = loco.position.z + dirZ * 1.16;
      for (const sp of trainSteamPuffs) {
        sp.userData.age += dt / sp.userData.life;
        if (sp.userData.age >= 1.0 || !sp.userData.active) {
          sp.userData.age = sp.userData.age % 1.0;
          sp.userData.active = true;
          sp.position.set(stackX, stackY, stackZ);
          sp.userData.vx = -dirX * 0.6 + (Math.random() - 0.5) * 0.35;
          sp.userData.vy = 1.45 + Math.random() * 0.45;
          sp.userData.vz = -dirZ * 0.6 + (Math.random() - 0.5) * 0.35;
        } else {
          sp.position.x += sp.userData.vx * dt;
          sp.position.y += sp.userData.vy * dt;
          sp.position.z += sp.userData.vz * dt;
        }
        const p = sp.userData.age;
        const burst = steamBurstTimer > 0 ? 1.55 : 1.0;
        const sc = (0.32 + p * 1.45) * burst;
        sp.scale.set(sc, sc * 0.88, 1);
        sp.material.opacity = Math.sin(p * Math.PI) * (steamBurstTimer > 0 ? 0.56 : 0.34);
      }
    }

    // 100% MATHEMATICALLY UNOBSTRUCTED Polar Express Chase Camera (zero per-frame Vector3 alloc!)
    if (followTrain) {
      const radLen = Math.hypot(loco.position.x, loco.position.z) || 1.0;
      const outX = loco.position.x / radLen;
      const outZ = loco.position.z / radLen;
      _chasePos.set(
        loco.position.x + outX * 4.2 + dirX * 3.6,
        3.45,
        loco.position.z + outZ * 4.2 + dirZ * 3.6
      );
      _chaseTgt.set(
        loco.position.x * 0.72 + (-0.6) * 0.28,
        1.65,
        loco.position.z * 0.72 + (0.6) * 0.28
      );
      camera.position.lerp(_chasePos, 1 - Math.exp(-3.4 * dt));
      controls.target.lerp(_chaseTgt, 1 - Math.exp(-4.0 * dt));
    }
  }

  // Live Animated Delicate Hot Coffee Steam Wisps rising above BOTH Dinner-Table Cups!
  for (const sp of coffeeSteamPuffs) {
    sp.userData.phase = (sp.userData.phase + dt * sp.userData.speed) % 1.0;
    const p = sp.userData.phase;
    sp.position.set(
      sp.userData.ox + Math.sin(p * 6.5 + sp.userData.sway) * (0.012 + p * 0.025),
      sp.userData.oy + p * 0.28,
      sp.userData.oz + Math.cos(p * 5.2 + sp.userData.sway) * (0.010 + p * 0.018)
    );
    const sc = (0.045 + p * 0.14) * (sp.userData.sMul || 1.0);
    sp.scale.set(sc, sc * 1.15, 1);
    sp.material.opacity = Math.sin(p * Math.PI) * 0.34;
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
