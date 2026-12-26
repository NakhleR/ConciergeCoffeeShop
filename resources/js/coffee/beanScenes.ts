import * as T from 'three';
import { arabica } from './beans';
import { studio } from './materials';
import { Tray } from './tray';

const { clamp, smoothstep } = T.MathUtils;

function observe(canvas: HTMLCanvasElement, signal: AbortSignal, draw: (dt: number) => boolean) {
    let visible = false,
        frame = 0,
        last = 0;
    function tick(now: number) {
        const dt = last ? clamp((now - last) * 0.001, 0, 0.05) : 1 / 60;
        last = now;
        frame = draw(dt) ? requestAnimationFrame(tick) : 0;
    }
    function wake() {
        if (visible && !frame && !signal.aborted) {
            last = 0;
            frame = requestAnimationFrame(tick);
        }
    }
    const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) wake();
        else {
            cancelAnimationFrame(frame);
            frame = 0;
        }
    });
    observer.observe(canvas);
    signal.addEventListener(
        'abort',
        () => {
            observer.disconnect();
            cancelAnimationFrame(frame);
        },
        { once: true },
    );
    return wake;
}

function setup(canvas: HTMLCanvasElement, signal: AbortSignal, onLoad?: () => void) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!gl) return;
    const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(0, 1, 1, 0, 1, 6000);
    camera.position.z = 3000;
    const env = studio();
    scene.environment = env;
    const key = new T.DirectionalLight(0xffe7cf, 3.6);
    const rim = new T.DirectionalLight(0xffc398, 6.4);
    key.position.set(-3, 6, 3);
    rim.position.set(5, 2, -3);
    scene.add(key, rim);
    const loader = new T.TextureLoader().setPath('/images/hero/');
    const map = loader.load('roast.webp', onLoad);
    map.colorSpace = T.SRGBColorSpace;
    const normalMap = loader.load('roast-normal.webp', onLoad);
    const roughnessMap = loader.load('roast-roughness.webp', onLoad);
    for (const texture of [map, normalMap, roughnessMap]) {
        texture.wrapS = texture.wrapT = T.RepeatWrapping;
        texture.flipY = false;
        texture.anisotropy = 4;
    }
    const material = new T.MeshPhysicalMaterial({
        map,
        normalMap,
        roughnessMap,
        normalScale: new T.Vector2(0.38, 0.38),
        roughness: 0.62,
        metalness: 0.2,
        clearcoat: 0.1,
        clearcoatRoughness: 0.33,
    });
    function size(width: number, height: number) {
        renderer.setPixelRatio(Math.min(2, devicePixelRatio, 2400 / Math.max(width, height)));
        renderer.setSize(width, height, false);
        camera.top = height;
        camera.right = width;
        camera.updateProjectionMatrix();
    }
    signal.addEventListener(
        'abort',
        () => {
            scene.traverse((obj) => {
                if (obj instanceof T.InstancedMesh) obj.dispose();
                if (obj instanceof T.Mesh) obj.geometry.dispose();
            });
            material.dispose();
            for (const texture of [map, normalMap, roughnessMap, env]) texture.dispose();
            renderer.dispose();
            gl.clear(gl.COLOR_BUFFER_BIT);
        },
        { once: true },
    );
    return {
        scene,
        material,
        rim,
        size,
        draw: () => renderer.render(scene, camera),
        ready: () => !gl.isContextLost() && !!map.image,
    };
}

const palettes = [
    {
        glow: new T.Color(0xd5723f),
        edge: new T.Color(0x752602),
        bean: new T.Color(3.9, 2.65, 1.55),
        rim: new T.Color(0xff9744),
    },
    {
        glow: new T.Color(0x853237),
        edge: new T.Color(0x2a0a10),
        bean: new T.Color(1.45, 0.57, 0.27),
        rim: new T.Color(0xff6026),
    },
    {
        glow: new T.Color(0x122246),
        edge: new T.Color(0x020515),
        bean: new T.Color(0.19, 0.125, 0.11),
        rim: new T.Color(0x889dff),
    },
];

function roastModels(view: NonNullable<ReturnType<typeof setup>>, signal: AbortSignal) {
    const { scene, material } = view;
    const geometry = arabica(112, 172);
    const small = arabica(19, 32);
    const roasts = palettes.map((look, i) => {
        const finish = material.clone();
        finish.color.copy(look.bean);
        finish.roughness = 0.63 - i * 0.094;
        finish.metalness = 0.21 + i * 0.175;
        finish.clearcoat = 0.25;
        finish.clearcoatRoughness = 0.22;
        const bean = new T.Mesh(geometry, finish);
        const satellites = new T.InstancedMesh(small, finish, 6);
        satellites.frustumCulled = false;
        scene.add(bean, satellites);
        signal.addEventListener('abort', () => finish.dispose(), { once: true });
        return { bean, satellites };
    });
    const flecks = new T.MeshStandardMaterial({ roughness: 0.67, metalness: 0.18 });
    const dust = new T.InstancedMesh(new T.IcosahedronGeometry(1), flecks, 370);
    const obj = new T.Object3D();
    dust.frustumCulled = false;
    const chips = Array.from({ length: dust.count }, (_, i) => {
        dust.setColorAt(i, new T.Color([0x3a1308, 0xd3904b, 0x240e09, 0xf9c58c, 0x441a12][i % 5]));
        return { x: Math.random(), y: Math.random(), depth: Math.random(), size: 0.4 + Math.random() ** 5 * 3.4 };
    });
    scene.add(dust);
    signal.addEventListener('abort', () => flecks.dispose(), { once: true });
    return { roasts, dust, obj, chips };
}

