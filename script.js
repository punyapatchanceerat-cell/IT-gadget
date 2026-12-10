'use strict';

/* =========================================================================
   IT Gadget & Fun Hub — Christmas Edition
   script.js
   -------------------------------------------------------------------------
   โครงสร้างไฟล์
   1) ตัวช่วยทั่วไป (Utilities) และระบบเสียง
   2) ChristmasTree3D  : โมเดลต้นคริสต์มาส 3 มิติด้วย Three.js (สร้างจากโค้ดทั้งหมด)
   3) หิมะ / ต้อนรับ / ธีม / นาฬิกา / นับถอยหลัง / เมนูนำทาง
   4) ส่วนแสดงต้นคริสต์มาส 3D (Hero)
   5) ร้านค้าและตะกร้า (ตรวจสต็อกจริง)
   6) มินิเกม 7 เกม (เกมที่ 7 ใช้โมเดล 3D ตัวเดียวกัน)
   7) แบบสอบถามและสมุดบันทึก
   ========================================================================= */

(() => {

/* =========================================================================
   1) Utilities
   ========================================================================= */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const normalizeAngle = (deg) => ((deg % 360) + 360) % 360;
const angleDistance = (a, b) => {
    const diff = Math.abs(normalizeAngle(a) - normalizeAngle(b));
    return Math.min(diff, 360 - diff);
};
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** ผู้ใช้กำลังพิมพ์อยู่ในช่องกรอกข้อมูลหรือไม่ (ใช้กันไม่ให้ปุ่มลัดของเกมไปขัดการพิมพ์) */
const isTypingTarget = (el) =>
    !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);

/* ---- ระบบเสียง: ใช้ AudioContext ตัวเดียวทั้งเว็บ (เดิมสร้างใหม่ทุกครั้งทำให้เบราว์เซอร์จำกัดจำนวน) ---- */
let audioCtx = null;

function getAudioContext() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!audioCtx) audioCtx = new AudioCtor();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
}

function playTone(freq = 659.25, duration = 0.22, type = 'sine', volume = 0.12) {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.value = freq;
    // ค่อยๆ เพิ่ม-ลดความดัง เพื่อไม่ให้เกิดเสียงแตกตอนเริ่ม/หยุด
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
}

/* ---- ข้อความแจ้งเตือนสั้นๆ (Toast) ---- */
const toastEl = $('#toast');
let toastTimer = null;

function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}


/* =========================================================================
   2) ChristmasTree3D — โมเดลต้นคริสต์มาส 3 มิติ (Three.js r128)
   -------------------------------------------------------------------------
   - สร้างทุกชิ้นส่วนจากโค้ด ไม่ต้องใช้ไฟล์โมเดลภายนอก
   - ลากเมาส์/นิ้วเพื่อหมุน 360° (มีแรงเฉื่อย), เลื่อนตำแหน่ง, ซูม, เปิด-ปิดไฟ
   - หยุดเรนเดอร์เองเมื่อไม่อยู่ในหน้าจอ เพื่อประหยัดแบต/CPU
   - ถ้าเบราว์เซอร์ไม่รองรับ WebGL จะแสดงข้อความแทน และเกมยังเล่นต่อได้
   ========================================================================= */

/** มุมเป้าหมายของเกมที่ 7 (ดวงไฟแต่ละดวงจะหันมาด้านหน้าเมื่อต้นไม้หมุนมาที่มุมนี้) */
const TREE_ANGLES = [0, 60, 120, 180, 240, 300];
const TREE_LOBES = 9; // จำนวนกิ่งห้อยต่อชั้น

/** โครงสร้างชั้นใบสน 7 ชั้น: รัศมีฐาน, ความสูง, ระดับฐาน, ค่า seed ของความไม่สมมาตร */
const TREE_TIERS = (() => {
    const radii = [2.6, 2.28, 1.98, 1.68, 1.38, 1.08, 0.78];
    const heights = [1.75, 1.6, 1.5, 1.4, 1.3, 1.2, 1.1];
    const tiers = [];
    let base = 0.95;
    radii.forEach((r, i) => {
        tiers.push({ r, h: heights[i], base, seed: i * 1.37 + 0.6 });
        base += heights[i] * 0.58;
    });
    return tiers;
})();

const TREE_TOP_Y = TREE_TIERS[TREE_TIERS.length - 1].base + TREE_TIERS[TREE_TIERS.length - 1].h;

/** จุดบนผิวใบสนของชั้นหนึ่ง ที่มุม theta และความสูงสัมพัทธ์ t (0 = ขอบล่าง, 1 = ยอด) */
function tierSurface(tier, theta, t) {
    const lobe = 1 + (0.085 * Math.sin(theta * TREE_LOBES + tier.seed)
        + 0.035 * Math.sin(theta * (TREE_LOBES * 2 + 5) + tier.seed * 1.7)) * (1 - t);
    const droop = tier.h * 0.15 * (1 - t) * (1 - t)
        * (0.5 + 0.5 * Math.sin(theta * TREE_LOBES + tier.seed + 1.2));
    const r = tier.r * (1 - t) * lobe;
    return { x: r * Math.cos(theta), y: tier.base + t * tier.h - droop, z: r * Math.sin(theta), lobe, droop };
}

const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const easeOutBack = (x) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const t = clamp(x, 0, 1);
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

class ChristmasTree3D {
    constructor(container, options = {}) {
        this.container = container;
        this.opts = {
            autoRotate: false,
            autoRotateSpeed: 9,       // องศาต่อวินาที
            gameBulbs: false,         // เปิดโหมดดวงไฟสำหรับเกมที่ 7
            snowCount: 240,
            intro: !prefersReducedMotion,
            zoom: 1,                  // ระดับซูมเริ่มต้น
            dragSensitivity: 0.5,     // องศาต่อพิกเซลที่ลาก
            keyboard: false,          // หมุนด้วยลูกศรซ้าย-ขวาเมื่อโฟกัสที่ canvas
            onAngleChange: null,
            onMoveChange: null,
            ...options
        };

        // สถานะที่ใช้ได้แม้ไม่มี WebGL
        this.angle = 0;
        this.velocity = 0;
        this.offsetX = 0;
        this.offsetY = 0;
        this.zoom = this.opts.zoom;
        this.lightsOn = true;
        this.autoRotate = this.opts.autoRotate;
        this.targetAngle = null;
        this.litBulbs = new Set();

        this.ready = false;
        this.visible = false;
        this.rafId = 0;
        this.lastTime = 0;
        this.introT = this.opts.intro ? 0 : 99;
        this.lightLevel = this.opts.intro ? 0 : 1;
        this.curX = 0;
        this.curY = 0;
        this.curZoom = this.opts.zoom;
        this.dragging = false;
        this.lastInteraction = -9999;
        this.pointerState = { x: 0, t: 0 };

        this._tick = this._tick.bind(this);
        this._init();
    }

    /* ---------- เริ่มต้นระบบ ---------- */
    _init() {
        const THREE_NS = window.THREE;
        if (!THREE_NS) {
            this._showFallback('โหลด Three.js ไม่สำเร็จ — ตรวจสอบอินเทอร์เน็ตแล้วรีเฟรชหน้า');
            return;
        }

        try {
            this.renderer = new THREE_NS.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        } catch (err) {
            this._showFallback('เบราว์เซอร์หรืออุปกรณ์นี้ไม่รองรับ WebGL จึงแสดงโมเดล 3D ไม่ได้');
            return;
        }

        const renderer = this.renderer;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x000000, 0);
        renderer.outputEncoding = THREE_NS.sRGBEncoding;
        renderer.toneMapping = THREE_NS.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE_NS.PCFSoftShadowMap;

        const canvas = renderer.domElement;
        canvas.className = 'tree3d-canvas';
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', 'โมเดลต้นคริสต์มาส 3 มิติ ลากซ้าย-ขวาเพื่อหมุน');
        if (this.opts.keyboard) canvas.tabIndex = 0;
        this.container.appendChild(canvas);

        this.scene = new THREE_NS.Scene();
        this.camera = new THREE_NS.PerspectiveCamera(34, 1, 0.1, 100);
        this.worldGroup = new THREE_NS.Group();
        this.scene.add(this.worldGroup);

        this._buildEnvironment();
        this._buildLights();
        this._buildGround();
        this._buildTree();
        if (this.opts.snowCount > 0) this._buildSnow();

