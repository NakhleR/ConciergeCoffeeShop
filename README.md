# Concierge Coffee Shop

A scroll through the café in Badaro, Beirut. The Laravel for Rust app serves an Inertia page with React, TypeScript, Tailwind CSS and GSAP.

## Local setup

Use Rust 1.99 or newer, Node 24.11+ or 26+, and PostgreSQL. Create a local database for the app. Copy `.env.example` to `.env` and set `DATABASE_URL` to its connection string. The test runner needs permission to create isolated test databases.

```sh
npm ci
cargo run -- key:generate
cargo run -- migrate
npm run dev
```

For a local preview using built assets, run `npm run build` and then `cargo run -- serve`. The default URL is [localhost:8000](http://localhost:8000).

## Edit the hero

Open [the desktop scene](resources/blender/Concierge.blend) or [the portrait scene](resources/blender/Portrait.blend) in Blender 5.3. Both use Cycles. Use the active camera view and scrub the timeline to preview the scene. Choose CPU rendering if your machine has no compatible GPU.

| Frames at 30 fps | Action |
| --- | --- |
| 1–42 | Beans spill onto the walnut counter |
| 43–88 | Camera moves from the bar to the espresso machine |
| 89–137 | Two streams fill the cup |
| 138–152 | Final drops and crema |

The browser loads one silent MP4 from [the hero assets](public/images/hero), selected by screen shape. Frames 43 and 152 supply the stills for reduced motion and video fallback. When changing the timing, update [usePour.ts](resources/js/coffee/usePour.ts) to match. The floating beans use isolated renders of the same model. The animated mascot uses the original SVG with separate clips for the character and upper cup.

The [menu](resources/js/coffee/menu.json) and [contact information](resources/js/coffee/ShopDialog.tsx) come from the previous site. Confirm prices and contact details before publishing.

## Checks

```sh
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
npm run types:check
npm run check
npm run build:ssr
```
