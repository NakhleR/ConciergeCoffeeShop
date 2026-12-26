import * as T from 'three';

const { clamp, smoothstep, lerp } = T.MathUtils;
const tau = 2 * Math.PI;

function arabica(rows: number, sides: number) {
    const vertices: number[] = [],
        uvs: number[] = [],
        indices: number[] = [];
    for (let i = 0; i <= rows; i++) {
        const angle = (Math.PI * i) / rows;
        const x = -Math.cos(angle),
            section = Math.sin(angle);
        for (let j = 0; j <= sides; j++) {
            const a = (tau * j) / sides;
            const z = section * Math.cos(a);
            const y = section * Math.sin(a);
            const groove = Math.abs(z + 0.085 * Math.sin(x * 4.45) - 0.045);
            const top =
                y > 0
                    ? Math.pow(y, 0.67) * (1 - 0.46 * Math.exp(-groove * 25) - 0.14 * Math.exp(-groove * 5))
                    : 1.12 * y;
            vertices.push(x, 0.51 * top, -0.68 * z - 0.04 * x * x);
            uvs.push(i / rows, j / sides);
            const k = i * (sides + 1) + j;
            if (i < rows && j < sides) indices.push(k, k + 1, k + sides + 2, k, k + sides + 2, k + sides + 1);
        }
    }
    const mesh = new T.BufferGeometry();
    mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    mesh.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    mesh.setIndex(indices);
    mesh.computeVertexNormals();
    return mesh;
}

