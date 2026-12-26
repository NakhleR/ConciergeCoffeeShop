import assert from 'node:assert/strict';
import test from 'node:test';
import { Cloth, around, lip, step } from '../resources/js/coffee/cloth.ts';

function ring(points, row, axis) {
    return Array.from({ length: around }, (_, i) => points[3 * (row * around + i) + axis]);
}

test('the sack stands, folds under impact, and comes to rest on the counter', () => {
    const sack = new Cloth();
    let contact = false;
    let compressed = false;
    for (let tick = 1; tick <= 236; tick++) {
        const time = tick * step;
        const points = sack.advance(time);
        const rim = ring(points, lip, 1);
        assert.ok(points.every((v, i) => Number.isFinite(v) && (i % 3 !== 1 || v >= 0.0139)));
        if (time < 0.75) {
            assert.ok(Math.min(...rim) > 1.55);
            assert.ok(Math.max(...ring(points, 0, 1)) < 0.03);
        }
        if (Math.min(...rim) < 0.02) contact = true;
        if (contact && Math.max(...rim) < 0.56) compressed = true;
    }
    assert.ok(contact && compressed);
    const end = sack.points.slice();
    assert.ok(Math.min(...ring(end, lip, 2)) > 1.9);
    assert.ok(Math.max(...ring(end, lip, 1)) > 0.58);
    const later = sack.advance(2.7);
    assert.ok(later.every((v, i) => Math.abs(v - end[i]) < 0.02));
});

test('replay and irregular animation frames reach the same pose', () => {
    const sack = new Cloth();
    const first = sack.advance(1.39).slice();
    sack.advance(2.65);
    sack.advance(0);
    for (const time of [0.11, 0.32, 0.7, 1, 1.27]) sack.advance(time);
    assert.deepEqual(sack.advance(1.39), first);
});

test('the same grains travel from the interior, load the fabric and roll beyond the lip', () => {
    const full = new Cloth(),
        empty = new Cloth(0);
    const count = full.grains.length;
    const height = (points) => ring(points, lip, 1).reduce((a, b) => a + b, 0) / around;
    assert.ok(count > 0);
    for (let i = 0; i < count; i += 3) {
        const [x, y, z] = full.grains.subarray(i, i + 3);
        assert.ok(y > 0 && y < 1.64);
        assert.ok((x / 0.55) ** 2 + (z / 0.4) ** 2 < 1);
    }
    assert.ok(height(full.advance(1.05)) > height(empty.advance(1.05)) + 0.15);
    const tracked = full.grains;
    const before = tracked.slice();
    full.advance(1.64);
    const falling = tracked.slice();
    full.advance(3.12);
    assert.equal(tracked, full.grains);
    assert.equal(tracked.length, count);
    let escaped = 0,
        rolling = 0;
    for (let i = 0; i < count; i += 3) {
        assert.ok(tracked[i + 1] >= 0.0509);
        if (tracked[i + 2] > 2.3) {
            escaped++;
            assert.ok(before[i + 2] < 1.65);
            if (falling[i + 2] > 2.3 && tracked[i + 2] - falling[i + 2] > 0.04) rolling++;
        }
    }
    assert.ok(escaped > 100 && escaped < count / 3);
    assert.ok(rolling > 10);
    const resting = tracked.slice();
    full.advance(3.3);
    for (let i = 0; i < count; i += 3)
        if (resting[i + 2] > 2.5) assert.ok(Math.hypot(tracked[i] - resting[i], tracked[i + 2] - resting[i + 2]) < 0.1);
});
