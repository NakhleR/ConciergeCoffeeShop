import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { airborne, spill } from './beans';
import { createSack } from './sack';
import { finishes, loadSurfaces, studio } from './materials';

const { smoothstep, lerp, clamp } = T.MathUtils;
type Track = { camera: number[][] };
type Motion = { Concierge: Track; Portrait: Track };

function pose(object: T.Object3D, frames: number[][], progress: number) {
    const time = progress * (frames.length - 1);
    const a = frames[Math.floor(time)],
        b = frames[Math.ceil(time)];
    const at = (i: number) => lerp(a[i], b[i], time % 1);
    object.position.set(at(0), at(1), at(2));
    object.quaternion.set(at(4), at(5), at(6), at(3)).normalize();
    return at(7);
}

function lights(scene: T.Scene, portrait: boolean) {
    const sun = new T.DirectionalLight(0xffe3c9, 1.54);
    sun.position.set(-3.6, 5.6, 2.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -4.4, right: 4.4, top: 3.5, bottom: -2.4, near: 1, far: 16 });
    sun.shadow.normalBias = 0.004;
    sun.shadow.bias = -0.00017;
    sun.shadow.radius = 3;
    const point = (color: number, power: number, x: number, y: number, z: number, dist: number) => {
        const lamp = new T.PointLight(color, power, dist);
        lamp.position.set(x, y, z);
        scene.add(lamp);
        return lamp;
    };
    scene.add(sun);
    point(0xffb669, 13, 4.32, 2.69, -0.7, 5);
    point(0xffcb88, 6.8, -3.7, 2.26, -0.7, 4);
    point(0xffe6c7, 0.36, 1.575, 1.28, 0.9, 1.38);
    point(0xffe1be, 3.9, 0.61, 2.96, 1.94, 3.3);
    point(0xffe4ca, 3.2, portrait ? 0.15 : -2.14, 1.34, portrait ? 1.6 : 0.05, 2.3);
    point(0xffe2b6, 1.34, 1.72, 1.52, 0.12, 1.5);
}

