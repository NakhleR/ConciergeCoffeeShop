// Position-based dynamics for a filled, open sack. Local +Z points down the bar.
export const around = 32;
export const lip = 19;
export const rows = lip + 5;
export const step = 1 / 90;
const { sin, cos, PI, sqrt, max, min } = Math;
const fabric = rows * around;
const floorRings = 5;
const count = fabric + floorRings * around;
export const grainRadius = 0.051;
const clothGap = 0.096;
const cell = 0.16;
const bucket = (x: number, y: number, z: number) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 16383;
const offsets = Array.from({ length: 27 }, (_, i) => [(i % 3) - 1, (Math.floor(i / 3) % 3) - 1, Math.floor(i / 9) - 1]);
function pack() {
    const seeds: number[] = [];
    // Staggered layers leave room for the load to settle before the tip.
    const pitch = 0.103;
    for (let row = 0; row < 18; row++) {
        const h = 0.112 + row * 0.086;
        const width = 0.457 - 0.056 * Math.max(0, h - 0.57);
        const depth = 0.338 - 0.059 * Math.max(0, h - 0.48);
        for (let j = -4; j <= 4; j++)
            for (let i = -5; i <= 5; i++) {
                const x = pitch * (i + ((j + 4) % 2) * 0.5);
                const z = pitch * 0.866 * (j + (row % 2) * 0.333);
                if ((x / width) ** 2 + (z / depth) ** 2 < 1) seeds.push(x, h, z);
            }
    }
    return seeds;
}
const index = (r: number, c: number) => r * around + ((c + around) % around);
export class Cloth {
    points: Float32Array;
    grains: Float32Array;
    private all: Float32Array;
    private prior: Float32Array;
    private initial: Float32Array;
    private constraints: number[] = [];
    private invMass = new Float32Array(count);
    private ticks = 0;
    private heads = new Int32Array(16384);
    private next: Int32Array;
    private pairs: Int32Array;
    private pairCount = 0;
    private grainWeight: number;
    constructor(weight = 1.7) {
        const seeds = weight > 0 ? pack() : [];
        this.grainWeight = weight;
        this.all = new Float32Array(count * 3 + seeds.length);
        this.points = this.all.subarray(0, fabric * 3);
        this.grains = this.all.subarray(count * 3);
        this.grains.set(seeds);
        this.next = new Int32Array(this.all.length / 3);
        this.pairs = new Int32Array(seeds.length * 24);
        for (let r = 0; r < rows; r++) {
            const t = min(1, r / lip);
            const cuff = max(0, r - lip);
            const width = 0.538 + 0.054 * sin(t * PI * 2) + 0.046 * sin(PI * t) - 0.075 * t;
            const depth = 0.423 + 0.038 * sin(PI * t * 2) - 0.056 * t;
            for (let c = 0; c < around; c++) {
                const k = index(r, c),
                    a = (c / around) * PI * 2;
                const wrinkle =
                    0.024 * sin(5 * a + t * 5) +
                    0.016 * cos(7 * a - t * 9) +
                    0.019 * sin(t * 13 + cos(a * 3)) +
                    0.011 * cos(10 * a - t * 18);
                const seam = 0.032 * cos(2 * a) ** 6;
                const rolled = [0, 0.045, 0.058, 0.055, 0.043][cuff];
                const x = cos(a) * (width + seam + wrinkle + rolled);
                const y =
                    0.013 +
                    t * 1.7 +
                    t * 0.039 * sin(3 * a + 0.3) +
                    0.025 * t * cos(2 * a) +
                    [0, 0.006, -0.045, -0.11, -0.178][cuff];
                const z = -sin(a) * (depth + wrinkle + rolled);
                this.points.set([x, y, z], 3 * k);
                this.invMass[k] = r < 8 ? 0.58 : r >= lip ? 0.85 : 1;
            }
        }
        for (let row = 0; row < floorRings; row++)
            for (let j = 0; j < around; j++) {
                const k = fabric + row * around + j;
                const ratio = 1 - (row + 1) / floorRings;
                this.all.set([ratio * this.points[j * 3], 0.014, ratio * this.points[j * 3 + 2]], k * 3);
                this.invMass[k] = 0.95;
            }
        this.prior = this.all.slice();
        this.initial = this.all.slice();
        const link = (a: number, b: number, stiffness: number) => {
            const p = this.all,
                i = a * 3,
                j = b * 3;
            this.constraints.push(i, j, Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]), stiffness);
        };
        for (let r = 0; r < rows; r++)
            for (let c = 0; c < around; c++) {
                const a = index(r, c);
                link(a, index(r, c + 1), 0.98);
                link(a, index(r, c + 2), 0.42);
                if (r > 0) {
                    link(a, index(r - 1, c), 0.95);
                    link(a, index(r - 1, c + 1), 0.64);
                    link(a, index(r - 1, c - 1), 0.64);
                }
                if (r > 1) link(a, index(r - 2, c), 0.61);
                if (r >= lip + 1) link(a, index(lip + 1 - (r - lip), c), 0.66);
                // Retain the cut of the empty bag. All filling pressure comes from contacts.
                if (r <= lip) {
                    const bend = r < 2 ? 0.32316 : r < 6 ? 0.12156 : r < 15 ? 0.09776 : 0.05624;
                    if (c < around / 2) link(a, index(r, c + around / 2), bend);
                    link(a, index(r, c + around / 4), bend);
                    if (r > 2) link(a, index(r - 3, c + around / 2), 0.07672);
                    if (r > 4) link(a, index(r - 5, c), 0.22808);
                }
            }
        for (let j = 0; j < around; j++) {
            for (let r = 0; r < floorRings; r++) {
                const k = fabric + r * around + j;
                const rim = r > 0 ? k - around : j;
                link(k, rim, 0.95);
                link(k, rim - j + ((j + 1) % around), 0.7);
                link(k, index(rows + r, j + 1), 0.75);
                if (r > 0) link(k, j, 0.88);
                if (r === floorRings - 1) link(k, (j + around / 2) % around, 0.8);
            }
        }
    }
    advance(time: number) {
        if (time + step < this.ticks * step) {
            this.ticks = 0;
            this.all.set(this.initial);
            this.prior.set(this.initial);
        }
        while (this.ticks * step < time) this.solve();
        return this.points;
    }
    // Build each contact pair once per physics step, then relax all constraints together.
    private neighbors() {
        const p = this.all,
            heads = this.heads,
            next = this.next;
        heads.fill(-1);
        let n = 0;
        for (let i = 0; i < p.length; i += 3) {
            const x = Math.floor(p[i] / cell),
                y = Math.floor(p[i + 1] / cell),
                z = Math.floor(p[i + 2] / cell);
            if (i >= count * 3) {
                for (let k = 0; k < 27; k++) {
                    const d = offsets[k];
                    for (let j = heads[bucket(x + d[0], y + d[1], z + d[2])]; j >= 0; j = next[j / 3]) {
                        const dx = p[i] - p[j],
                            dy = p[i + 1] - p[j + 1],
                            dz = p[i + 2] - p[j + 2];
                        if (dx * dx + dy * dy + dz * dz > 0.0225) continue;
                        if (n >= this.pairs.length) {
                            const larger = new Int32Array(n * 2);
                            larger.set(this.pairs);
                            this.pairs = larger;
                        }
                        this.pairs[n++] = i;
                        this.pairs[n++] = j;
                    }
                }
            }
            const slot = bucket(x, y, z);
            next[i / 3] = heads[slot];
            heads[slot] = i;
        }
        this.pairCount = n;
    }
    private collide() {
        const p = this.all,
            q = this.prior;
        for (let k = 0; k < this.pairCount; k += 2) {
            const i = this.pairs[k],
                j = this.pairs[k + 1];
            const cloth = j < count * 3;
            const size = cloth ? clothGap : grainRadius * 2;
            let dx = p[i] - p[j],
                dy = p[i + 1] - p[j + 1],
                dz = p[i + 2] - p[j + 2];
            const squared = dx * dx + dy * dy + dz * dz;
            if (squared >= size * size || squared === 0) continue;
            const length = sqrt(squared);
            const penetration = size - length;
            const w = cloth ? 1 / (1 + this.grainWeight * this.invMass[j / 3]) : 0.5;
            dx /= length;
            dy /= length;
            dz /= length;
            const sx = q[i] - q[j],
                sy = q[i + 1] - q[j + 1],
                sz = q[i + 2] - q[j + 2];
            const normal = sx * dx + sy * dy + sz * dz;
            const tx = sx - normal * dx,
                ty = sy - normal * dy,
                tz = sz - normal * dz;
            const friction = min(
                0.58,
                (penetration * (cloth ? 0.115 : 0.095)) / max(0.000001, sqrt(tx * tx + ty * ty + tz * tz)),
            );
            const x = penetration * dx + tx * friction,
                y = penetration * dy + ty * friction,
                z = penetration * dz + tz * friction;
            p[i] += w * x;
            p[i + 1] += w * y;
            p[i + 2] += w * z;
            p[j] -= (1 - w) * x;
            p[j + 1] -= (1 - w) * y;
            p[j + 2] -= (1 - w) * z;
        }
    }
    private solve() {
        const p = this.all,
            q = this.prior,
            links = this.constraints,
            weights = this.invMass;
        const time = this.ticks++ * step;
        // A short push starts the fall. Floor friction holds the loaded base back.
        const kick = time >= 0.76 && time < 0.92 ? 59 : 0;

        for (let i = 0; i < p.length; i += 3) {
            const x = p[i],
                y = p[i + 1],
                z = p[i + 2];
            const damping = i >= count * 3 ? 0.997 : time < 1.42 ? 0.99 : 0.945;
            const push = i < fabric * 3 ? kick * max(0, y - 0.15) * step * step : 0;
            p[i] += (x - q[i]) * damping + push * 0.065;
            p[i + 1] += (y - q[i + 1]) * damping - 24 * step * step;
            p[i + 2] += (z - q[i + 2]) * damping + push;
            q[i] = x;
            q[i + 1] = y;
            q[i + 2] = z;
        }
        this.neighbors();
        for (let pass = 0; pass < 6; pass++) {
            for (let k = 0; k < links.length; k += 4) {
                const i = links[k],
                    j = links[k + 1];
                const x = p[j] - p[i],
                    y = p[j + 1] - p[i + 1],
                    z = p[j + 2] - p[i + 2];
                const length = sqrt(x * x + y * y + z * z);
                const w = weights[i / 3],
                    v = weights[j / 3];
                const force = ((1 - links[k + 2] / max(0.00001, length)) * links[k + 3]) / (w + v);
                p[i] += x * w * force;
                p[i + 1] += y * w * force;
                p[i + 2] += z * w * force;
                p[j] -= x * v * force;
                p[j + 1] -= y * v * force;
                p[j + 2] -= z * v * force;
            }
            this.collide();
            for (let i = 3 * count; i < p.length; i += 3) {
                if (p[i + 1] > grainRadius) continue;
                const v = q[i + 1] - p[i + 1];
                const dx = p[i] - q[i],
                    dz = p[i + 2] - q[i + 2];
                const speed = sqrt(dx * dx + dz * dz);
                const drag = min(1, ((grainRadius - p[i + 1]) * 0.43) / max(0.000001, speed));
                p[i] -= dx * drag;
                p[i + 2] -= dz * drag;
                p[i + 1] = grainRadius;
                q[i + 1] = grainRadius - (v > 0.018 ? v * 0.24 : 0);
            }
            for (let i = 0; i < count * 3; i += 3) {
                if (p[i + 1] > 0.014) continue;
                const depth = 0.014 - p[i + 1];
                const dx = p[i] - q[i],
                    dz = p[i + 2] - q[i + 2];
                const friction = min(1, (0.84 * depth) / max(0.00001, sqrt(dx * dx + dz * dz)));
                p[i] -= friction * dx;
                p[i + 2] -= friction * dz;
                p[i + 1] = 0.014;
            }
        }
    }
}