export function roasts(root: HTMLElement, signal: AbortSignal) {
    const canvas = root.querySelector('canvas')!;
    const stage = canvas.parentElement!;
    const cards = Array.from(root.querySelectorAll('article'));
    const title = root.querySelector('h2')!;
    const view = setup(canvas, signal);
    const models = view && roastModels(view, signal);
    const pointer = new T.Vector2(),
        orbit = new T.Vector2(),
        color = new T.Color();
    root.addEventListener(
        'pointermove',
        (e) => {
            if (e.pointerType === 'mouse')
                pointer.set(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5);
        },
        { signal },
    );
    root.addEventListener('pointerleave', () => pointer.set(0, 0), { signal });
    canvas.addEventListener('webglcontextlost', () => stage.classList.remove('ready'), { signal });
    let width = 0,
        height = 0,
        elapsed = 0;
    observe(canvas, signal, (dt) => {
        if (canvas.clientWidth !== width || canvas.clientHeight !== height) {
            width = canvas.clientWidth;
            height = canvas.clientHeight;
            view?.size(width, height);
        }
        const bounds = root.getBoundingClientRect();
        const progress = clamp(-bounds.top / Math.max(1, bounds.height - height), 0, 1) * 2.7;
        const shift = smoothstep(progress, 0.62, 1.07) + smoothstep(progress, 1.62, 2.07);
        const mobile = width <= height;
        const spacing = mobile ? 1 : 0.88;
        const a = palettes[Math.floor(shift)],
            b = palettes[Math.ceil(shift)];
        const mix = shift % 1;
        stage.style.setProperty('--glow', '#' + color.lerpColors(a.glow, b.glow, mix).getHexString());
        stage.style.setProperty('--edge', '#' + color.lerpColors(a.edge, b.edge, mix).getHexString());
        title.style.transform = 'translateY(' + -65 * shift + 'svh)';
        cards.forEach((card, i) => {
            card.style.transform = 'translateY(' + (i - shift) * spacing * 100 + '%)';
        });
        if (!view || !models) return true;
        elapsed += dt;
        orbit.lerp(pointer, 1 - Math.exp(-5 * dt));
        const { roasts, dust, obj, chips } = models;
        view.rim.color.lerpColors(a.rim, b.rim, mix);
        const radius = mobile ? Math.min(width * 0.294, height * 0.157) : Math.min(width * 0.137, height * 0.249);
        for (const [index, { bean, satellites }] of roasts.entries()) {
            satellites.visible = bean.visible = Math.abs(shift - index) < 1;
            if (!bean.visible) continue;
            const px = width * (mobile ? 0.5 : index === 1 ? 0.705 : 0.286);
            const py = height * ((mobile ? 0.61 : 0.452) + (shift - index) * spacing);
            const spin = progress - index;
            const turn = Math.sin(elapsed * 0.75) * 0.17 + spin * 5;
            bean.position.set(px, py + radius * 0.045 * Math.sin(elapsed * 1.16), 0);
            bean.rotation.set(
                1.24 + turn + orbit.y * 0.66,
                orbit.x * 0.64 + 0.11 * Math.sin(elapsed),
                0.55 + Math.sin(turn * 0.7) * 0.18,
                'ZYX',
            );
            bean.scale.set(radius, radius, radius * 1.09);
            for (let i = 0; i < satellites.count; i++) {
                const angle = i * 1.047 + elapsed * 0.085 + spin * 0.64;
                const distance = radius * (1.32 + 0.17 * Math.sin(i * 5));
                obj.position.set(
                    px + Math.cos(angle) * distance + orbit.x * radius * 0.22,
                    py + Math.sin(angle) * distance * 0.9 - orbit.y * radius * 0.2,
                    0,
                );
                obj.rotation.set(i * 3.14 + elapsed * 0.43 + spin * 4, Math.sin(i * 3.65 + turn), angle);
                obj.scale.setScalar(radius * (0.07 + 0.017 * (i % 5)));
                obj.updateMatrix();
                satellites.setMatrixAt(i, obj.matrix);
            }
            satellites.instanceMatrix.needsUpdate = true;
        }
        const turn = elapsed * 0.23 + progress * 2;
        for (const [i, chip] of chips.entries()) {
            const depth = chip.depth;
            const x = (chip.x + 0.03 * Math.cos(turn + i) + orbit.x * 0.084 * depth + 1) % 1;
            const y = (chip.y + progress * depth * 0.59 + elapsed * 0.012 * depth - orbit.y * 0.07 * depth + 1) % 1;
            const size = chip.size * Math.max(1, width / 1380);
            obj.position.set(x * width, y * height, -radius * 2);
            obj.rotation.set(turn + i, i * 0.34 + turn, i);
            obj.scale.set(size * 0.56, size * 1.33, size * 0.37);
            obj.updateMatrix();
            dust.setMatrixAt(i, obj.matrix);
        }
        dust.instanceMatrix.needsUpdate = true;
        view.draw();
        stage.classList.toggle('ready', view.ready());
        return true;
    });
    signal.addEventListener(
        'abort',
        () => {
            stage.classList.remove('ready');
            for (const el of [stage, title, ...cards]) el.removeAttribute('style');
        },
        { once: true },
    );
}