function contactShadows(scene: T.Scene, portrait: boolean) {
    const geo = new T.PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    const shadow = (x: number, y: number, z: number, rx: number, rz: number, alpha: number) => {
        const material = new T.ShaderMaterial({
            uniforms: { opacity: { value: alpha } },
            transparent: true,
            depthWrite: false,
            vertexShader: `varying vec2 coord; void main() {
                coord=uv*2.-1.;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
            fragmentShader: `varying vec2 coord; uniform float opacity;
            void main() {gl_FragColor=vec4(.015,.002,0.,opacity*(1.-smoothstep(.1,1.,length(coord))));}`,
        });
        const plane = new T.Mesh(geo, material);
        plane.position.set(x, y, z);
        plane.scale.set(rx, 1, rz);
        scene.add(plane);
        return plane;
    };
    shadow(1.88, 0.001, 0, 2.21, 1.88, 0.95);
    shadow(1.88, 0.002, 0, 1.75, 1.26, 0.96);
    for (const x of [0.97, 2.79]) shadow(x, 0.003, 0.68, 0.31, 0.28, 0.99);
    shadow(1.725, 0.545, 0.485, 0.234, 0.234, 0.87);
    shadow(1.725, 0.5, 0.485, 0.49, 0.49, 0.8);
    const fabric = shadow(0, 0.001, 0, 0.6, 0.6, 0.98);
    const beans = shadow(0, 0.002, 0, 1.69, 1.3, 0.97);
    const k = portrait ? 0.8 : 1;
    const x = portrait ? 2.21 : 0;
    const z = portrait ? 1.41 : 0;
    beans.position.set(x - 2.04 * k, 0.002, z + 0.54 * k);
    const bottom = shadow(0, 0.001, 0, 1.08 * k, 0.89 * k, 0.995);
    return (seconds: number, mouth: T.Vector3, base: T.Vector3) => {
        bottom.position.set(x + base.x * k, 0.001, z + base.z * k);
        fabric.position.set(x + (base.x + mouth.x) * k * 0.5, 0.001, z + (base.z + mouth.z) * k * 0.5);
        const fall = 1 - smoothstep(mouth.y, 0.19, 1.54);
        fabric.scale.set((0.89 + 0.26 * fall) * k, 1, (0.69 + 0.75 * fall) * k);
        beans.material.uniforms.opacity.value = 0.96 * smoothstep(seconds, 1.32, 2.04);
    };
}

function extraction(find: (name: string) => T.Mesh) {
    const crema = find('Rising_crema');
    const nozzles = ['', '_001'].map((suffix) => {
        const stream = find('Ristretto' + suffix);
        // Longitudinal subdivisions let the jet narrow and ripple as it accelerates.
        stream.geometry.dispose();
        stream.geometry = new T.CylinderGeometry(0.025, 0.025, 0.698, 28, 48).translate(0, -0.349, 0);
        return { stream, drop: find('Last_drop' + suffix) };
    });
    return (progress: number, seconds: number) => {
        const fill = smoothstep(progress, 0.41, 0.875);
        const level = lerp(0.613, 0.881, fill);
        crema.position.y = level;
        crema.scale.x = crema.scale.z = Math.sqrt(lerp(0.3, 1, fill));
        crema.rotation.y = fill * 1.9;
        nozzles.forEach(({ stream, drop }, i) => {
            const t = progress - i * 0.012;
            const start = smoothstep(t, 0.34, 0.39);
            const stop = smoothstep(t, 0.827, 0.89);
            stream.visible = start > 0 && stop < 1;
            const width = (0.78 + 0.032 * Math.sin(seconds * 13 + i)) * (1 - stop);
            stream.scale.set(width, ((0.03 + 1.236 - level) / 0.698) * start, width);
            const fall = clamp((t - 0.882) / 0.075, 0, 1);
            drop.visible = fall > 0 && fall < 1;
            drop.position.y = 1.23 - 0.4 * fall * fall;
            drop.scale.setScalar(smoothstep(fall, 0, 0.29) * (1 - smoothstep(fall, 0.86, 1)));
        });
    };
}

function disposeScene(scene: T.Scene) {
    const materials = new Set<T.Material>();
    scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
            obj.geometry.dispose();
            if (obj instanceof T.InstancedMesh) obj.dispose();
            materials.add(obj.material);
        }
        if (obj instanceof T.DirectionalLight) obj.shadow.dispose();
    });
    materials.forEach((mat) => mat.dispose());
}

const base = '/images/hero/';
export async function mountBar(
    canvas: HTMLCanvasElement,
    bar: HTMLElement,
    portrait: boolean,
    signal: AbortSignal,
    read: () => number,
) {
    const [model, t, motion] = await Promise.all([
        new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + 'concierge.glb'),
        loadSurfaces(),
        fetch(base + 'motion.json', { signal }).then((response) => response.json() as Promise<Motion>),
    ]);
    if (signal.aborted) return;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.autoClear = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const track = portrait ? motion.Portrait : motion.Concierge;
    const camera = new T.PerspectiveCamera(30, 1, 0.025, 58);
    const scene = new T.Scene();
    const env = studio();
    scene.environment = env;
    scene.environmentIntensity = 0.39;
    scene.background = new T.Color(0x0c0708);
    const flow = new T.Uniform(0),
        pressure = new T.Uniform(0);
    const surfaces = finishes(t, flow, pressure);
    const find = (name: string) => model.scene.getObjectByName('bar_' + name) as T.Mesh;
    for (const obj of model.scene.children) {
        if (!(obj instanceof T.Mesh)) continue;
        const name = obj.name.slice(4) as keyof typeof surfaces;
        obj.material.dispose();
        obj.material = surfaces[name];
        obj.receiveShadow = true;
        obj.castShadow = !['Polished_walnut', 'Wordmark', 'Porcelain_stamp', 'Letterpress'].includes(name);
    }
    const cupMark = find('Porcelain_stamp');
    cupMark.position.z += 0.001;
    const surface = find('Rising_crema').geometry;
    const vertices = surface.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
        surface.attributes.uv.setXY(i, 0.5 + vertices.getX(i) * 2, 0.5 + vertices.getZ(i) * 2);
    }
    const pour = extraction(find);
    const sack = createSack(surfaces.Hessian);
    const pile = spill(sack.grains, surfaces.roast);
    pile.mesh.position.copy(sack.mesh.position);
    pile.mesh.rotation.copy(sack.mesh.rotation);
    const bags = new T.Group();
    bags.add(sack.mesh, pile.mesh);
    if (!portrait) {
        bags.scale.set(1.06, 1, 1);
        bags.position.x = 0.15;
    }
    const flying = airborne(surfaces.roast, portrait);
    flying.scene.environment = env;
    flying.scene.environmentIntensity = 0.43;
    if (portrait) {
        bags.position.set(2.21, 0, 1.41);
        bags.scale.setScalar(0.8);
    }
    const counter = find('Polished_walnut').clone();
    counter.position.z = 5.9;
    const wall = new T.Mesh(
        new T.PlaneGeometry(19.7, 9.85),
        new T.MeshBasicMaterial({ map: t.cellar, color: 0xac9198, toneMapped: false }),
    );
    wall.position.set(0, 2.19, -4);
    wall.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
            outgoingLight+=vec3(.83,.64,.51)*smoothstep(.17,.37,outgoingLight.g);
            #include <opaque_fragment>
        `,
        );
    };
    scene.add(wall, model.scene, bags, counter);
    lights(scene, portrait);
    const contacts = contactShadows(scene, portrait);

    let raf = 0,
        previous = 0,
        elapsed = 0,
        settled = false,
        last = -1;
    let width = 0,
        height = 0;
    const resize = new ResizeObserver(() => {
        last = -1;
    });
    resize.observe(canvas);
    const replay = bar.querySelector('button')!;
    replay.hidden = false;
    replay.addEventListener(
        'click',
        () => {
            elapsed = 0;
            settled = false;
        },
        { signal },
    );
    const orbit = new T.Vector2();
    const mouthCenter = new T.Vector3(),
        projected = new T.Vector3();
    let visible = true;
    const visibility = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) last = -1;
    });
    visibility.observe(canvas);
    const pivot = new T.Vector3(),
        rotation = new T.Quaternion(),
        angles = new T.Euler();
    function render(now: number) {
        raf = requestAnimationFrame(render);
        if (!visible) return;
        if (previous && now - previous < 1000 / 75 && last === read()) return;
        const dt = previous ? clamp((now - previous) * 0.001, 0, 0.15) : 0;
        previous = now;
        if (!document.hidden) elapsed += dt;
        const progress = read();
        const intro = clamp(elapsed - 0.26, 0, 3.12);
        const travel = clamp((progress - 0.15) / 0.81, 0, 1);
        const cursor = flying.pointer;
        const dx = cursor.x >= 0 ? clamp((2 * cursor.x) / canvas.clientWidth - 1, -1, 1) : 0;
        const dy = cursor.y >= 0 ? clamp((2 * cursor.y) / canvas.clientHeight - 1, -1, 1) : 0;
        const moving = Math.abs(dx - orbit.x) + Math.abs(dy - orbit.y) > 0.0001;
        if (settled && !moving && last === progress && progress >= 0.29 && (travel <= 0.34 || travel >= 0.91)) return;
        const lag = 1 - Math.exp(-dt * 5);
        orbit.x = lerp(orbit.x, dx, lag);
        orbit.y = lerp(orbit.y, dy, lag);
        last = progress;
        replay.hidden = progress > 0.01;
        if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
            width = canvas.clientWidth;
            height = canvas.clientHeight;
            if (!(width && height)) return;
            renderer.setPixelRatio(Math.min(Math.max(1.25, devicePixelRatio), 2, 2400 / Math.max(width, height)));
            renderer.setSize(width, height, false);
        }
        if (!settled) {
            const { mouth, base } = sack.update(intro);
            mouthCenter.copy(mouth);
            contacts(intro, mouth, base);
            pile.update(intro);
            renderer.shadowMap.needsUpdate = true;
            settled = intro >= 3.12;
        }
        const view = bar.clientHeight;
        const lens = pose(camera, track.camera, travel);
        if (!portrait) {
            const wide = 1 - smoothstep(travel, 0, 0.21);
            camera.position.x -= wide * 0.46;
            camera.position.z += wide * 0.87;
            camera.position.y += wide * 0.15;
            camera.rotateX(wide * 0.017);
        }
        // Orbit the point in focus without accumulating offsets on the authored camera path.
        const close = smoothstep(travel, 0, 0.32);
        renderer.toneMappingExposure = lerp(1.05, 1.47, close);
        const distance = lerp(camera.position.z, camera.position.distanceTo(pivot.set(1.725, 0.98, 0.485)), close);
        camera.getWorldDirection(pivot).multiplyScalar(distance).add(camera.position);
        angles.set(orbit.y * lerp(0.011, 0.039, close), orbit.x * lerp(0.024, 0.061, close), 0, 'YXZ');
        rotation.setFromEuler(angles);
        camera.position.sub(pivot).applyQuaternion(rotation).add(pivot);
        camera.quaternion.premultiply(rotation);
        camera.aspect = width / view;
        const sensor = portrait ? Math.max(1, 0.535 / camera.aspect) : Math.max(1 / camera.aspect, 0.395);
        camera.fov = T.MathUtils.radToDeg(2 * Math.atan((18 * sensor) / lens));
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        if (settled && progress < 0.3 && pile.nudge(flying.pointer, camera, width, view, height, dt)) {
            renderer.shadowMap.needsUpdate = true;
        }
        flow.value = elapsed;
        pressure.value = smoothstep(travel, 0.4, 0.51) * (1 - smoothstep(travel, 0.83, 0.91));
        pour(travel, elapsed);
        renderer.setClearColor(0, 0);
        renderer.clear();
        renderer.setViewport(0, 0, width, view);
        renderer.setScissor(0, 0, width, view);
        renderer.setScissorTest(true);
        renderer.render(scene, camera);
        renderer.setScissorTest(false);
        if (progress < 0.29) {
            renderer.clearDepth();
            renderer.setViewport(0, 0, width, height);
            projected.copy(mouthCenter).applyMatrix4(bags.matrixWorld).project(camera);
            flying.origin.set((projected.x + 1) * 0.5, 1 - ((projected.y + 1) * 0.5 * view) / height);
            flying.move(width, height, elapsed - 0.56, progress, Math.min(dt, 0.048));
            renderer.render(flying.scene, flying.camera);
        }
        canvas.style.opacity = '1';
    }
    const lost = (event: Event) => {
        event.preventDefault();
        cancelAnimationFrame(raf);
        canvas.style.opacity = '0';
        replay.hidden = true;
    };
    const restored = () => {
        last = -1;
        renderer.shadowMap.needsUpdate = true;
        raf = requestAnimationFrame(render);
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    signal.addEventListener(
        'abort',
        () => {
            cancelAnimationFrame(raf);
            resize.disconnect();
            visibility.disconnect();
            canvas.removeEventListener('webglcontextlost', lost);
            canvas.removeEventListener('webglcontextrestored', restored);
            flying.dispose();
            disposeScene(flying.scene);
            disposeScene(scene);
            Object.values(t).forEach((tex) => tex.dispose());
            env.dispose();
            const gl = renderer.getContext();
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            renderer.dispose();
            canvas.style.opacity = '0';
            replay.hidden = true;
        },
        { once: true },
    );
    render(performance.now());
}