export function spill(poses: number[][], material: T.MeshStandardMaterial) {
    const mesh = new T.InstancedMesh(arabica(9, 12), material, poses.length);
    const obj = new T.Object3D();
    const tint = new T.Color();
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    for (let i = 0; i < poses.length; i++) {
        const shade = 0.38 + 1.19 * ((i * 0.718) % 1);
        mesh.setColorAt(i, tint.setRGB(shade, shade * 0.91, shade * 0.85));
    }
    // A shallow bed of coffee stays inside the sack when its mouth faces the camera.
    const lining = new T.InstancedMesh(mesh.geometry, material, 94);
    for (let i = 0; i < lining.count; i++) {
        const radius = 0.245 * Math.sqrt(i / lining.count);
        const x = radius * Math.cos(i * 2.4),
            y = radius * Math.sin(i * 2.4);
        const depth = 0.04 * Math.sin(i * 17);
        obj.position.set(x, depth, y * 0.87);
        obj.scale.setScalar(0.068);
        obj.rotation.set(i * 3.2, i * 1.7, i * 0.85);
        obj.updateMatrix();
        lining.setMatrixAt(i, obj.matrix);
        lining.setColorAt(i, tint.setScalar(0.47));
    }
    lining.receiveShadow = true;
    const start = new Float32Array(poses.length * 3);
    function update(time: number, mouth: T.Vector3) {
        for (let i = 0; i < poses.length; i++) {
            const [x, y, z, w, qx, qy, qz, sx, sy, sz] = poses[i];
            const seed = (i * 0.61803) % 1;
            const side = ((i * 0.4577) % 1) - 0.5;
            const t = clamp((time - 1.293 - 0.478 * seed - 0.34 * y) / (0.407 + 0.21 * Math.abs(side)), 0, 1);
            if (t === 0 || start[i * 3] === 0) mouth.toArray(start, i * 3);
            const roll = 1 - (1 - t) ** 2;
            const launch = Math.max(y, start[3 * i + 1] - 0.061 + 0.124 * seed);
            const fall = Math.min(1, t / 0.42);
            const bounce = Math.max(0, (t - 0.42) / 0.58);
            const lift =
                lerp(launch, y, fall * fall) +
                Math.abs(Math.sin(bounce * Math.PI * 2)) * (1 - bounce) * (0.05 + 0.084 * seed);
            obj.position.set(
                lerp(start[3 * i] + side * 0.46, x, roll),
                lift,
                lerp(start[3 * i + 2] - side * 0.39, z, roll),
            );
            obj.quaternion.set(qx, qy, qz, w).normalize();
            obj.rotateX((1 - t) * 6);
            obj.rotateY((1 - t) * 4 * seed);
            obj.scale.set(sx, sy, sz).multiplyScalar(smoothstep(t, 0, 0.16));
            obj.updateMatrix();
            mesh.setMatrixAt(i, obj.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
    }
    const loose = poses.flatMap(([x, y, z], i) =>
        y < 0.061 && (x > -0.95 || z > 1.12 || x < -3.05) ? [{ i, dx: 0, dz: 0 }] : [],
    );
    const mouse = new T.Vector3();
    const local = new T.Vector3();
    const inverse = new T.Matrix4();
    function nudge(pointer: T.Vector2, camera: T.Camera, width: number, view: number, bottom: number, dt: number) {
        const enabled = pointer.x >= 0 && pointer.y > bottom - view;
        if (enabled) {
            mouse.set((2 * pointer.x) / width - 1, (2 * (bottom - pointer.y)) / view - 1, 0.5).unproject(camera);
            const dir = mouse.sub(camera.position).normalize();
            local.copy(camera.position).addScaledVector(dir, -camera.position.y / Math.min(-0.001, dir.y));
            local.applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
        }
        let changed = false;
        for (const seed of loose) {
            const [x, y, z, w, qx, qy, qz, sx, sy, sz] = poses[seed.i];
            const dx = x - local.x,
                dz = z - local.z;
            const distance = enabled ? Math.hypot(dx, dz * 0.41) : Infinity;
            if (distance > 0.35 && !seed.dx && !seed.dz) continue;
            const force = (smoothstep(0.35 - distance, 0, 0.35) * 0.24) / Math.max(distance, 0.045);
            const response = 1 - Math.exp(-dt * (force ? 15 : 5));
            seed.dx = lerp(seed.dx, dx * force, response);
            seed.dz = lerp(seed.dz, dz * force * 0.32, response);
            if (Math.abs(seed.dx) + Math.abs(seed.dz) < 0.001) seed.dx = seed.dz = 0;
            obj.position.set(x + seed.dx, y, z + seed.dz);
            obj.quaternion.set(qx, qy, qz, w).normalize();
            obj.rotateY(seed.dx * 6 + seed.dz * 4);
            obj.scale.set(sx, sy, sz);
            obj.updateMatrix();
            mesh.setMatrixAt(seed.i, obj.matrix);
            changed = true;
        }
        if (changed) mesh.instanceMatrix.needsUpdate = true;
        return changed;
    }
    return { mesh, update, lining, nudge };
}

// Positions are fractions of the screen, with a wider orbit for the nearer beans.
const paths = [
    [0.074, 0.76, 0.048, 0.3],
    [0.285, 0.32, 0.042, 0.25],
    [0.38, 0.68, 0.022, 0.28],
    [0.51, 0.36, 0.018, 0.24],
    [0.732, 0.93, 0.055, 0.17],
    [0.914, 0.69, 0.051, 0.32],
    [0.922, 0.37, 0.026, 0.17],
    [0.46, 0.89, 0.025, 0.35],
    [0.153, 0.89, 0.027, 0.26],
];

export function airborne(material: T.MeshStandardMaterial, portrait: boolean) {
    const geometry = arabica(44, 76);
    const beans = paths.map(([x, y, size, amplitude], i) => {
        const bean = new T.Mesh(geometry, material);
        if (portrait) {
            bean.visible = [0, 1, 4, 5, 7].includes(i);
            x = [0.095, 0.68, 0, 0, 0.68, 0.936, 0, 0.38][i] ?? 0;
        }
        return { bean, x, y, size, amplitude, offset: new T.Vector2(), velocity: new T.Vector2(), twist: 0 };
    });
    const pointer = new T.Vector2(-1000, -1000);
    const previous = pointer.clone();
    const movement = new T.Vector2(),
        hit = new T.Vector2();
    const point = (e: PointerEvent) => {
        if (pointer.x === -1000) previous.set(e.clientX, e.clientY);
        pointer.set(e.clientX, e.clientY);
    };
    const leave = () => {
        pointer.set(-1000, -1000);
        previous.copy(pointer);
    };
    const release = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') leave();
    };
    window.addEventListener('pointermove', point);
    window.addEventListener('pointerdown', point);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', leave);
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
    camera.position.z = 1000;
    const front = new T.DirectionalLight(0xffdfb4, 1.06);
    front.position.set(-3, 5, 2);
    const edge = new T.DirectionalLight(0xffeddd, 7.6);
    edge.position.set(3, 4, -2);
    scene.add(front, edge, ...beans.map((b) => b.bean));
    function move(width: number, height: number, seconds: number, progress: number, dt: number) {
        camera.right = width;
        camera.left = camera.top = 0;
        camera.bottom = -height;
        camera.updateProjectionMatrix();
        movement.subVectors(pointer, previous);
        const exit = smoothstep(progress, 0, 0.29);
        for (const [i, body] of beans.entries()) {
            const { bean, offset, velocity, x, y, size, amplitude } = body;
            if (!bean.visible) continue;
            const phase = seconds * (0.78 + (i % 3) * 0.125) + i * 2.4;
            const radius = width * size * (portrait ? 1.85 : 1);
            const open = 1 - (1 - clamp((seconds - 1.44 - 0.068 * i) / 1.54, 0, 1)) ** 3;
            const px =
                lerp(portrait ? 0.18 : 0.292, x + 0.042 * Math.sin(phase * 0.83) + exit * 0.104 * Math.cos(i), open) *
                width;
            const py =
                lerp(0.82, y + amplitude * (0.53 * Math.cos(phase) - 0.32) - exit * (0.65 + 0.09 * (i % 4)), open) *
                height;
            const r = radius + Math.min(48, width * 0.05);
            // Sweep the pointer segment between frames so a fast flick cannot skip a bean.
            hit.set(px + offset.x, py + offset.y).sub(previous);
            const along = clamp(hit.dot(movement) / Math.max(1, movement.lengthSq()), 0, 1);
            hit.addScaledVector(movement, -along);
            const distance = hit.length();
            if (distance < r && open > 0.55) {
                const pressure = 1 - distance / r;
                if (distance < 0.1) hit.set(1, -0.4);
                velocity.addScaledVector(hit.normalize(), pressure * dt * 9500);
                velocity.addScaledVector(movement, pressure * 7.2);
                body.twist += pressure * Math.sign(hit.x || 1) * dt * 9;
            }
            velocity
                .addScaledVector(offset, -26 * dt)
                .multiplyScalar(Math.exp(-4.9 * dt))
                .clampLength(0, 1350);
            offset.addScaledVector(velocity, dt).clampLength(0, r * 2.1);
            body.twist *= Math.exp(-2.3 * dt);
            bean.position.set(px + offset.x, -py - offset.y, radius * 2);
            bean.rotation.set(
                1.19 + Math.sin(phase) * 1.17 + i * 0.66,
                Math.cos(phase * 0.91) * 0.65,
                i * 2.26 + 0.56 * Math.sin(phase) + exit * 3 + (1 - open) * 3 + body.twist + offset.x / r,
            );
            bean.scale.setScalar(radius * open * (1 - smoothstep(progress, 0.19, 0.29)));
        }
        previous.copy(pointer);
    }
    function dispose() {
        window.removeEventListener('pointermove', point);
        window.removeEventListener('pointerdown', point);
        window.removeEventListener('pointerup', release);
        window.removeEventListener('pointercancel', leave);
        document.documentElement.removeEventListener('pointerleave', leave);
        window.removeEventListener('blur', leave);
    }
    return { scene, camera, move, dispose, pointer };
}