        this._bindEvents();
        this.ready = true;
        this._resize();
    }

    _showFallback(message) {
        this.ready = false;
        const box = document.createElement('div');
        box.className = 'tree3d-fallback';
        const icon = document.createElement('span');
        icon.textContent = '🎄';
        icon.setAttribute('aria-hidden', 'true');
        const text = document.createElement('p');
        text.textContent = message;
        box.append(icon, text);
        this.container.appendChild(box);
    }

    /* ---------- ตัวช่วยสร้างวัสดุ/สี ---------- */
    /** แปลงสีเลขฐานสิบหกจากพื้นที่ sRGB เป็น linear (จำเป็นเมื่อใช้ outputEncoding = sRGB) */
    _color(hex) {
        return new window.THREE.Color(hex).convertSRGBToLinear();
    }

    _canvasTexture(size, draw) {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        draw(c.getContext('2d'), size);
        const tex = new window.THREE.CanvasTexture(c);
        tex.encoding = window.THREE.sRGBEncoding;
        return tex;
    }

    _buildEnvironment() {
        const T = window.THREE;

        // พื้นผิวฟุ้งสำหรับ Sprite แสงเรือง / เกล็ดหิมะ / วงแหวนเป้าหมาย
        this.glowTex = this._canvasTexture(128, (ctx, s) => {
            const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
        });

        this.flakeTex = this._canvasTexture(64, (ctx, s) => {
            const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.45, 'rgba(255,255,255,0.8)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
        });

        this.ringTex = this._canvasTexture(128, (ctx, s) => {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.arc(s / 2, s / 2, s / 2 - 10, 0, Math.PI * 2);
            ctx.stroke();
        });

        // Environment map แบบสร้างเอง ให้ลูกแก้ว/ดาวโลหะมีเงาสะท้อนสวยโดยไม่ต้องโหลดไฟล์ HDR
        const envTex = this._canvasTexture(512, (ctx, s) => {
            const w = s;
            const h = s / 2;
            ctx.canvas.height = h;
            const sky = ctx.createLinearGradient(0, 0, 0, h);
            sky.addColorStop(0, '#2a4a78');
            sky.addColorStop(0.5, '#6d8fb5');
            sky.addColorStop(0.62, '#e8d6b0');
            sky.addColorStop(1, '#10261c');
            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = 'rgba(255,244,220,0.95)';
            ctx.fillRect(w * 0.08, h * 0.18, w * 0.12, h * 0.2);
            ctx.fillRect(w * 0.55, h * 0.1, w * 0.18, h * 0.16);
            ctx.fillStyle = 'rgba(160,200,255,0.9)';
            ctx.fillRect(w * 0.78, h * 0.3, w * 0.1, h * 0.14);
        });
        envTex.mapping = T.EquirectangularReflectionMapping;
        const pmrem = new T.PMREMGenerator(this.renderer);
        this.scene.environment = pmrem.fromEquirectangular(envTex).texture;
        pmrem.dispose();
        envTex.dispose();
    }

    _buildLights() {
        const T = window.THREE;
        const scene = this.scene;

        scene.add(new T.HemisphereLight(this._color('#aed4ff'), this._color('#1d5236'), 0.5));

        const key = new T.DirectionalLight(this._color('#fff1d6'), 1.0);
        key.position.set(5, 11, 7);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        const sc = key.shadow.camera;
        sc.left = -6.5; sc.right = 6.5; sc.top = 8; sc.bottom = -4; sc.near = 1; sc.far = 32;
        key.shadow.bias = -0.0006;
        key.shadow.normalBias = 0.03;
        scene.add(key);

        const rim = new T.DirectionalLight(this._color('#78a9ff'), 0.85);
        rim.position.set(-6, 5, -7);
        scene.add(rim);

        // แสงสีจากไฟประดับ ส่องกระทบใบสนให้ดูอบอุ่นและมีมิติ
        this.glowLights = [
            { light: new T.PointLight(this._color('#ff4d5e'), 0, 9, 2), pos: [2.2, 2.2, 2.4], base: 1.7 },
            { light: new T.PointLight(this._color('#5ac8ff'), 0, 9, 2), pos: [-2.3, 3.4, 2.0], base: 1.5 },
            { light: new T.PointLight(this._color('#ffc94d'), 0, 9, 2), pos: [0.2, 4.6, 2.6], base: 1.5 }
        ];
        this.glowLights.forEach(({ light, pos }) => {
            light.position.set(...pos);
            this.worldGroup.add(light);
        });

        this.starLight = new T.PointLight(this._color('#ffd27a'), 0, 8, 2);
        this.starLight.position.set(0, TREE_TOP_Y + 0.6, 0.8);
        this.worldGroup.add(this.starLight);
    }

    _buildGround() {
        const T = window.THREE;

        // พื้นหิมะที่ค่อยๆ จางที่ขอบ
        const snowTex = this._canvasTexture(256, (ctx, s) => {
            const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(226,240,255,0.95)');
            g.addColorStop(0.55, 'rgba(190,214,238,0.55)');
            g.addColorStop(1, 'rgba(160,190,225,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
        });
        const snow = new T.Mesh(
            new T.CircleGeometry(8.5, 64),
            new T.MeshStandardMaterial({ map: snowTex, transparent: true, roughness: 1, metalness: 0, depthWrite: false })
        );
        snow.rotation.x = -Math.PI / 2;
        snow.position.y = -0.02;
        this.worldGroup.add(snow);

        // เงาของต้นไม้บนพื้น
        const shadow = new T.Mesh(
            new T.PlaneGeometry(16, 16),
            new T.ShadowMaterial({ opacity: 0.4 })
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.01;
        shadow.receiveShadow = true;
        this.worldGroup.add(shadow);

        // แสงเรืองอุ่นใต้ต้นไม้
        const glowFloor = new T.Mesh(
            new T.CircleGeometry(4.2, 48),
            new T.MeshBasicMaterial({
                map: this.glowTex, color: this._color('#ffb347'), transparent: true, opacity: 0.38,
                blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
            })
        );
        glowFloor.rotation.x = -Math.PI / 2;
        glowFloor.position.y = 0.03;
        this.worldGroup.add(glowFloor);
        this.glowFloor = glowFloor;
    }

    /* ---------- สร้างต้นไม้ ---------- */
    _createFoliageGeometry(tier) {
        const T = window.THREE;
        const geo = new T.ConeGeometry(tier.r, tier.h, 54, 8, true);
        const pos = geo.attributes.position;
        const colors = new Float32Array(pos.count * 3);

        const cDark = this._color('#082a1b');
        const cMid = this._color('#115a30');
        const cLight = this._color('#2f9450');
        const cFrost = this._color('#e8f5ff');
        const c = new T.Color();

        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const t = clamp(y / tier.h + 0.5, 0, 1); // 0 = ขอบล่าง, 1 = ยอด (clamp กันค่าติดลบจิ๋วจากทศนิยมที่ทำให้ pow เป็น NaN)
            const radius = Math.hypot(x, z);
            const theta = Math.atan2(z, x);

            // ใช้สูตรเดียวกับ tierSurface เพื่อให้ตำแหน่งไฟ/ลูกแก้วชิดผิวพอดี
            const s = tierSurface(tier, theta, t);
            if (radius > 1e-5) {
                pos.setXYZ(i, x * s.lobe, y - s.droop, z * s.lobe);
            }

            // สีไล่ระดับ: ล่างเข้ม → ปลายกิ่งสว่าง + ขอบมีน้ำแข็งเกาะ
            const tip = clamp((s.lobe - 1) / 0.12 + 0.5, 0, 1) * (1 - t);
            const grain = 0.5 + 0.5 * Math.sin(theta * 17 + t * 9 + tier.seed * 3);
            c.copy(cDark).lerp(cMid, Math.pow(t, 0.7));
            c.lerp(cLight, tip * 0.7 + grain * 0.12);
            if (t < 0.22) {
                const frost = clamp((s.lobe - 1.05) / 0.07, 0, 1) * (1 - t / 0.22) * 0.55;
                c.lerp(cFrost, frost);
            }
            colors[i * 3] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
        }

        geo.setAttribute('color', new T.BufferAttribute(colors, 3));
        geo.computeVertexNormals();
        return geo;
    }

    _createStarGeometry() {
        const T = window.THREE;
        const shape = new T.Shape();
        const spikes = 5;
        const outer = 0.55;
        const inner = 0.25;
        for (let i = 0; i < spikes * 2; i++) {
            const r = i % 2 === 0 ? outer : inner;
            const a = (i / (spikes * 2)) * Math.PI * 2 + Math.PI / 2;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
        }
        shape.closePath();
        const geo = new T.ExtrudeGeometry(shape, {
            depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2
        });
        geo.center();
        return geo;
    }

    _buildTree() {
        const T = window.THREE;
        const tree = new T.Group();
        this.treeGroup = tree;
        this.worldGroup.add(tree);

        this.mats = {
            foliage: new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, roughness: 0.88, metalness: 0, envMapIntensity: 0.3 }),
            trunk: new T.MeshStandardMaterial({ color: this._color('#6b3f1d'), roughness: 0.9, metalness: 0 }),
            gold: new T.MeshStandardMaterial({ color: this._color('#f3c35a'), roughness: 0.28, metalness: 1, envMapIntensity: 1.3 }),
            skirt: new T.MeshStandardMaterial({ color: this._color('#b3152f'), roughness: 0.72, metalness: 0 }),
            pot: new T.MeshStandardMaterial({ color: this._color('#8f1226'), roughness: 0.35, metalness: 0.2, envMapIntensity: 0.9 })
        };

        // ผ้ารองโคนต้นไม้ + ขอบทอง
        const skirt = new T.Mesh(new T.CylinderGeometry(3.3, 3.4, 0.1, 64), this.mats.skirt);
        skirt.position.y = 0.05;
        skirt.receiveShadow = true;
        const skirtRim = new T.Mesh(new T.TorusGeometry(3.35, 0.045, 8, 96), this.mats.gold);
        skirtRim.rotation.x = Math.PI / 2;
        skirtRim.position.y = 0.1;

        // ลำต้น + กระถาง
        const trunk = new T.Mesh(new T.CylinderGeometry(0.3, 0.42, 1.5, 20), this.mats.trunk);
        trunk.position.y = 0.85;
        trunk.castShadow = true;
        const potProfile = [
            [0.0, 0.0], [0.78, 0.0], [0.92, 0.08], [1.0, 0.45], [1.04, 0.62], [0.9, 0.62], [0.0, 0.5]
        ].map(([x, y]) => new T.Vector2(x, y));
        const pot = new T.Mesh(new T.LatheGeometry(potProfile, 40), this.mats.pot);
        pot.position.y = 0.1;
        pot.castShadow = true;
        pot.receiveShadow = true;
        const potRim = new T.Mesh(new T.TorusGeometry(0.98, 0.04, 8, 48), this.mats.gold);
        potRim.rotation.x = Math.PI / 2;
        potRim.position.y = 0.72;
        this.baseParts = new T.Group();
        this.baseParts.add(skirt, skirtRim, trunk, pot, potRim);
        tree.add(this.baseParts);

        // ชั้นใบสน + ไฟประดับ + ลูกแก้วที่ปลายกิ่ง
        this.tierGroups = [];
        this.stringBulbs = [];
        this.gameBulbList = [];

        const bulbGeo = new T.SphereGeometry(0.075, 14, 10);
        const baubleGeo = new T.SphereGeometry(1, 24, 18);
        const capGeo = new T.CylinderGeometry(0.035, 0.045, 0.07, 10);
        const bulbPalette = ['#ff3b4a', '#ffc94d', '#4ade80', '#5ac8ff', '#ff7ad9'];
        const baublePalette = ['#d3263f', '#f3c35a', '#dfe8f0', '#2f6bff', '#18a999'];
        let seedCounter = 7;
        const rand = () => {
            // สุ่มแบบคงที่ (mulberry32) เพื่อให้หน้าตาต้นไม้เหมือนเดิมทุกครั้งที่โหลด
            seedCounter |= 0; seedCounter = (seedCounter + 0x6D2B79F5) | 0;
            let t = Math.imul(seedCounter ^ (seedCounter >>> 15), 1 | seedCounter);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };

        TREE_TIERS.forEach((tier, i) => {
            const group = new T.Group();
            group.position.y = tier.base;

            const mesh = new T.Mesh(this._createFoliageGeometry(tier), this.mats.foliage);
            mesh.position.y = tier.h / 2;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            group.add(mesh);

            if (i < TREE_TIERS.length - 1) {
                for (let k = 0; k < TREE_LOBES; k++) {
                    const theta = (Math.PI / 2 - tier.seed + Math.PI * 2 * k) / TREE_LOBES;
                    const p = tierSurface(tier, theta, 0.02);
                    const ly = p.y - tier.base;

                    if ((k + i) % 3 === 0) {
                        // ลูกแก้วโลหะห้อยปลายกิ่ง
                        const radius = 0.12 + (i < 3 ? 0.05 : 0.02) + rand() * 0.03;
                        const bauble = new T.Mesh(baubleGeo, new T.MeshStandardMaterial({
                            color: this._color(baublePalette[(i + k) % baublePalette.length]),
                            roughness: 0.16, metalness: 0.9, envMapIntensity: 1.4
                        }));
                        bauble.scale.setScalar(radius);
                        bauble.position.set(p.x * 1.01, ly - 0.03 - radius, p.z * 1.01);
                        bauble.castShadow = true;
                        const cap = new T.Mesh(capGeo, this.mats.gold);
                        cap.position.set(p.x * 1.01, ly - 0.03 + 0.01, p.z * 1.01);
                        group.add(bauble, cap);
                    } else {
                        // หลอดไฟกะพริบ
                        const baseColor = this._color(bulbPalette[(i * 2 + k) % bulbPalette.length]);
                        const bulb = new T.Mesh(bulbGeo, new T.MeshBasicMaterial({ color: baseColor.clone(), toneMapped: false }));
                        bulb.position.set(p.x * 1.02, ly + 0.015, p.z * 1.02);
                        const halo = new T.Sprite(new T.SpriteMaterial({
                            map: this.glowTex, color: baseColor.clone(), transparent: true, opacity: 0,
                            blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
                        }));
                        halo.position.copy(bulb.position);
                        halo.scale.setScalar(0.45);
                        group.add(bulb, halo);
                        this.stringBulbs.push({
                            bulb, halo, baseColor,
                            phase: rand() * Math.PI * 2,
                            speed: 1.2 + rand() * 1.8
                        });
                    }
                }
            }

            if (this.opts.gameBulbs && i < TREE_ANGLES.length) this._buildGameBulb(group, tier, i);

            tree.add(group);
            this.tierGroups.push(group);
        });

        // ริบบิ้นเงินเงาพันรอบต้น
        const pts = [];
        const turns = 3.4;
        const yStart = 1.3;
        const yEnd = 6.5;
        const steps = 260;
        for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const a = u * turns * Math.PI * 2;
            const r = 2.12 * (1 - u) + 0.2;
            pts.push(new T.Vector3(Math.cos(a) * r, yStart + (yEnd - yStart) * u + Math.sin(u * 70) * 0.05, Math.sin(a) * r));
        }
        this.tinsel = new T.Mesh(
            new T.TubeGeometry(new T.CatmullRomCurve3(pts), 420, 0.042, 6, false),
            this.mats.gold
        );
        this.tinsel.castShadow = true;
        tree.add(this.tinsel);

        // ดาวยอดต้น
        this.star = new T.Group();
        const starMesh = new T.Mesh(this._createStarGeometry(), new T.MeshStandardMaterial({
            color: this._color('#ffd24d'), emissive: this._color('#ffa800'), emissiveIntensity: 0.65,
            roughness: 0.22, metalness: 0.9, envMapIntensity: 1.2
        }));
        starMesh.castShadow = true;
        this.starMat = starMesh.material;
        this.starGlow = new T.Sprite(new T.SpriteMaterial({
            map: this.glowTex, color: this._color('#ffd36a'), transparent: true, opacity: 0.85,
            blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
        }));
        this.starGlow.scale.setScalar(2.4);
        this.star.add(starMesh, this.starGlow);
        this.star.position.y = TREE_TOP_Y + 0.28;
        tree.add(this.star);

        // กล่องของขวัญใต้ต้น
        this.gifts = new T.Group();
        const giftSpecs = [
            { x: 2.15, z: 1.2, w: 0.85, h: 0.7, d: 0.85, body: '#1f6bd6', ribbon: '#f3c35a', ry: 0.4 },
            { x: -2.05, z: 1.45, w: 0.95, h: 0.6, d: 0.7, body: '#d3263f', ribbon: '#f7f1e3', ry: -0.35 },
            { x: 0.6, z: 2.45, w: 0.6, h: 0.55, d: 0.6, body: '#18a999', ribbon: '#f3c35a', ry: 0.15 },
            { x: -1.1, z: 2.3, w: 0.5, h: 0.42, d: 0.5, body: '#f3c35a', ribbon: '#d3263f', ry: 0.6 },
            { x: 2.55, z: -0.6, w: 0.75, h: 0.55, d: 0.75, body: '#7b3fe4', ribbon: '#f7f1e3', ry: -0.2 }
        ];
        giftSpecs.forEach((g) => this.gifts.add(this._createGift(g)));
        tree.add(this.gifts);
    }

    _createGift({ x, z, w, h, d, body, ribbon, ry }) {
        const T = window.THREE;
        const group = new T.Group();
        const bodyMat = new T.MeshStandardMaterial({ color: this._color(body), roughness: 0.5, metalness: 0.05, envMapIntensity: 0.7 });
        const ribbonMat = new T.MeshStandardMaterial({ color: this._color(ribbon), roughness: 0.35, metalness: 0.35, envMapIntensity: 1 });

        const box = new T.Mesh(new T.BoxGeometry(w, h, d), bodyMat);
        box.position.y = h / 2;
        box.castShadow = true;
        box.receiveShadow = true;
        const ribbonA = new T.Mesh(new T.BoxGeometry(w * 0.16, h + 0.012, d + 0.012), ribbonMat);
        ribbonA.position.y = h / 2;
        const ribbonB = new T.Mesh(new T.BoxGeometry(w + 0.012, h + 0.012, d * 0.16), ribbonMat);
        ribbonB.position.y = h / 2;

        const bowGeo = new T.SphereGeometry(0.12 * Math.min(w, d) / 0.6 + 0.04, 14, 10);
        const bowL = new T.Mesh(bowGeo, ribbonMat);
        bowL.scale.set(1.5, 0.55, 0.8);
        bowL.position.set(-0.09, h + 0.04, 0);
        bowL.rotation.z = 0.5;
        const bowR = bowL.clone();
        bowR.position.x = 0.09;
        bowR.rotation.z = -0.5;

        group.add(box, ribbonA, ribbonB, bowL, bowR);
        group.position.set(x, 0.1, z);
        group.rotation.y = ry;
        return group;
    }

    /** ดวงไฟสำหรับเกมที่ 7: ลูกแก้วโปร่งแสงที่จะสว่างเมื่อผู้เล่นติดตั้งสำเร็จ */
    _buildGameBulb(group, tier, index) {
        const T = window.THREE;
        const palette = ['#ff4d5e', '#ffc94d', '#4ade80', '#5ac8ff', '#ff7ad9', '#ffffff'];
        const color = this._color(palette[index]);
        // ตำแหน่งบนต้นไม้: เมื่อหมุนต้นไม้ไปที่มุม a องศา ดวงไฟนี้จะหันมาด้านหน้ากล้องพอดี
        const theta = Math.PI / 2 + THREE_DEG(TREE_ANGLES[index]);
        const p = tierSurface(tier, theta, 0.02);
        const ly = p.y - tier.base - 0.1;

        const mat = new T.MeshStandardMaterial({
            color: color.clone().multiplyScalar(0.55), emissive: color.clone(), emissiveIntensity: 0.08,
            roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.94
        });
        const orb = new T.Mesh(new T.SphereGeometry(0.25, 24, 18), mat);
        orb.position.set(p.x * 1.05, ly, p.z * 1.05);
        orb.castShadow = true;
        const cap = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 0.1, 12), this.mats.gold);
        cap.position.set(orb.position.x, ly + 0.26, orb.position.z);

        const halo = new T.Sprite(new T.SpriteMaterial({
            map: this.glowTex, color: color.clone(), transparent: true, opacity: 0,
            blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
        }));
        halo.position.copy(orb.position);
        halo.scale.setScalar(1.2);
        halo.visible = false;

        const ring = new T.Sprite(new T.SpriteMaterial({
            map: this.ringTex, color: this._color('#ffd24d'), transparent: true, opacity: 0.95,
            depthTest: false, depthWrite: false, toneMapped: false
        }));
        ring.position.copy(orb.position);
        ring.scale.setScalar(0.8);
        ring.visible = false;
        ring.renderOrder = 10;

        group.add(orb, cap, halo, ring);
        this.gameBulbList[index] = { orb, mat, halo, ring, color, lit: false };
    }

    _buildSnow() {
        const T = window.THREE;
        const count = this.opts.snowCount;
        const positions = new Float32Array(count * 3);
        this.snowSpeed = new Float32Array(count);
        this.snowPhase = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 16;
            positions[i * 3 + 1] = Math.random() * 10;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
            this.snowSpeed[i] = 0.35 + Math.random() * 0.6;
            this.snowPhase[i] = Math.random() * Math.PI * 2;
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(positions, 3));
        this.snow = new T.Points(geo, new T.PointsMaterial({
            map: this.flakeTex, color: 0xffffff, size: 0.13, transparent: true, opacity: 0.9,
            depthWrite: false, sizeAttenuation: true, toneMapped: false
        }));
        this.snow.frustumCulled = false;
        this.scene.add(this.snow);
    }

    /* ---------- เหตุการณ์ (ลาก / คีย์บอร์ด / ขนาด / มองเห็น) ---------- */
    _bindEvents() {
        const canvas = this.renderer.domElement;

        canvas.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            this.dragging = true;
            this.velocity = 0;
            this.pointerState = { x: e.clientX, t: performance.now() };
            this.lastInteraction = performance.now();
            canvas.setPointerCapture?.(e.pointerId);
            canvas.classList.add('is-dragging');
        });

        canvas.addEventListener('pointermove', (e) => {
            if (!this.dragging) return;
            const now = performance.now();
            const dx = e.clientX - this.pointerState.x;
            const dtSec = Math.max(0.008, (now - this.pointerState.t) / 1000);
            const deltaDeg = dx * this.opts.dragSensitivity;
            this.addAngle(deltaDeg);
            // เก็บความเร็วเฉลี่ยไว้ทำแรงเฉื่อยตอนปล่อยนิ้ว
            this.velocity = this.velocity * 0.6 + (deltaDeg / dtSec) * 0.4;
            this.pointerState = { x: e.clientX, t: now };
            this.lastInteraction = now;
        });

        const endDrag = () => {
            if (!this.dragging) return;
            this.dragging = false;
            this.velocity = clamp(this.velocity, -420, 420);
            this.lastInteraction = performance.now();
            canvas.classList.remove('is-dragging');
        };
        canvas.addEventListener('pointerup', endDrag);
        canvas.addEventListener('pointercancel', endDrag);
        canvas.addEventListener('lostpointercapture', endDrag);

        if (this.opts.keyboard) {
            canvas.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowLeft') { e.preventDefault(); this.addAngle(-6); }
                if (e.key === 'ArrowRight') { e.preventDefault(); this.addAngle(6); }
                this.velocity = 0;
                this.lastInteraction = performance.now();
            });
        }

        if ('ResizeObserver' in window) {
            this.resizeObserver = new ResizeObserver(() => this._resize());
            this.resizeObserver.observe(this.container);
        } else {
            window.addEventListener('resize', () => this._resize());
        }

        if ('IntersectionObserver' in window) {
            this.intersectionObserver = new IntersectionObserver((entries) => {
                this.visible = entries.some((entry) => entry.isIntersecting);
                this._syncLoop();
            }, { threshold: 0.01 });
            this.intersectionObserver.observe(this.container);
        } else {
            this.visible = true;
        }

        document.addEventListener('visibilitychange', () => this._syncLoop());
        this._syncLoop();
    }

    _syncLoop() {
        const shouldRun = this.ready && this.visible && !document.hidden;
        if (shouldRun && !this.rafId) {
            this._resize();
            this.lastTime = performance.now();
            this.rafId = requestAnimationFrame(this._tick);
        } else if (!shouldRun && this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = 0;
        }
    }

    _resize() {
        if (!this.ready) return false;
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        if (w < 2 || h < 2) return false;
        this.width = w;
        this.height = h;
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this._updateCamera(true);
        return true;
    }

    /** ปรับระยะกล้องให้เห็นต้นไม้ทั้งต้นเสมอ ทั้งจอกว้างและจอแนวตั้งบนมือถือ */
    _updateCamera(immediate = false) {
        if (!this.width) return;
        if (immediate) this.curZoom = this.zoom;
        const tanHalf = Math.tan(window.THREE.MathUtils.degToRad(this.camera.fov / 2));
        const needHeight = 10.6;   // ความสูงที่ต้องเห็น (รวมดาวและเงา)
        const needWidth = 8.2;    // ความกว้างที่ต้องเห็น (รวมของขวัญ)
        const fitDist = Math.max(needHeight / (2 * tanHalf), needWidth / (2 * tanHalf * this.camera.aspect));
        this.cameraDist = fitDist / this.curZoom;
        const lookY = 3.45;
        this.camera.position.set(0, lookY + this.cameraDist * 0.17, this.cameraDist);
        this.camera.lookAt(0, lookY, 0);
    }

    _unitsPerPixel() {
        const tanHalf = Math.tan(window.THREE.MathUtils.degToRad(this.camera.fov / 2));
        return (2 * this.cameraDist * tanHalf) / this.height;
    }

    /* ---------- วงจรเรนเดอร์ ---------- */
    _tick(now) {
        this.rafId = requestAnimationFrame(this._tick);
        const dt = Math.min(0.05, (now - this.lastTime) / 1000 || 0.016);
        this.lastTime = now;
        const time = now / 1000;

        // แรงเฉื่อยหลังปล่อยนิ้ว + หมุนอัตโนมัติ (หยุดชั่วคราวเมื่อผู้ใช้เพิ่งสัมผัส)
        if (!this.dragging) {
            if (Math.abs(this.velocity) > 0.5) {
                this.addAngle(this.velocity * dt);
                this.velocity *= Math.exp(-dt * 3.4);
            } else if (this.autoRotate && now - this.lastInteraction > 2200) {
                this.addAngle(this.opts.autoRotateSpeed * dt);
            }
        }

        // ซูมและตำแหน่งเคลื่อนไหวนุ่มนวล
        const ease = 1 - Math.exp(-dt * 9);
        this.curZoom += (this.zoom - this.curZoom) * ease;
        this._updateCamera();
        this.curX += (this.offsetX - this.curX) * ease;
        this.curY += (this.offsetY - this.curY) * ease;
        const upp = this._unitsPerPixel();
        this.worldGroup.position.set(this.curX * upp, -this.curY * upp, 0);

        // ฉากเปิดตัว: ต้นไม้ค่อยๆ ผุดขึ้นทีละชั้น หมุนเข้ามา แล้วไฟค่อยๆ สว่าง
        this.introT += dt;
        const it = this.introT;
        const introSpin = (1 - easeOutCubic(it / 1.9)) * 160;
        this.treeGroup.rotation.y = window.THREE.MathUtils.degToRad(this.angle + introSpin);

        const baseScale = Math.max(0.0001, easeOutBack(it / 0.55));
        this.baseParts.scale.setScalar(baseScale);
        this.gifts.scale.setScalar(Math.max(0.0001, easeOutBack((it - 0.3) / 0.6)));
        this.tierGroups.forEach((group, i) => {
            const s = Math.max(0.0001, easeOutBack((it - 0.12 - i * 0.1) / 0.6));
            group.scale.setScalar(s);
        });
        this.tinsel.scale.setScalar(Math.max(0.0001, easeOutCubic((it - 0.8) / 0.8)));
        const starPop = Math.max(0.0001, easeOutBack((it - 1.0) / 0.55));
        this.star.scale.setScalar(starPop);
        this.star.rotation.y = time * 0.9;
        this.star.position.y = TREE_TOP_Y + 0.28 + Math.sin(time * 1.6) * 0.04;

        // ไฟประดับ: เปิด-ปิดแบบค่อยเป็นค่อยไป
        const targetLevel = this.lightsOn && it > 1.25 ? 1 : (this.lightsOn ? 0 : 0.1);
        this.lightLevel += (targetLevel - this.lightLevel) * (1 - Math.exp(-dt * 5));
        const level = this.lightLevel;

        this.stringBulbs.forEach((b) => {
            const tw = 0.5 + 0.5 * Math.sin(time * b.speed + b.phase);
            const brightness = 0.1 + 0.9 * level * (0.55 + 0.45 * tw);
            b.bulb.material.color.copy(b.baseColor).multiplyScalar(brightness);
            b.halo.material.opacity = level * 0.85 * (0.45 + 0.55 * tw);
            b.halo.scale.setScalar(0.34 + 0.16 * tw * level);
        });
        this.glowLights.forEach(({ light, base }, i) => {
            light.intensity = base * level * (0.85 + 0.15 * Math.sin(time * 2.1 + i * 2));
        });
        this.starLight.intensity = 1.6 * (0.35 + 0.65 * level) * Math.min(1, starPop);
        this.starMat.emissiveIntensity = 0.45 + 0.4 * level + Math.sin(time * 3) * 0.05;
        this.starGlow.material.opacity = (0.45 + 0.4 * level) * Math.min(1, starPop);
        this.starGlow.scale.setScalar(2.1 + Math.sin(time * 2.4) * 0.18 + (it < 1.6 ? (1.6 - it) * 1.4 : 0));
        this.glowFloor.material.opacity = 0.14 + 0.26 * level;

        if (this.gameBulbList.length) this._updateGameBulbs(time);
        if (this.snow) this._updateSnow(dt, time);

        this.renderer.render(this.scene, this.camera);
    }

    _updateGameBulbs(time) {
        const near = this.targetAngle !== null && angleDistance(this.angle, this.targetAngle) <= 18;
        const targetIndex = this.targetAngle === null ? -1 : TREE_ANGLES.indexOf(this.targetAngle);
        const readyColor = this._color('#6bff9e');
        const hintColor = this._color('#ffd24d');

        this.gameBulbList.forEach((b, i) => {
            if (!b) return;
            const pulse = 0.5 + 0.5 * Math.sin(time * (near ? 7 : 3.2));
            if (b.lit) {
                b.mat.emissiveIntensity = 1.6 + 0.35 * Math.sin(time * 4 + i);
                b.halo.visible = true;
                b.halo.material.opacity = 0.9;
                b.halo.scale.setScalar(1.25 + 0.15 * Math.sin(time * 3 + i));
                b.ring.visible = false;
            } else {
                const isTarget = i === targetIndex;
                b.mat.emissiveIntensity = isTarget ? 0.25 + 0.35 * pulse : 0.08;
                b.halo.visible = isTarget;
                b.halo.material.opacity = 0.18 + 0.22 * pulse;
                b.ring.visible = isTarget;
                b.ring.material.color.copy(near ? readyColor : hintColor);
                b.ring.scale.setScalar(0.85 + 0.3 * pulse);
            }
        });
    }

    _updateSnow(dt, time) {
        const attr = this.snow.geometry.attributes.position;
        const arr = attr.array;
        for (let i = 0; i < this.snowSpeed.length; i++) {
            arr[i * 3 + 1] -= this.snowSpeed[i] * dt;
            arr[i * 3] += Math.sin(time * 0.7 + this.snowPhase[i]) * 0.18 * dt;
            if (arr[i * 3 + 1] < 0) {
                arr[i * 3 + 1] = 9.5 + Math.random();
                arr[i * 3] = (Math.random() - 0.5) * 16;
            }
        }
        attr.needsUpdate = true;
    }

    /* ---------- API สำหรับให้ UI ภายนอกเรียกใช้ ---------- */
    _emitAngle() {
        this.opts.onAngleChange?.(this.angle);
    }

    _emitMove() {
        this.opts.onMoveChange?.(this.offsetX, this.offsetY);
    }

    getAngle() { return this.angle; }

    setAngle(deg) {
        this.angle = normalizeAngle(deg);
        this.velocity = 0;
        this.lastInteraction = performance.now();
        this._emitAngle();
    }

    addAngle(delta) {
        this.angle = normalizeAngle(this.angle + delta);
        this._emitAngle();
    }

    /** ย้ายต้นไม้ (หน่วยพิกเซลบนหน้าจอ) พร้อมจำกัดไม่ให้หลุดกรอบ */
    setOffset(x, y) {
        const w = this.container.clientWidth || 600;
        const h = this.container.clientHeight || 400;
        const maxX = Math.max(40, w * 0.34);
        const maxY = Math.max(25, h * 0.18);
        this.offsetX = clamp(x, -maxX, maxX);
        this.offsetY = clamp(y, -maxY, maxY);
        this.lastInteraction = performance.now();
        this._emitMove();
    }

    moveBy(dx, dy) { this.setOffset(this.offsetX + dx, this.offsetY + dy); }

    setZoom(value) { this.zoom = clamp(value, 0.6, 1.7); }

    setLights(on) { this.lightsOn = !!on; }
    toggleLights() { this.setLights(!this.lightsOn); return this.lightsOn; }

    setAutoRotate(on) {
        this.autoRotate = !!on;
        this.lastInteraction = -9999;
    }

    setTargetAngle(deg) { this.targetAngle = deg === null ? null : normalizeAngle(deg); }

    lightGameBulb(index, lit = true) {
        if (lit) this.litBulbs.add(index); else this.litBulbs.delete(index);
        const b = this.gameBulbList?.[index];
        if (b) b.lit = lit;
    }

    resetGameBulbs() {
        this.litBulbs.clear();
        this.targetAngle = null;
        (this.gameBulbList || []).forEach((b) => { if (b) b.lit = false; });
    }

    reset() {
        this.velocity = 0;
        this.angle = 0;
        this.offsetX = 0;
        this.offsetY = 0;
        this.zoom = this.opts.zoom;
        this.lightsOn = true;
        this.autoRotate = this.opts.autoRotate;
        this.resetGameBulbs();
        this._emitAngle();
        this._emitMove();
    }

    resize() { this._resize(); }

    dispose() {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
        this.resizeObserver?.disconnect();
        this.intersectionObserver?.disconnect();
        this.renderer?.dispose();
    }
}

