// Position-based dynamics for a filled, open sack. Local +Z points down the bar.
export const around = 32;
export const lip = 19;
export const rows = lip + 5;
export const step = 1 / 90;
const { sin, cos, PI, sqrt, max, min } = Math;
const count = rows * around;
const index = (r: number, c: number) => r * around + ((c + around) % around);
export class Cloth {
    points = new Float32Array(count * 3);
    private prior = this.points.slice();
    private initial: Float32Array;
    private constraints: number[] = [];
    private invMass = new Float32Array(count);
    private ticks = 0;
    constructor() {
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
        this.prior.set(this.points);
        this.initial = this.points.slice();
        const link = (a: number, b: number, stiffness: number, empty = stiffness) => {
            const p = this.points,
                i = a * 3,
                j = b * 3;
            this.constraints.push(
                i,
                j,
                Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]),
                stiffness,
                empty - stiffness,
            );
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
                // Cross ties approximate pressure from packed beans. The mouth loses support first.
                if (r <= lip) {
                    const pressure = r < 2 ? 0.91 : r < 15 ? 0.28 : 0.095;
                    const empty = r < 6 ? 0.047 : r < 15 ? 0.012 : 0.038;
                    if (c < around / 2) link(a, index(r, c + around / 2), pressure, empty);
                    link(a, index(r, c + around / 4), pressure, empty);
                    if (r > 2) link(a, index(r - 3, c + around / 2), 0.21, 0.014);
                    if (r > 4) link(a, index(r - 5, c), 0.53, 0.086);
                }
            }
    }
    advance(time: number) {
        if (time + step < this.ticks * step) {
            this.ticks = 0;
            this.points.set(this.initial);
            this.prior.set(this.initial);
        }
        while (this.ticks * step < time) this.solve();
        return this.points;
    }
    private solve() {
        const p = this.points,
            q = this.prior,
            links = this.constraints,
            weights = this.invMass;
        const time = this.ticks++ * step;
        // A short push starts the fall. Floor friction holds the loaded base back.
        const kick = time >= 0.76 && time < 0.92 ? 30 : 0;
        const emptied = max(0, min(1, (time - 1.36) / 0.42));
        for (let i = 0; i < p.length; i += 3) {
            const x = p[i],
                y = p[i + 1],
                z = p[i + 2];
            const damping = time < 1.34 ? 0.99 : 0.93;
            const push = kick * max(0, y - 0.15) * step * step;
            p[i] += (x - q[i]) * damping + push * 0.065;
            p[i + 1] += (y - q[i + 1]) * damping - 24 * step * step;
            p[i + 2] += (z - q[i + 2]) * damping + push;
            q[i] = x;
            q[i + 1] = y;
            q[i + 2] = z;
        }
        for (let pass = 0; pass < 6; pass++) {
            for (let k = 0; k < links.length; k += 5) {
                const i = links[k],
                    j = links[k + 1];
                const x = p[j] - p[i],
                    y = p[j + 1] - p[i + 1],
                    z = p[j + 2] - p[i + 2];
                const length = sqrt(x * x + y * y + z * z);
                const w = weights[i / 3],
                    v = weights[j / 3];
                const force =
                    ((1 - links[k + 2] / max(0.00001, length)) * (links[k + 3] + emptied * links[k + 4])) / (w + v);
                p[i] += x * w * force;
                p[i + 1] += y * w * force;
                p[i + 2] += z * w * force;
                p[j] -= x * v * force;
                p[j + 1] -= y * v * force;
                p[j + 2] -= z * v * force;
            }
            for (let i = 0; i < p.length; i += 3) {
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
