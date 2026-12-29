import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Raycaster, Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { extraction, shotAt } from '../resources/js/coffee/espresso.ts';

async function scene() {
    const file = readFileSync(new URL('../public/images/hero/concierge.glb', import.meta.url));
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene: model } = await loader.parseAsync(Uint8Array.from(file).buffer, '');
    model.updateMatrixWorld(true);
    const find = (name) => model.getObjectByName('bar_' + name);
    const { pour, liquids } = extraction(find, new Texture(), new Texture());
    return { pour, liquids, find };
}

test('the exported spout supports the espresso along both curves from the splitter to the lips', async () => {
    const { find, liquids } = await scene();
    const steel = find('Outlet_steel');
    const center = find('Last_drop').position.clone().lerp(find('Last_drop_001').position, 0.5);
    for (const suffix of ['', '_001']) {
        const stream = find('Ristretto' + suffix).position;
        const drop = find('Last_drop' + suffix).position;
        const { arm, lip } = liquids['Ristretto' + suffix].uniforms;
        const reach = arm.value.length();
        assert.ok(Math.abs(stream.y - lip.value - drop.y) < 1e-6);
        const direction = new Vector3(arm.value.x, 0, arm.value.y);
        assert.ok(center.clone().add(direction).distanceTo(drop) < 1e-6);

        // Cast from below the arch. The metal must stay just inside the path of the coffee.
        for (let degrees = 0; degrees <= 80; degrees += 10) {
            const angle = (degrees * Math.PI) / 180;
            const ray = direction.clone().multiplyScalar(Math.sin(angle) / reach);
            ray.y = Math.cos(angle);
            const [hit] = new Raycaster(center, ray).intersectObject(steel);
            assert.ok(hit && hit.distance > reach * 0.7 && hit.distance < reach);
        }
    }
});

test('the two streams start separately and strike the crema directly underneath the lips', async () => {
    const { find, pour, liquids } = await scene();
    assert.ok(find('Outlet_steel') && find('Inner_wall'));
    pour(0.344, 0);
    assert.equal(find('Ristretto').visible, true);
    assert.equal(find('Ristretto_001').visible, false);
    const pool = find('Rising_crema');
    const { points, strength } = liquids.Rising_crema.uniforms;
    assert.deepEqual(strength.value.toArray(), [0, 0]);
    pour(0.405, 1);
    assert.deepEqual(strength.value.toArray(), [1, 0]);
    pour(0.72, 2);
    for (const [i, suffix] of ['', '_001'].entries()) {
        const stream = find('Ristretto' + suffix);
        const drop = find('Last_drop' + suffix);
        assert.equal(stream.position.x, drop.position.x);
        assert.equal(stream.position.z, drop.position.z);
        const x = points.value.getComponent(2 * i);
        const z = points.value.getComponent(2 * i + 1);
        assert.equal(pool.position.x + x, stream.position.x);
        assert.equal(pool.position.z + z, stream.position.z);
        assert.ok(Math.hypot(x, z) < pool.scale.x);
        assert.ok(stream.position.y - liquids['Ristretto' + suffix].uniforms.span.value.y < pool.position.y);
    }
});

test('the stream pinches off, the last drop accelerates and its impact dissipates', () => {
    const sample = (t) => shotAt(t, 0.348, 0.03);
    assert.ok(sample(0.897).head > sample(0.887).head);
    assert.equal(sample(0.92).attached, false);
    assert.equal(sample(0.92).dropSize, 1);
    const depth = [0.91, 0.93, 0.95].map((t) => sample(t).dropDistance);
    assert.ok(depth[2] - depth[1] > depth[1] - depth[0]);
    assert.equal(sample(0.93).landing, 0);
    assert.ok(sample(0.954).landing > 0.99);
    assert.equal(sample(1).landing, 0);
    assert.equal(sample(1).dropSize, 0);
});

test('reversing scroll restores fill height and clears both drops and ripples', async () => {
    const { find, pour, liquids } = await scene();
    const pool = find('Rising_crema');
    pour(0, 0);
    const initial = pool.position.y;
    let level = initial;
    for (let i = 1; i <= 200; i++) {
        pour(i / 200, i * 0.016);
        assert.ok(pool.position.y >= level);
        level = pool.position.y;
    }
    assert.ok(level > initial + 0.25);
    pour(0.945, 4);
    assert.equal(find('Last_drop').visible, true);
    pour(0, 5);
    assert.equal(pool.position.y, initial);
    for (const name of ['Ristretto', 'Ristretto_001', 'Last_drop', 'Last_drop_001'])
        assert.equal(find(name).visible, false);
    assert.deepEqual(liquids.Rising_crema.uniforms.strength.value.toArray(), [0, 0]);
    assert.deepEqual(liquids.Rising_crema.uniforms.drops.value.toArray(), [0, 0]);
});
