import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Mesh, Texture } from 'three';
import { extraction, shotAt } from '../resources/js/coffee/espresso.ts';

function scene() {
    // Use the actual Blender anchors without decoding the compressed triangle data.
    const file = readFileSync(new URL('../public/images/hero/concierge.glb', import.meta.url));
    const { nodes } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    const meshes = new Map(
        nodes.map((node) => {
            const mesh = new Mesh();
            if (node.translation) mesh.position.fromArray(node.translation);
            return [node.name, mesh];
        }),
    );
    const find = (name) => meshes.get('bar_' + name);
    const { pour, liquids } = extraction(find, new Texture(), new Texture());
    return { pour, liquids, find };
}

test('the two outlets start separately and strike the crema directly underneath their bores', () => {
    const { find, pour, liquids } = scene();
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

test('reversing scroll restores fill height and clears both drops and ripples', () => {
    const { find, pour, liquids } = scene();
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