/** แปลงองศาเป็นเรเดียนโดยไม่ต้องพึ่ง THREE ตอนสร้างค่าคงที่ */
function THREE_DEG(deg) { return (deg * Math.PI) / 180; }


/* =========================================================================
   3) หิมะ / ต้อนรับ / ธีม / นาฬิกา / นับถอยหลัง / เมนูนำทาง
   ========================================================================= */

/* ---- หิมะตกทั่วหน้าเว็บ ---- */
(function createSnowflakes() {
    const layer = $('#snowfallLayer');
    if (!layer || prefersReducedMotion) return;
    const count = window.innerWidth < 640 ? 18 : 30;
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
        const flake = document.createElement('span');
        flake.className = 'snowflake';
        flake.textContent = i % 3 === 0 ? '❄' : '•';
        flake.style.left = `${Math.random() * 100}%`;
        flake.style.animationDuration = `${8 + Math.random() * 9}s`;
        flake.style.animationDelay = `${-Math.random() * 14}s`;
        flake.style.fontSize = `${11 + Math.random() * 9}px`;
        flake.style.opacity = `${0.35 + Math.random() * 0.45}`;
        fragment.appendChild(flake);
    }
    layer.appendChild(fragment);
})();

/* ---- Modal ต้อนรับ ---- */
const welcomeModal = $('#welcomeModal');
const userNameInput = $('#userName');
const loginBtn = $('#loginBtn');
const loginError = $('#loginError');
const welcomeText = $('#welcomeText');

