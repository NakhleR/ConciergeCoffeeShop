import assert from 'node:assert/strict';
import test from 'node:test';
import { Tray } from '../resources/js/coffee/tray.ts';

function fixture(...positions) {
    const tray = new Tray();
    tray.width = 800;
    tray.height = 400;
    tray.beans = positions.map(([x, y]) => ({
        x,
        y,
        radius: 12,
        vx: 0,
        vy: 0,
        angle: 0,
        spin: 0,
        roll: Math.PI / 2,
    }));
    return tray;
}

test('a pointer flick transfers momentum between beans and rolls them to a stop', () => {
    const tray = fixture([220, 155], [258, 155], [420, 200]);
    tray.move(232, 155, 58, 0, 1 / 60);
    const [pushed, other, far] = tray.beans;
    assert.ok(pushed.vx > 0);
    assert.equal(other.vx, 0);
    for (let i = 0; i < 42; i++) tray.advance(1 / 120);
    assert.ok(other.x > 258 && other.vx > pushed.vx);
    assert.notEqual(other.roll, Math.PI / 2);
    assert.equal(far.x, 420);
    for (let i = 0; i < 520; i++) tray.advance(1 / 120);
    assert.equal(tray.advance(1 / 120), false);
});

test('dragging holds the closest bean, releasing imparts velocity, and the rim bounces it back', () => {
    const tray = fixture([620, 130], [633, 151]);
    tray.grab(631, 149);
    assert.equal(tray.held, tray.beans[1]);
    tray.move(755, 150, 124, 1, 0.03);
    tray.advance(1 / 120);
    assert.equal(tray.held.x, 755);
    tray.release();
    for (let i = 0; i < 12; i++) tray.advance(1 / 120);
    assert.ok(tray.beans[1].vx < 0 && tray.beans[1].x < 790);
    assert.equal(tray.beans[0].x, 620);
});

test('a stationary release drops without flinging and the controls stay clear', () => {
    const tray = fixture([110, 110]);
    tray.obstacles = [{ left: 200, right: 330, top: 80, bottom: 210 }];
    tray.grab(110, 110);
    tray.move(211, 110, 101, 0, 0.02);
    tray.release(true);
    tray.advance(1 / 120);
    const bean = tray.beans[0];
    assert.equal(Math.abs(bean.vx), 0);
    assert.ok(bean.x < 200);
});

test('a shaken mobile tray keeps the beans on the surface and resizes while held', () => {
    const tray = new Tray();
    tray.resize(390, 844, []);
    tray.shake();
    for (let i = 0; i < 180; i++) {
        tray.advance(1 / 120);
        for (const b of tray.beans) {
            assert.ok(b.x > 0 && b.x < tray.width && b.y > 0 && b.y < tray.height);
        }
    }
    const bean = tray.beans[0];
    tray.grab(bean.x, bean.y);
    tray.resize(844, 390, []);
    assert.equal(tray.held, undefined);
    assert.ok(tray.beans.every((b) => b.y < 390 && b.x < 844));
});