export function tray(root: HTMLElement, signal: AbortSignal) {
    const canvas = root.querySelector('canvas')!;
    const button = root.querySelector('button')!;
    const copy = root.querySelector('.tray-copy')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const engine = new Tray();
    const view = setup(canvas, signal, () => wake());
    const obj = new T.Object3D();
    const beans = view && new T.InstancedMesh(arabica(14, 24), view.material, 285);
    const fallback = !view && canvas.getContext('2d');
    const sprites =
        fallback &&
        Array.from({ length: 4 }, (_, i) => {
            const img = new Image();
            img.onload = () => wake();
            img.src = '/images/hero/bean-' + i + '.webp';
            return img;
        });
    if (view && beans) {
        view.material.color.setRGB(0.44, 0.23, 0.16);
        view.material.metalness = 0.36;
        view.material.roughness = 0.58;
        beans.frustumCulled = false;
        for (let i = 0; i < beans.count; i++) beans.setColorAt(i, new T.Color().setScalar(0.5 + Math.random() * 0.96));
        view.scene.add(beans);
    }
    function draw(dt: number) {
        const steps = Math.ceil(dt * 120);
        let moving = false;
        for (let i = 0; i < steps; i++) moving = engine.advance(dt / steps);
        if (beans) beans.count = engine.beans.length;
        if (fallback) fallback.clearRect(0, 0, canvas.width, canvas.height);
        for (const [i, b] of engine.beans.entries()) {
            const lifted = b === engine.held;
            const r = b.radius * (lifted ? 1.28 : 1);
            if (beans) {
                obj.position.set(b.x, engine.height - b.y, lifted ? 140 : 0);
                obj.rotation.set(b.roll, 0.18 * Math.sin(i), b.angle, 'ZYX');
                obj.scale.setScalar(r);
                obj.updateMatrix();
                beans.setMatrixAt(i, obj.matrix);
            } else if (fallback && sprites) {
                fallback.save();
                fallback.translate(b.x, b.y);
                fallback.rotate(-b.angle);
                fallback.drawImage(sprites[i % 4], -r, -r, 2 * r, 2 * r);
                fallback.restore();
            }
        }
        if (beans) beans.instanceMatrix.needsUpdate = true;
        view?.draw();
        return moving;
    }
    const wake = observe(canvas, signal, draw);
    function resize() {
        const rect = canvas.getBoundingClientRect();
        const width = canvas.clientWidth,
            height = canvas.clientHeight;
        if (width === engine.width && height === engine.height) return;
        const obstacles = [button, copy].map((el) => {
            const bounds = el.getBoundingClientRect();
            return {
                left: bounds.left - rect.left - 6,
                right: bounds.right - rect.left + 6,
                top: bounds.top - rect.top - 6,
                bottom: bounds.bottom - rect.top + 6,
            };
        });
        engine.resize(width, height, obstacles);
        if (view) view.size(width, height);
        else {
            canvas.width = width;
            canvas.height = height;
        }
        wake();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    resize();
    button.addEventListener(
        'click',
        () => {
            if (reduced) {
                engine.resize(engine.width, engine.height, engine.obstacles);
            } else engine.shake();
            wake();
        },
        { signal },
    );
    let x = 0,
        y = 0,
        last = 0;
    canvas.addEventListener(
        'pointerdown',
        (e) => {
            if (!e.isPrimary || e.button !== 0) return;
            x = e.offsetX;
            y = e.offsetY;
            last = e.timeStamp;
            engine.grab(x, y);
            canvas.setPointerCapture(e.pointerId);
            wake();
        },
        { signal },
    );
    canvas.addEventListener(
        'pointermove',
        (e) => {
            if (!e.isPrimary) return;
            if (last && (!reduced || engine.held) && (engine.held || e.timeStamp - last < 150)) {
                engine.move(e.offsetX, e.offsetY, e.offsetX - x, e.offsetY - y, (e.timeStamp - last) * 0.001);
                wake();
            }
            x = e.offsetX;
            y = e.offsetY;
            last = e.timeStamp;
        },
        { signal },
    );
    canvas.addEventListener(
        'pointerleave',
        () => {
            last = 0;
        },
        { signal },
    );
    canvas.addEventListener(
        'lostpointercapture',
        (e) => {
            engine.release(reduced || e.timeStamp - last > 85);
            last = 0;
            wake();
        },
        { signal },
    );
}