function submitLogin() {
    const name = userNameInput.value.trim();
    if (name === '') {
        loginError.textContent = '⚠️ กรุณากรอกชื่อของคุณก่อนเข้าสู่ระบบ';
        userNameInput.classList.add('is-invalid');
        userNameInput.focus();
        return;
    }
    userNameInput.classList.remove('is-invalid');
    loginError.textContent = '';
    welcomeModal.style.display = 'none';
    document.body.classList.remove('modal-open');
    welcomeText.textContent = `🎄 ยินดีต้อนรับ คุณ${name}`;
    showToast(`สวัสดีคุณ${name} ขอให้สนุกกับเทศกาลคริสต์มาส 🎅`);
}

loginBtn.addEventListener('click', submitLogin);
userNameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitLogin(); });
userNameInput.addEventListener('input', () => {
    userNameInput.classList.remove('is-invalid');
    loginError.textContent = '';
});
document.body.classList.add('modal-open');
userNameInput.focus();

/* ---- สลับธีมสว่าง/มืด (จำค่าที่เลือกไว้) ---- */
const themeToggleBtn = $('#themeToggleBtn');

function applyTheme(theme) {
    const isLight = theme === 'light';
    document.body.classList.toggle('light-theme', isLight);
    document.body.classList.toggle('dark-theme', !isLight);
    themeToggleBtn.textContent = isLight ? '🌙 ธีมมืด' : '☀️ ธีมสว่าง';
    themeToggleBtn.setAttribute('aria-pressed', String(isLight));
}

