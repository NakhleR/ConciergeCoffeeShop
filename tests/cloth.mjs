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
