interface Bean {
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    angle: number;
    spin: number;
    roll: number;
}

export interface Bounds {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

export class Tray {
    beans: Bean[] = [];
    held: Bean | undefined;
    width = 0;
    height = 0;
    obstacles: Bounds[] = [];
    private wave = 0;

    resize(width: number, height: number, obstacles: Bounds[]) {
        this.width = width;
        this.height = height;
        this.obstacles = obstacles;
        const size = clamp(Math.sqrt(width * height) * 0.0185, 12, 42);
        const count = Math.min(285, Math.floor((width * height * 0.091) / (size * size)));
        this.held = undefined;
        this.beans = Array.from({ length: count }, () => {
            const radius = size * (0.83 + Math.random() * 0.32);
            let x = 0,
                y = 0;
            for (let i = 0; i < 40; i++) {
                const u = Math.random(),
                    v = Math.random();
                x = radius + (1 - Math.cos(u * Math.PI)) * 0.5 * (width - 2 * radius);
                y = radius + Math.sqrt(v) * (height - 2 * radius);
                if (
                    !obstacles.some(
                        (b) =>
                            x > b.left - radius && x < b.right + radius && y > b.top - radius && y < b.bottom + radius,
                    )
                )
                    break;
            }
            return {
                x,
                y,
                radius,
                vx: 0,
                vy: 0,
                angle: Math.random() * Math.PI * 2,
                spin: 0,
                roll: Math.random() < 0.7 ? 1.5 : -1.5,
            };
        });
        this.wave = 0;
        for (let i = 0; i < 22; i++) this.advance(0);
    }

    shake() {
        this.wave = 1;
        for (const b of this.beans) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (15 + Math.random() * 36) * b.radius;
            b.vx = Math.cos(angle) * speed;
            b.vy = Math.sin(angle) * speed;
            b.spin = Math.random() * 18 - 9;
        }
    }

    grab(x: number, y: number) {
        let distance = Infinity;
        for (const b of this.beans) {
            const d = Math.hypot(x - b.x, y - b.y);
            if (d < b.radius * 1.4 && d < distance) {
                this.held = b;
                distance = d;
            }
        }
        if (this.held) this.held.vx = this.held.vy = 0;
    }

    move(x: number, y: number, dx: number, dy: number, dt: number) {
        const held = this.held;
        if (held) {
            held.x = clamp(x, held.radius, this.width - held.radius);
            held.y = clamp(y, held.radius, this.height - held.radius);
            const rate = Math.min(1 / Math.max(dt, 0.008), (85 * held.radius) / Math.max(1, Math.hypot(dx, dy)));
            held.vx = held.vx * 0.4 + dx * rate * 0.6;
            held.vy = held.vy * 0.4 + dy * rate * 0.6;
            held.spin = held.vx * 0.009;
            return;
        }
        const length = Math.hypot(dx, dy);
        if (length < 0.1) return;
        // Sweep along the whole stroke, including fast flicks between pointer events.
        for (const b of this.beans) {
            const u = clamp(((x - b.x) * dx + (y - b.y) * dy) / (length * length), 0, 1);
            const nx = b.x - x + dx * u,
                ny = b.y - y + dy * u;
            const d = Math.hypot(nx, ny);
            const contact = 1 - d / (b.radius * 1.6);
            if (contact <= 0) continue;
            const strength = contact * Math.min(length * 28, b.radius * 24);
            b.vx += strength * (nx / Math.max(d, 1) + (dx / length) * 0.7);
            b.vy += strength * (ny / Math.max(d, 1) + (dy / length) * 0.7);
            b.spin += strength * 0.01 * (ny >= 0 ? 1 : -1);
        }
    }

    release(stop = false) {
        if (this.held && stop) this.held.vx = this.held.vy = 0;
        this.held = undefined;
    }

    advance(dt: number) {
        const drag = Math.exp(-2.55 * dt);
        this.wave = Math.max(0, this.wave - dt);
        const tilt = Math.sin(12 * this.wave) * this.wave * dt;
        let moving = this.wave > 0 || Boolean(this.held);
        for (const [i, b] of this.beans.entries()) {
            if (b !== this.held) {
                b.vx = drag * b.vx + tilt * b.radius * 160;
                b.vy = drag * b.vy + tilt * b.radius * 90;
                b.x += b.vx * dt;
                b.y += b.vy * dt;
                b.angle += b.spin * dt;
                b.spin *= drag;
                const speed = Math.hypot(b.vx, b.vy);
                b.roll += ((speed * dt) / b.radius) * 0.4;
                const flat = Math.PI * (Math.round(b.roll / Math.PI - 0.5) + 0.5);
                b.roll += ((flat - b.roll) * Math.min(1, dt * 12)) / (1 + speed * 0.04);
                if (speed > 1 || Math.abs(b.spin) > 0.02 || Math.abs(flat - b.roll) > 0.005) moving = true;
            }
            for (let j = 0; j < i; j++) {
                const a = this.beans[j];
                const dx = b.x - a.x,
                    dy = b.y - a.y;
                const gap = 0.84 * (a.radius + b.radius);
                if (Math.abs(dx) >= gap || Math.abs(dy) >= gap) continue;
                const d = Math.hypot(dx, dy);
                if (d >= gap) continue;
                const nx = d ? dx / d : 1,
                    ny = d ? dy / d : 0;
                const wa = a === this.held ? 0 : 1 / (a.radius * a.radius);
                const wb = b === this.held ? 0 : 1 / (b.radius * b.radius);
                const overlap = (gap - d) / (wa + wb);
                const impulse = (Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny) * 1.56) / (wa + wb);
                a.x -= nx * overlap * wa;
                a.y -= ny * overlap * wa;
                b.x += nx * overlap * wb;
                b.y += ny * overlap * wb;
                a.vx -= nx * impulse * wa;
                a.vy -= ny * impulse * wa;
                b.vx += nx * impulse * wb;
                b.vy += ny * impulse * wb;
                const torque = nx * ny * impulse * 0.012;
                b.spin += torque * wb;
                a.spin -= torque * wa;
            }
        }
        for (const b of this.beans) {
            if (b === this.held) continue;
            const r = b.radius * 0.9;
            for (const box of this.obstacles) {
                if (b.x <= box.left - r || b.x >= box.right + r || b.y <= box.top - r || b.y >= box.bottom + r)
                    continue;
                const dx = b.x < (box.left + box.right) * 0.5 ? box.left - r - b.x : box.right + r - b.x;
                const dy = b.y < (box.top + box.bottom) * 0.5 ? box.top - r - b.y : box.bottom + r - b.y;
                if (Math.abs(dx) < Math.abs(dy)) {
                    b.x += dx;
                    b.vx = Math.sign(dx) * Math.abs(b.vx) * 0.5;
                } else {
                    b.y += dy;
                    b.vy = Math.sign(dy) * Math.abs(b.vy) * 0.5;
                }
            }
            if (b.x < r || b.x > this.width - r) {
                b.x = clamp(b.x, r, this.width - r);
                b.vx *= -0.66;
            }
            if (b.y < r || b.y > this.height - r) {
                b.y = clamp(b.y, r, this.height - r);
                b.vy *= -0.66;
            }
        }
        return moving;
    }
}