try {
    applyTheme(localStorage.getItem('xmas-theme') === 'light' ? 'light' : 'dark');
} catch (err) {
    applyTheme('dark');
}

themeToggleBtn.addEventListener('click', () => {
    const next = document.body.classList.contains('light-theme') ? 'dark' : 'light';
    applyTheme(next);
    try { localStorage.setItem('xmas-theme', next); } catch (err) { /* ไม่รองรับ storage ก็ข้ามไป */ }
});

/* ---- นาฬิกาดิจิทัล + นับถอยหลังสู่วันคริสต์มาส ---- */
const digitalClock = $('#digitalClock');
const cdEls = { days: $('#cdDays'), hours: $('#cdHours'), mins: $('#cdMins'), secs: $('#cdSecs'), caption: $('#cdCaption') };
const pad2 = (n) => String(n).padStart(2, '0');

function updateClockAndCountdown() {
    const now = new Date();
    digitalClock.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;

    const year = now.getFullYear();
    const isChristmasDay = now.getMonth() === 11 && now.getDate() === 25;
    let target = new Date(year, 11, 25, 0, 0, 0);
    if (now > target && !isChristmasDay) target = new Date(year + 1, 11, 25, 0, 0, 0);

    if (isChristmasDay) {
        cdEls.days.textContent = cdEls.hours.textContent = cdEls.mins.textContent = cdEls.secs.textContent = '00';
        cdEls.caption.textContent = 'วันนี้วันคริสต์มาส! สุขสันต์วันคริสต์มาส 🎅';
        return;
    }
    const diff = Math.max(0, target - now);
    cdEls.days.textContent = pad2(Math.floor(diff / 86400000));
    cdEls.hours.textContent = pad2(Math.floor(diff / 3600000) % 24);
    cdEls.mins.textContent = pad2(Math.floor(diff / 60000) % 60);
    cdEls.secs.textContent = pad2(Math.floor(diff / 1000) % 60);
    cdEls.caption.textContent = `นับถอยหลังสู่วันที่ 25 ธันวาคม ${target.getFullYear() + 543}`;
}

updateClockAndCountdown();
setInterval(updateClockAndCountdown, 1000);

/* ---- เมนูนำทาง: ไฮไลต์หัวข้อที่กำลังอ่านอยู่ ---- */
(function setupScrollSpy() {
    const links = $$('.nav-link');
    const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            links.forEach((a) => a.removeAttribute('aria-current'));
            map.get(entry.target.id)?.setAttribute('aria-current', 'true');
        });
    }, { rootMargin: '-30% 0px -60% 0px' });
    map.forEach((_, id) => {
        const section = document.getElementById(id);
        if (section) observer.observe(section);
    });
})();


/* =========================================================================
   4) ส่วนแสดงต้นคริสต์มาส 3D (Hero)
   ========================================================================= */
const showcaseStage = $('#showcaseStage');
const showcaseAngleLabel = $('#showcaseAngleLabel');
const showcasePosLabel = $('#showcasePosLabel');
const showcaseAngleSlider = $('#showcaseAngleSlider');
const showcaseZoomSlider = $('#showcaseZoomSlider');
const showcaseZoomValue = $('#showcaseZoomValue');
const showcaseLightsBtn = $('#showcaseLightsBtn');
const showcaseAutoBtn = $('#showcaseAutoBtn');
const showcaseResetBtn = $('#showcaseResetBtn');

const showcaseTree = new ChristmasTree3D($('#showcaseTree'), {
    autoRotate: !prefersReducedMotion,
    keyboard: true,
    snowCount: window.innerWidth < 640 ? 120 : 240,
    onAngleChange: (angle) => {
        showcaseAngleSlider.value = Math.round(angle);
        showcaseAngleLabel.textContent = `🔄 มุมมอง ${Math.round(angle)}°`;
    },
    onMoveChange: (x, y) => {
        showcasePosLabel.textContent = `📍 ตำแหน่ง (${Math.round(x)}, ${Math.round(y)})`;
    }
});

function syncShowcaseButtons() {
    showcaseLightsBtn.textContent = showcaseTree.lightsOn ? '✨ ไฟประดับ: เปิด' : '🌑 ไฟประดับ: ปิด';
    showcaseLightsBtn.setAttribute('aria-pressed', String(showcaseTree.lightsOn));
    showcaseAutoBtn.textContent = showcaseTree.autoRotate ? '⏸ หยุดหมุนอัตโนมัติ' : '🔁 หมุนอัตโนมัติ';
    showcaseAutoBtn.setAttribute('aria-pressed', String(showcaseTree.autoRotate));
}

function syncShowcaseZoom() {
    showcaseZoomSlider.value = Math.round(showcaseTree.zoom * 100);
    showcaseZoomValue.textContent = `${Math.round(showcaseTree.zoom * 100)}%`;
}

$$('[data-sc-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
        const step = 22;
        const dir = btn.dataset.scMove;
        if (dir === 'left') showcaseTree.moveBy(-step, 0);
        if (dir === 'right') showcaseTree.moveBy(step, 0);
        if (dir === 'up') showcaseTree.moveBy(0, -step);
        if (dir === 'down') showcaseTree.moveBy(0, step);
    });
});

$$('[data-sc-rot]').forEach((btn) => {
    btn.addEventListener('click', () => {
        showcaseTree.setAngle(showcaseTree.getAngle() + parseInt(btn.dataset.scRot, 10));
    });
});

showcaseAngleSlider.addEventListener('input', () => showcaseTree.setAngle(parseInt(showcaseAngleSlider.value, 10)));
showcaseZoomSlider.addEventListener('input', () => {
    showcaseTree.setZoom(parseInt(showcaseZoomSlider.value, 10) / 100);
    syncShowcaseZoom();
});
showcaseLightsBtn.addEventListener('click', () => { showcaseTree.toggleLights(); syncShowcaseButtons(); });
showcaseAutoBtn.addEventListener('click', () => { showcaseTree.setAutoRotate(!showcaseTree.autoRotate); syncShowcaseButtons(); });
showcaseResetBtn.addEventListener('click', () => {
    showcaseTree.reset();
    syncShowcaseButtons();
    syncShowcaseZoom();
});

showcaseAngleLabel.textContent = '🔄 มุมมอง 0°';
showcasePosLabel.textContent = '📍 ตำแหน่ง (0, 0)';
syncShowcaseButtons();
syncShowcaseZoom();


/* =========================================================================
   5) ร้านค้าและตะกร้า (ตรวจสต็อกจริง: เพิ่มแล้วจำนวนคงเหลือลด, ลบแล้วคืนสต็อก)
   ========================================================================= */
