import * as T from 'three';

const { clamp, smoothstep, lerp } = T.MathUtils;
const tau = 2 * Math.PI;

export function arabica(rows: number, sides: number) {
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

export function spill(points: Float32Array, material: T.MeshStandardMaterial) {
    const count = points.length / 3;
    const mesh = new T.InstancedMesh(arabica(9, 14), material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    const obj = new T.Object3D(),
        offset = new T.Vector3(),
        axis = new T.Vector3();
    const turn = new T.Quaternion(),
        flat = new T.Quaternion();
    const last = points.slice();
    const seeds = Array.from({ length: count }, (_, i) => {
        const shade = 0.5 + 1.41 * ((i * 0.718) % 1);
        mesh.setColorAt(i, new T.Color(shade, shade * 0.91, shade * 0.84));
        return { rotation: new T.Quaternion(), yaw: i * 2.39, size: 0.068 + 0.012 * ((i * 0.513) % 1), dx: 0, dz: 0 };
    });
    const mouse = new T.Vector3(),
        local = new T.Vector3(),
        inverse = new T.Matrix4();
    function draw(i: number) {
        const seed = seeds[i];
        const y = points[i * 3 + 1];
        obj.position.set(points[i * 3] + seed.dx, y, points[i * 3 + 2] + seed.dz);
        obj.quaternion.copy(seed.rotation);
        obj.rotateY(seed.dx * 5 + seed.dz * 4);
        obj.scale.setScalar(seed.size);
        if (y < 0.055) obj.position.y = seed.size * 0.54;
        obj.updateMatrix();
        mesh.setMatrixAt(i, obj.matrix);
    }
    function update(time: number) {
        for (let i = 0; i < count; i++) {
            const seed = seeds[i],
                k = i * 3;
            offset.set(points[k] - last[k], points[k + 1] - last[k + 1], points[k + 2] - last[k + 2]);
            const distance = Math.hypot(offset.x, offset.z);
            if (time < 0.03) {
                seed.rotation.setFromEuler(new T.Euler(i * 0.87, seed.yaw, i * 0.313));
                seed.dx = seed.dz = 0;
            } else if (distance > 0.0001) {
                axis.set(offset.z, 0, -offset.x).normalize();
                turn.setFromAxisAngle(axis, distance / 0.054);
                seed.rotation.premultiply(turn);
            }
            if (points[k + 1] < 0.055 && distance < 0.035) {
                flat.setFromEuler(new T.Euler(i % 2 ? Math.PI : 0, seed.yaw, 0));
                seed.rotation.slerp(flat, 0.32 * (1 - distance / 0.035));
            }
            draw(i);
        }
        last.set(points);
        mesh.instanceMatrix.needsUpdate = true;
    }
    function nudge(pointer: T.Vector2, camera: T.Camera, width: number, view: number, bottom: number, dt: number) {
        const enabled = pointer.x >= 0 && pointer.y > bottom - view;
        if (enabled) {
            mouse.set((2 * pointer.x) / width - 1, (2 * (bottom - pointer.y)) / view - 1, 0.5).unproject(camera);
            const dir = mouse.sub(camera.position).normalize();
            local.copy(camera.position).addScaledVector(dir, -camera.position.y / Math.min(-0.001, dir.y));
            local.applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
        }
        let changed = false;
        for (let i = 0; i < count; i++) {
            if (points[i * 3 + 1] > 0.061 || points[i * 3 + 2] < 2.45) continue;
            const seed = seeds[i];
            const dx = points[i * 3] - local.x,
                dz = points[i * 3 + 2] - local.z;
            const distance = enabled ? Math.hypot(dx, dz) : Infinity;
            if (distance > 0.36 && !seed.dx && !seed.dz) continue;
            const force = (smoothstep(0.36 - distance, 0, 0.36) * 0.23) / Math.max(distance, 0.045);
            const response = 1 - Math.exp(-dt * (force ? 15 : 5));
            seed.dx = lerp(seed.dx, dx * force, response);
            seed.dz = lerp(seed.dz, dz * force, response);
            if (Math.abs(seed.dx) + Math.abs(seed.dz) < 0.001) seed.dx = seed.dz = 0;
            draw(i);
            changed = true;
        }
        if (changed) mesh.instanceMatrix.needsUpdate = true;
        return changed;
    }
    return { mesh, update, nudge };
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
    const origin = new T.Vector2();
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
            const px = lerp(origin.x, x + 0.042 * Math.sin(phase * 0.83) + exit * 0.104 * Math.cos(i), open) * width;
            const py =
                lerp(origin.y, y + amplitude * (0.53 * Math.cos(phase) - 0.32) - exit * (0.65 + 0.09 * (i % 4)), open) *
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
    return { scene, camera, move, dispose, pointer, origin };
}