function createProductSvg(bgStart, bgEnd, accent, emoji, label) {
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
            <defs>
                <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="${bgStart}"/>
                    <stop offset="100%" stop-color="${bgEnd}"/>
                </linearGradient>
                <radialGradient id="s" cx="50%" cy="45%" r="55%">
                    <stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>
                    <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
                </radialGradient>
            </defs>
            <rect width="320" height="180" fill="url(#g)"/>
            <rect width="320" height="180" fill="url(#s)"/>
            <circle cx="276" cy="30" r="46" fill="${accent}" fill-opacity="0.2"/>
            <circle cx="44" cy="158" r="58" fill="#fbbf24" fill-opacity="0.14"/>
            <circle cx="236" cy="132" r="3.5" fill="#ffffff" fill-opacity="0.8"/>
            <circle cx="84" cy="40" r="2.8" fill="#ffffff" fill-opacity="0.75"/>
            <circle cx="40" cy="96" r="2" fill="#ffffff" fill-opacity="0.6"/>
            <circle cx="292" cy="108" r="2.2" fill="#ffffff" fill-opacity="0.6"/>
            <text x="160" y="76" font-size="52" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
            <rect x="60" y="120" width="200" height="30" rx="15" fill="#0b1411" fill-opacity="0.72"/>
            <text x="160" y="135.5" fill="#fde68a" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${label}</text>
        </svg>
    `.trim();
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const products = [
    { id: 1, name: 'เมาส์ไร้สาย RGB', price: 590, stock: 15, image: createProductSvg('#7f1d1d', '#991b1b', '#fbbf24', '🖱️', 'SANTA RGB MOUSE') },
    { id: 2, name: 'คีย์บอร์ดกลไก', price: 1290, stock: 3, image: createProductSvg('#14532d', '#166534', '#fde047', '⌨️', 'PINE MECHANICAL KB') },
    { id: 3, name: 'หูฟังตัดเสียงรบกวน', price: 890, stock: 8, image: createProductSvg('#881337', '#14532d', '#34d399', '🎧', 'FESTIVE ANC HEADSET') },
    { id: 4, name: 'แผ่นรองเมาส์ไซส์ใหญ่', price: 250, stock: 2, image: createProductSvg('#1e3a8a', '#14532d', '#f87171', '🖥️', 'SNOW XL DESK MAT') },
    { id: 5, name: 'เว็บแคม Full HD 60fps', price: 1150, stock: 7, image: createProductSvg('#991b1b', '#78350f', '#facc15', '📷', 'HOLIDAY HD WEBCAM') },
    { id: 6, name: 'ไฟตั้งโต๊ะ LED โทนอุ่น', price: 690, stock: 12, image: createProductSvg('#064e3b', '#7f1d1d', '#fde68a', '💡', 'WARM XMAS LAMP') }
];

const productListEl = $('#productList');
const cartListEl = $('#cart');
const totalPriceEl = $('#totalPrice');
const dashCartCount = $('#dashCartCount');
const dashCartTotal = $('#dashCartTotal');
const dashClearedGames = $('#dashClearedGames');
const dashGameFill = $('#dashGameFill');
const dashSurveyStatus = $('#dashSurveyStatus');

const stockLeft = new Map(products.map((p) => [p.id, p.stock]));
const cartItems = []; // [{ uid, product }]
let cartUid = 0;
const clearedGameSet = new Set();
const TOTAL_GAMES = 7;

function syncDashboard() {
    const total = cartItems.reduce((sum, item) => sum + item.product.price, 0);
    dashCartCount.textContent = `${cartItems.length} ชิ้น`;
    dashCartTotal.textContent = `${total.toLocaleString()} บาท`;
    dashClearedGames.textContent = `${clearedGameSet.size} / ${TOTAL_GAMES} ด่าน`;
    if (dashGameFill) dashGameFill.style.width = `${(clearedGameSet.size / TOTAL_GAMES) * 100}%`;
}

function buildProductCard(product) {
    const card = document.createElement('article');
    card.className = 'product-card';
    card.dataset.id = product.id;

    const imgWrap = document.createElement('div');
    imgWrap.className = 'product-img-wrap';
    const img = document.createElement('img');
    img.className = 'product-img';
    img.src = product.image;
    img.alt = product.name;
    img.loading = 'lazy';
    imgWrap.appendChild(img);

    const title = document.createElement('h3');
    title.className = 'product-name';
    title.textContent = product.name;

    const meta = document.createElement('div');
    meta.className = 'product-meta';
    const stock = document.createElement('span');
    stock.className = 'product-stock';
    const price = document.createElement('strong');
    price.className = 'product-price';
    price.textContent = `${product.price.toLocaleString()} บาท`;
    meta.append(stock, price);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-primary add-to-cart-btn';
    btn.dataset.id = product.id;

    card.append(imgWrap, title, meta, btn);
    return card;
}

function refreshProductCard(productId) {
    const card = productListEl.querySelector(`.product-card[data-id="${productId}"]`);
    if (!card) return;
    const left = stockLeft.get(productId);
    const stock = card.querySelector('.product-stock');
    const btn = card.querySelector('.add-to-cart-btn');
    stock.textContent = left > 0 ? `คงเหลือ ${left} ชิ้น` : 'สินค้าหมด';
    stock.classList.toggle('low', left > 0 && left <= 3);
    stock.classList.toggle('out', left === 0);
    btn.disabled = left === 0;
    btn.textContent = left === 0 ? 'สินค้าหมดแล้ว' : '+ เพิ่มลงตะกร้า';
}

products.forEach((product) => {
    productListEl.appendChild(buildProductCard(product));
    refreshProductCard(product.id);
});

function renderCart() {
    cartListEl.replaceChildren();
    if (cartItems.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'empty-cart-msg';
        empty.textContent = 'ยังไม่มีสินค้าในตะกร้า เลือกของขวัญที่ถูกใจได้เลย';
        cartListEl.appendChild(empty);
    } else {
        cartItems.forEach(({ uid, product }) => {
            const li = document.createElement('li');
            li.className = 'cart-item';
            li.dataset.uid = uid;

            const name = document.createElement('span');
            name.className = 'cart-item-name';
            name.textContent = product.name;
            const price = document.createElement('span');
            price.className = 'cart-item-price';
            price.textContent = `${product.price.toLocaleString()} บ.`;

            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'btn-remove';
            remove.setAttribute('aria-label', `ลบ ${product.name} ออกจากตะกร้า`);
            remove.textContent = '✕';

            li.append(name, price, remove);
            cartListEl.appendChild(li);
        });
    }
    const total = cartItems.reduce((sum, item) => sum + item.product.price, 0);
    totalPriceEl.textContent = total.toLocaleString();
    syncDashboard();
}

function addToCart(product) {
    const left = stockLeft.get(product.id);
    if (left <= 0) {
        showToast(`${product.name} หมดสต็อกแล้ว`);
        return;
    }
    stockLeft.set(product.id, left - 1);
    cartItems.push({ uid: ++cartUid, product });
    refreshProductCard(product.id);
    renderCart();
    showToast(`เพิ่ม ${product.name} ลงตะกร้าแล้ว`);
}

productListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.add-to-cart-btn');
    if (!btn) return;
    const product = products.find((p) => p.id === parseInt(btn.dataset.id, 10));
    if (product) addToCart(product);
});

cartListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-remove');
    if (!btn) return;
    const uid = parseInt(btn.closest('.cart-item').dataset.uid, 10);
    const index = cartItems.findIndex((item) => item.uid === uid);
    if (index === -1) return;
    const [removed] = cartItems.splice(index, 1);
    stockLeft.set(removed.product.id, stockLeft.get(removed.product.id) + 1);
    refreshProductCard(removed.product.id);
    renderCart();
});

renderCart();


/* =========================================================================
   6) มินิเกม 7 เกม
   ========================================================================= */
const gameTabs = $$('.tab-btn');
const startGameBtn = $('#startGameBtn');
const targetBtn = $('#targetBtn');
const goalTextEl = $('#goalText');
const livesTextEl = $('#livesText');
const clickScoreEl = $('#clickScore');
const gameResultEl = $('#gameResult');

const clickerGameBox = $('#clickerGameBox');
const keyGameBox = $('#keyGameBox');
const keyPressCountEl = $('#keyPressCount');
const sleighBar = $('#sleighBar');

const musicGameBox = $('#musicGameBox');
const musicPromptEl = $('#musicPrompt');
const musicSheetBar = $('#musicSheetBar');
const noteBtns = $$('.note-btn');

const glideGameBox = $('#glideGameBox');
const glideDot = $('#glideDot');
const hazardDot = $('#hazardDot');

const memoryGameBox = $('#memoryGameBox');
const memoryStatusText = $('#memoryStatusText');
const memoryBtns = $$('.memory-btn');

const guessGameBox = $('#guessGameBox');
const guessInput = $('#guessInput');
const guessSubmitBtn = $('#guessSubmitBtn');
const guessHintBox = $('#guessHintBox');

const tree360GameBox = $('#tree360GameBox');
const treeAngleBadge = $('#treeAngleBadge');
const treeMissionBadge = $('#treeMissionBadge');
const collectOrnamentBtn = $('#collectOrnamentBtn');
const treeAngleSlider = $('#treeAngleSlider');

const JINGLE_BELLS_NOTES = ['E5', 'E5', 'E5', 'E5', 'E5', 'E5', 'E5', 'G5', 'C5', 'D5', 'E5'];
const NOTE_FREQS = { C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
const PAD_FREQUENCIES = [523.25, 659.25, 783.99, 1046.5];

const GAME_GOALS = {
    clicker: { target: 15, maxLives: 3, label: 'คลิกให้ครบ 15 ครั้ง', unit: 'ครั้ง' },
    keyboard: { target: 100, maxLives: 1, label: 'ดันแรงดันให้ถึง 100%', unit: '%' },
    music: { target: JINGLE_BELLS_NOTES.length, maxLives: 3, label: `กดโน้ตเพลงให้ครบ ${JINGLE_BELLS_NOTES.length} ตัว`, unit: 'โน้ต' },
    glide: { target: 12, maxLives: 3, label: 'เก็บดาวให้ครบ 12 ดวง', unit: 'ดวง' },
    memory: { target: 3, maxLives: 3, label: 'ผ่านให้ครบ 3 ด่าน (เริ่มที่ 4 ลำดับ)', unit: 'ด่าน' },
    guess: { target: 1, maxLives: 5, label: 'ทายเลขลับ 1–50 ให้ถูก', unit: 'ครั้ง' },
    tree360: { target: TREE_ANGLES.length, maxLives: 3, label: `หมุนต้นไม้ 360° ติดไฟครบ ${TREE_ANGLES.length} ดวง`, unit: 'ดวง' }
};

const TREE_ANGLE_TOLERANCE = 18;

let currentGame = 'clicker';
let score = 0;
let lives = 3;
let isGameActive = false;

let pressureValue = 25;
let pressureInterval = null;

let songIndex = 0;

let sequenceTimers = [];
let memoryLevel = 1;
let memorySequence = [];
let userStepIndex = 0;
let isShowingSequence = false;

let secretNumber = 0;
let guessAttempts = 0;

let targetTreeAngle = 0;

/* ---- ต้นคริสต์มาส 3D ในเกมที่ 7 (ใช้คลาสเดียวกับ Hero) ---- */
const gameTree = new ChristmasTree3D($('#rotatableTree'), {
    gameBulbs: true,
    zoom: 1.15,
    snowCount: 120,
    keyboard: false,
    onAngleChange: (angle) => {
        treeAngleBadge.textContent = `🔄 มุมหมุน ${Math.round(angle)}°`;
        treeAngleSlider.value = Math.round(angle);
    }
});

function pickNextTreeAngle() {
    // สุ่มเฉพาะมุมที่ยังไม่ได้ติดไฟ เพื่อให้ครบทั้ง 6 ดวงโดยไม่ซ้ำมุม
    const remaining = TREE_ANGLES.filter((a, i) => !gameTree.litBulbs.has(i));
    targetTreeAngle = remaining[Math.floor(Math.random() * remaining.length)];
    gameTree.setTargetAngle(targetTreeAngle);
    treeMissionBadge.textContent = `💡 หมุนให้ดวงไฟที่กะพริบมาอยู่ตรงหน้า (มุม ${targetTreeAngle}°) แล้วกดติดตั้ง!`;
}

function isNearTargetAngle() {
    return angleDistance(gameTree.getAngle(), targetTreeAngle) <= TREE_ANGLE_TOLERANCE;
}

function clearSequenceTimers() {
    sequenceTimers.forEach((id) => clearTimeout(id));
    sequenceTimers = [];
}

function setNoteBtnsDisabled(disabled) {
    noteBtns.forEach((btn) => { btn.disabled = disabled; });
}

function highlightCurrentSongNote() {
    const targetNote = JINGLE_BELLS_NOTES[songIndex];
    noteBtns.forEach((btn) => btn.classList.toggle('cue-note', btn.dataset.note === targetNote));
    musicSheetBar.textContent = `โน้ตที่ ${songIndex + 1} / ${JINGLE_BELLS_NOTES.length}: กดโน้ต ${targetNote}`;
}

function setMemoryPadsDisabled(disabled) {
    memoryBtns.forEach((btn) => { btn.disabled = disabled; });
}

function resetGuessHintStyle() {
    guessHintBox.classList.remove('hint-high', 'hint-low', 'hint-win');
}

function resetAllMiniGames() {
    isGameActive = false;
    clearInterval(pressureInterval);
    clearSequenceTimers();
    score = 0;
    songIndex = 0;
    memoryLevel = 1;
    memorySequence = [];
    userStepIndex = 0;
    isShowingSequence = false;
    guessAttempts = 0;

    const goal = GAME_GOALS[currentGame];
    lives = goal.maxLives;
    goalTextEl.textContent = goal.label;
    livesTextEl.textContent = lives;
    clickScoreEl.textContent = `0 / ${goal.target} ${goal.unit}`;
    gameResultEl.textContent = '';
    gameResultEl.classList.remove('lose-text');

    pressureValue = 25;
    sleighBar.style.width = `${pressureValue}%`;
    keyPressCountEl.textContent = `แรงดันปัจจุบัน: ${pressureValue}%`;

    noteBtns.forEach((btn) => btn.classList.remove('cue-note'));
    musicSheetBar.textContent = 'รอเริ่มเพลง...';
    setNoteBtnsDisabled(true);

    targetBtn.disabled = true;
    glideDot.classList.add('hidden');
    hazardDot.classList.add('hidden');
    setMemoryPadsDisabled(true);

    guessInput.disabled = true;
    guessInput.value = '';
    guessSubmitBtn.disabled = true;
    resetGuessHintStyle();
    guessHintBox.textContent = 'รอเริ่มเกมทายเลข...';

    targetTreeAngle = 0;
    gameTree.reset();
    collectOrnamentBtn.disabled = true;
    treeMissionBadge.textContent = '💡 กด "เริ่มทดสอบ" เพื่อเริ่มประดับไฟต้นไม้ 360°';

    startGameBtn.disabled = false;
}

function finishGame(message, isWin) {
    isGameActive = false;
    clearInterval(pressureInterval);
    clearSequenceTimers();
    targetBtn.disabled = true;
    glideDot.classList.add('hidden');
    hazardDot.classList.add('hidden');
    setNoteBtnsDisabled(true);
    noteBtns.forEach((btn) => btn.classList.remove('cue-note'));
    setMemoryPadsDisabled(true);
    guessInput.disabled = true;
    guessSubmitBtn.disabled = true;
    collectOrnamentBtn.disabled = true;
    gameTree.setTargetAngle(null);
    startGameBtn.disabled = false;

    gameResultEl.textContent = message;
    gameResultEl.classList.toggle('lose-text', !isWin);

    if (isWin) {
        clearedGameSet.add(currentGame);
        syncDashboard();
    }
}

function loseLife(loseMessage) {
    lives--;
    livesTextEl.textContent = Math.max(0, lives);
    playTone(196, 0.28, 'sawtooth', 0.08);
    if (lives <= 0) {
        finishGame(loseMessage, false);
        return true;
    }
    return false;
}

function switchGameView(gameName) {
    currentGame = gameName;
    resetAllMiniGames();

    gameTabs.forEach((btn) => {
        const active = btn.dataset.game === gameName;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
    });

    clickerGameBox.classList.toggle('hidden', gameName !== 'clicker');
    keyGameBox.classList.toggle('hidden', gameName !== 'keyboard');
    musicGameBox.classList.toggle('hidden', gameName !== 'music');
    glideGameBox.classList.toggle('hidden', gameName !== 'glide');
    memoryGameBox.classList.toggle('hidden', gameName !== 'memory');
    guessGameBox.classList.toggle('hidden', gameName !== 'guess');
    tree360GameBox.classList.toggle('hidden', gameName !== 'tree360');

    if (gameName === 'music') {
        musicPromptEl.textContent = 'กด "เริ่มทดสอบ" เพื่อเล่นโน้ตเพลง Jingle Bells ให้ครบตามลำดับ';
    } else if (gameName === 'memory') {
        memoryStatusText.textContent = 'กด "เริ่มทดสอบ" — ด่าน 1 จะสลับเสียงและไฟ 4 ครั้ง แล้วให้กดตาม (ผิด 3 ครั้ง = แพ้!)';
    } else if (gameName === 'tree360') {
        requestAnimationFrame(() => gameTree.resize());
    }
}

gameTabs.forEach((btn) => btn.addEventListener('click', () => switchGameView(btn.dataset.game)));

/* ---- เกมที่ 4: ตำแหน่งดาวและทุ่นระเบิด ---- */
function moveGlideAndHazard() {
    glideDot.classList.remove('hidden');
    hazardDot.classList.remove('hidden');

    const maxTop = glideGameBox.clientHeight - glideDot.offsetHeight - 14;
    const maxLeft = glideGameBox.clientWidth - glideDot.offsetWidth - 14;
    const randomIn = (max) => Math.max(14, Math.floor(Math.random() * Math.max(14, max)));

    const starTop = randomIn(maxTop);
    const starLeft = randomIn(maxLeft);
    glideDot.style.top = `${starTop}px`;
    glideDot.style.left = `${starLeft}px`;

    let bombTop = randomIn(maxTop);
    const bombLeft = randomIn(maxLeft);
    if (Math.abs(bombTop - starTop) < 55 && Math.abs(bombLeft - starLeft) < 55) {
        bombTop = starTop > 100 ? 20 : Math.max(20, maxTop - 20);
    }
    hazardDot.style.top = `${bombTop}px`;
    hazardDot.style.left = `${bombLeft}px`;
}

/* ---- เกมที่ 5: เล่นลำดับไฟ/เสียง ---- */
function flashMemoryPad(padIndex, durationMs = 420) {
    const btn = memoryBtns[padIndex];
    if (!btn) return;
    btn.classList.add('active-tone');
    playTone(PAD_FREQUENCIES[padIndex], durationMs / 1000, 'sine');
    sequenceTimers.push(setTimeout(() => btn.classList.remove('active-tone'), durationMs));
}

/** เล่นลำดับที่จำไว้ แล้วเรียก onDone เมื่อจบ (ใช้ทั้งตอนเริ่มด่านและตอนเล่นซ้ำหลังกดผิด) */
function playMemorySequence(onDone) {
    isShowingSequence = true;
    setMemoryPadsDisabled(true);
    const stepInterval = 680;
    const stillActive = () => isGameActive && currentGame === 'memory';

    memorySequence.forEach((padIdx, idx) => {
        sequenceTimers.push(setTimeout(() => {
            if (stillActive()) flashMemoryPad(padIdx, 400);
        }, idx * stepInterval));
    });
    sequenceTimers.push(setTimeout(() => {
        if (!stillActive()) return;
        isShowingSequence = false;
        setMemoryPadsDisabled(false);
        onDone();
    }, memorySequence.length * stepInterval + 150));
}

function startMemoryRound() {
    clearSequenceTimers();
    userStepIndex = 0;
    const seqLength = 3 + memoryLevel;
    memorySequence = Array.from({ length: seqLength }, () => Math.floor(Math.random() * 4));
    memoryStatusText.textContent = `ด่านที่ ${memoryLevel}: ฟังเสียงและจำลำดับ ${seqLength} ปุ่ม...`;
    playMemorySequence(() => {
        memoryStatusText.textContent = `ถึงตาคุณกดตาม! (กดไปแล้ว 0 / ${seqLength} ปุ่ม)`;
    });
}

/* ---- ปุ่มเริ่มทดสอบ ---- */
startGameBtn.addEventListener('click', () => {
    resetAllMiniGames();
    isGameActive = true;
    startGameBtn.disabled = true;

    if (currentGame === 'clicker') {
        targetBtn.disabled = false;
        moveTargetRandomly();
    } else if (currentGame === 'keyboard') {
        pressureInterval = setInterval(() => {
            if (!isGameActive || currentGame !== 'keyboard') return;
            pressureValue -= 6;
            if (pressureValue <= 0) {
                pressureValue = 0;
                sleighBar.style.width = '0%';
                keyPressCountEl.textContent = 'แรงดันปัจจุบัน: 0%';
                finishGame('💥 แพ้แล้ว! แรงดันลมหนาวดันกลับจนหมดแถบ', false);
                return;
            }
            sleighBar.style.width = `${pressureValue}%`;
            keyPressCountEl.textContent = `แรงดันปัจจุบัน: ${pressureValue}%`;
        }, 180);
    } else if (currentGame === 'music') {
        songIndex = 0;
        setNoteBtnsDisabled(false);
        highlightCurrentSongNote();
        musicPromptEl.textContent = 'กดโน้ตที่เรืองแสงตามลำดับเพื่อบรรเลงเพลง Jingle Bells';
    } else if (currentGame === 'glide') {
        moveGlideAndHazard();
    } else if (currentGame === 'memory') {
        startMemoryRound();
    } else if (currentGame === 'guess') {
        secretNumber = Math.floor(Math.random() * 50) + 1;
        guessInput.disabled = false;
        guessSubmitBtn.disabled = false;
        guessInput.focus();
        resetGuessHintStyle();
        guessHintBox.textContent = 'สุ่มเลขลับ 1–50 แล้ว กรอกเลขแล้วกด "ทายผล"';
    } else if (currentGame === 'tree360') {
        collectOrnamentBtn.disabled = false;
        pickNextTreeAngle();
    }
});

/* ---- เกมที่ 1: ยิงกล่องของขวัญ ---- */
function moveTargetRandomly() {
    const maxTop = clickerGameBox.clientHeight - targetBtn.offsetHeight - 12;
    const maxLeft = clickerGameBox.clientWidth - targetBtn.offsetWidth - 12;
    targetBtn.style.top = `${Math.max(12, Math.floor(Math.random() * Math.max(12, maxTop)))}px`;
    targetBtn.style.left = `${Math.max(12, Math.floor(Math.random() * Math.max(12, maxLeft)))}px`;
}

targetBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!isGameActive || currentGame !== 'clicker') return;
    const goal = GAME_GOALS.clicker;
    score++;
    playTone(784, 0.12, 'triangle');
    clickScoreEl.textContent = `${score} / ${goal.target} ${goal.unit}`;
    if (score >= goal.target) {
        finishGame(`🎉 ชนะแล้ว! คลิกกล่องของขวัญครบ ${goal.target} ครั้ง`, true);
    } else {
        moveTargetRandomly();
    }
});

clickerGameBox.addEventListener('click', () => {
    if (!isGameActive || currentGame !== 'clicker') return;
    const isDead = loseLife('❌ แพ้แล้ว! คลิกพลาดนอกปุ่มครบ 3 ครั้ง');
    if (!isDead) moveTargetRandomly();
});

/* ---- เกมที่ 2 + ปุ่มลัดควบคุมต้นไม้ในเกมที่ 7 ---- */
document.addEventListener('keydown', (e) => {
    // ไม่แย่งปุ่มจากช่องกรอกข้อมูล (เดิมการกด a/d/w/s ทำให้พิมพ์ในช่องอื่นไม่ได้เมื่ออยู่ที่เกมที่ 7)
    if (isTypingTarget(e.target)) return;

    if (currentGame === 'keyboard' && isGameActive && e.code === 'Space') {
        e.preventDefault();
        pressureValue = Math.min(100, pressureValue + 5);
        score = pressureValue;
        sleighBar.style.width = `${pressureValue}%`;
        keyPressCountEl.textContent = `แรงดันปัจจุบัน: ${pressureValue}%`;
        clickScoreEl.textContent = `${pressureValue} / 100 %`;
        if (pressureValue >= 100) {
            finishGame('🎉 ชนะแล้ว! กดสเปซบาร์สู้แรงดันจนพุ่งถึง 100%', true);
        }
        return;
    }

    if (currentGame === 'tree360' && !tree360GameBox.classList.contains('hidden')) {
        const step = 18;
        const key = e.key.toLowerCase();
        if (e.key === 'ArrowLeft' || key === 'a') { e.preventDefault(); gameTree.moveBy(-step, 0); }
        else if (e.key === 'ArrowRight' || key === 'd') { e.preventDefault(); gameTree.moveBy(step, 0); }
        else if (e.key === 'ArrowUp' || key === 'w') { e.preventDefault(); gameTree.moveBy(0, -step); }
        else if (e.key === 'ArrowDown' || key === 's') { e.preventDefault(); gameTree.moveBy(0, step); }
        else if (key === 'q') gameTree.setAngle(gameTree.getAngle() - 15);
        else if (key === 'e') gameTree.setAngle(gameTree.getAngle() + 15);
    }
});

// กันสเปซบาร์ไปกดปุ่มที่โฟกัสอยู่ระหว่างเล่นเกมที่ 2
document.addEventListener('keyup', (e) => {
    if (currentGame === 'keyboard' && isGameActive && e.code === 'Space' && !isTypingTarget(e.target)) {
        e.preventDefault();
    }
});

/* ---- เกมที่ 3: โน้ตเพลง ---- */
noteBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
        if (!isGameActive || currentGame !== 'music') return;
        const pressedNote = btn.dataset.note;
        const expectedNote = JINGLE_BELLS_NOTES[songIndex];

        if (pressedNote === expectedNote) {
            playTone(NOTE_FREQS[pressedNote] || 659.25, 0.24, 'triangle');
            score++;
            songIndex++;
            clickScoreEl.textContent = `${score} / ${GAME_GOALS.music.target} โน้ต`;
            if (songIndex >= JINGLE_BELLS_NOTES.length) {
                finishGame('🎶 ชนะแล้ว! บรรเลงโน้ตเพลงคริสต์มาสครบทั้งท่อน', true);
            } else {
                highlightCurrentSongNote();
            }
        } else {
            const isDead = loseLife('❌ แพ้แล้ว! กดโน้ตผิดจังหวะเพลงครบ 3 ครั้ง');
            if (!isDead) {
                songIndex = 0;
                score = 0;
                clickScoreEl.textContent = `0 / ${GAME_GOALS.music.target} โน้ต`;
                highlightCurrentSongNote();
                musicPromptEl.textContent = 'กดผิดโน้ต! เริ่มเล่นเพลงใหม่ตั้งแต่โน้ตแรก';
            }
        }
    });
});

/* ---- เกมที่ 4: กวาดเมาส์/นิ้วเก็บดาว (ใช้ pointerenter เพื่อให้ทำงานบนจอสัมผัสด้วย) ---- */
glideDot.addEventListener('pointerenter', () => {
    if (!isGameActive || currentGame !== 'glide') return;
    const goal = GAME_GOALS.glide;
    score++;
    playTone(880, 0.14, 'sine');
    clickScoreEl.textContent = `${score} / ${goal.target} ${goal.unit}`;
    if (score >= goal.target) {
        finishGame(`🎉 ชนะแล้ว! กวาดเมาส์เก็บดาวครบ ${goal.target} ดวง`, true);
    } else {
        moveGlideAndHazard();
    }
});

hazardDot.addEventListener('pointerenter', () => {
    if (!isGameActive || currentGame !== 'glide') return;
    const isDead = loseLife('💥 แพ้แล้ว! เมาส์โดนทุ่นหิมะครบ 3 ครั้ง');
    if (!isDead) moveGlideAndHazard();
});

/* ---- เกมที่ 5: จำลำดับ ---- */
memoryBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
        if (!isGameActive || currentGame !== 'memory' || isShowingSequence) return;
        const pressedPad = parseInt(btn.dataset.pad, 10);
        flashMemoryPad(pressedPad, 220);

        if (pressedPad === memorySequence[userStepIndex]) {
            userStepIndex++;
            memoryStatusText.textContent = `ด่านที่ ${memoryLevel}: ถูกต้อง! (${userStepIndex} / ${memorySequence.length} ปุ่ม)`;

            if (userStepIndex === memorySequence.length) {
                score++;
                const goal = GAME_GOALS.memory;
                clickScoreEl.textContent = `${score} / ${goal.target} ${goal.unit}`;

                if (score >= goal.target) {
                    finishGame(`🎉 ชนะแล้ว! ผ่านครบทั้ง ${goal.target} ด่าน`, true);
                } else {
                    memoryLevel++;
                    memoryStatusText.textContent = `ผ่านด่าน ${memoryLevel - 1}! กำลังเตรียมด่านที่ ${memoryLevel}...`;
                    setMemoryPadsDisabled(true);
                    sequenceTimers.push(setTimeout(() => {
                        if (isGameActive && currentGame === 'memory') startMemoryRound();
                    }, 800));
                }
            }
        } else {
            const isDead = loseLife('❌ แพ้แล้ว! จำลำดับปุ่มและเสียงผิดครบ 3 ครั้ง');
            if (!isDead) {
                userStepIndex = 0;
                memoryStatusText.textContent = `กดผิดลำดับ! ฟังลำดับด่านที่ ${memoryLevel} ใหม่อีกครั้ง...`;
                setMemoryPadsDisabled(true);
                sequenceTimers.push(setTimeout(() => {
                    if (!isGameActive || currentGame !== 'memory') return;
                    playMemorySequence(() => {
                        memoryStatusText.textContent = `ลองกดตามใหม่อีกครั้ง (0 / ${memorySequence.length} ปุ่ม)`;
                    });
                }, 700));
            }
        }
    });
});

/* ---- เกมที่ 6: ทายเลข ---- */
function submitGuess() {
    if (!isGameActive || currentGame !== 'guess') return;
    const val = parseInt(guessInput.value, 10);
    if (Number.isNaN(val) || val < 1 || val > 50) {
        resetGuessHintStyle();
        guessHintBox.classList.add('hint-high');
        guessHintBox.textContent = '⚠️ กรุณากรอกตัวเลขระหว่าง 1 ถึง 50';
        return;
    }

    guessAttempts++;
    clickScoreEl.textContent = `${guessAttempts} ครั้ง`;

    if (val === secretNumber) {
        resetGuessHintStyle();
        guessHintBox.classList.add('hint-win');
        guessHintBox.textContent = `🎯 ถูกต้อง! เลขลับคือ ${secretNumber} (ทายไป ${guessAttempts} ครั้ง)`;
        finishGame(`🎉 ชนะแล้ว! ทายเลขลับ ${secretNumber} ถูกในครั้งที่ ${guessAttempts}`, true);
        return;
    }

    const isDead = loseLife(`❌ แพ้แล้ว! ทายผิดครบ 5 ครั้ง (เลขลับคือ ${secretNumber})`);
    if (!isDead) {
        resetGuessHintStyle();
        if (val > secretNumber) {
            guessHintBox.classList.add('hint-high');
            guessHintBox.textContent = `ค่าที่ทายสูงเกินไป (${val})`;
        } else {
            guessHintBox.classList.add('hint-low');
            guessHintBox.textContent = `ค่าที่ทายต่ำเกินไป (${val})`;
        }
        guessInput.value = '';
        guessInput.focus();
    }
}

guessSubmitBtn.addEventListener('click', submitGuess);
guessInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitGuess(); });

/* ---- เกมที่ 7: หมุนต้นไม้ 3D ติดไฟ ---- */
$$('[data-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
        const step = 22;
        const dir = btn.dataset.move;
        if (dir === 'left') gameTree.moveBy(-step, 0);
        if (dir === 'right') gameTree.moveBy(step, 0);
        if (dir === 'up') gameTree.moveBy(0, -step);
        if (dir === 'down') gameTree.moveBy(0, step);
    });
});

$$('[data-rot]').forEach((btn) => {
    btn.addEventListener('click', () => {
        gameTree.setAngle(gameTree.getAngle() + parseInt(btn.dataset.rot, 10));
    });
});

treeAngleSlider.addEventListener('input', () => gameTree.setAngle(parseInt(treeAngleSlider.value, 10)));

collectOrnamentBtn.addEventListener('click', () => {
    if (!isGameActive || currentGame !== 'tree360') return;
    const goal = GAME_GOALS.tree360;

    if (isNearTargetAngle()) {
        gameTree.lightGameBulb(TREE_ANGLES.indexOf(targetTreeAngle), true);
        score++;
        playTone(659.25 + score * 65, 0.2, 'triangle');
        clickScoreEl.textContent = `${score} / ${goal.target} ${goal.unit}`;

        if (score >= goal.target) {
            finishGame(`🎄 ชนะแล้ว! หมุนต้นคริสต์มาส 360° ติดไฟครบ ${goal.target} ดวง`, true);
        } else {
            pickNextTreeAngle();
        }
    } else {
        const isDead = loseLife('❌ แพ้แล้ว! กดติดตั้งไฟผิดมุมครบ 3 ครั้ง');
        if (!isDead) {
            treeMissionBadge.textContent = `⚠️ ยังไม่ตรงมุม ${targetTreeAngle}°! หมุนให้ดวงไฟที่กะพริบมาอยู่ตรงหน้าแล้วลองใหม่`;
        }
    }
});

switchGameView('clicker');
syncDashboard();


/* =========================================================================
   7) แบบสอบถามและสมุดบันทึก
   ========================================================================= */
const surveyForm = $('#surveyForm');
const fullNameInput = $('#fullName');
const emailInput = $('#userEmail');
const ratingGroup = $('#ratingGroup .radio-options');
const feedbackInput = $('#feedback');
const formError = $('#formError');
const surveySummary = $('#surveySummary');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function clearSurveyErrors() {
    emailInput.classList.remove('is-invalid');
    ratingGroup.classList.remove('is-invalid');
    formError.textContent = '';
}

emailInput.addEventListener('input', clearSurveyErrors);
ratingGroup.addEventListener('change', clearSurveyErrors);

/** สร้างบรรทัด "หัวข้อ: ค่า" ด้วย textContent เพื่อกัน XSS จากข้อความที่ผู้ใช้พิมพ์ (เดิมใช้ innerHTML) */
function summaryLine(label, value) {
    const p = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = `${label}: `;
    p.append(strong, document.createTextNode(value));
    return p;
}

surveyForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearSurveyErrors();

    const emailValue = emailInput.value.trim();
    const selectedRating = $('input[name="satisfaction"]:checked');
    let isValid = true;

    if (!EMAIL_PATTERN.test(emailValue)) {
        emailInput.classList.add('is-invalid');
        isValid = false;
    }
    if (!selectedRating) {
        ratingGroup.classList.add('is-invalid');
        isValid = false;
    }
    if (!isValid) {
        formError.textContent = '⚠️ กรุณากรอกอีเมลให้ถูกต้อง และเลือกระดับความพึงพอใจ';
        return;
    }

    const nameDisplay = fullNameInput.value.trim() || 'ไม่ระบุชื่อ';
    const feedbackDisplay = feedbackInput.value.trim() || '-';
    const ratingValue = selectedRating.value;

    surveyForm.reset();
    surveyForm.classList.add('hidden');
    surveySummary.classList.remove('hidden');

    const heading = document.createElement('h3');
    heading.textContent = '✅ ขอบคุณสำหรับความคิดเห็น!';
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'btn-outline';
    again.textContent = 'กรอกแบบสอบถามอีกครั้ง';
    again.addEventListener('click', () => {
        surveySummary.classList.add('hidden');
        surveyForm.classList.remove('hidden');
        dashSurveyStatus.textContent = 'ยังไม่ส่ง';
        fullNameInput.focus();
    });
    surveySummary.replaceChildren(
        heading,
        summaryLine('ชื่อ-นามสกุล', nameDisplay),
        summaryLine('อีเมล', emailValue),
        summaryLine('ความพึงพอใจ', ratingValue),
        summaryLine('ข้อเสนอแนะ', feedbackDisplay),
        again
    );

    dashSurveyStatus.textContent = `ส่งแล้ว (${ratingValue})`;
    showToast('ส่งแบบสอบถามเรียบร้อย ขอบคุณครับ');
});

/* ---- สมุดบันทึกด่วน ---- */
const liveNote = $('#liveNote');
const charCounter = $('#charCounter');
const MAX_NOTE_CHARS = 200;

liveNote.addEventListener('input', () => {
    const length = liveNote.value.length;
    charCounter.textContent = `พิมพ์ไปแล้ว: ${length} / ${MAX_NOTE_CHARS} ตัวอักษร`;
    charCounter.classList.toggle('over-limit', length > MAX_NOTE_CHARS);
});

})();
