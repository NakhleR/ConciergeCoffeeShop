# Concierge Coffee Shop

A scroll through the café in Badaro, Beirut. The Laravel for Rust app serves an Inertia page with React, TypeScript, Tailwind CSS and GSAP.

## Local setup

Use Rust 1.99 or newer, Node 24.11+ or 26+, and MySQL 8.4. Create a database named `concierge_coffee` with the `utf8mb4` character set and a user with privileges on that database. Copy `.env.example` to `.env`, keep `DB_CONNECTION=mysql`, and set `DATABASE_URL` to your MySQL connection string. Keep credentials out of Git. Use a separate `.env.testing` for the test runner, which needs to create isolated test databases.

```sh
npm ci
cargo run -- key:generate
cargo run -- migrate
cargo run -- cms:admin
npm run dev
```

For a local preview using built assets, run `npm run build` and then `cargo run -- serve`. The default URL is [localhost:8000](http://localhost:8000).

## Edit the site

The initial migration imports [the original menu, contact details and coffee story](database/seeders/initial-site.json) into MySQL once. Existing PostgreSQL data is not copied. Review prices and contact details before deployment.

Create each administrator with `cargo run -- cms:admin`. Enter an unused email address and a password of 12–72 bytes at the prompts. Sign in at [the editor](http://localhost:8000/admin).

- **Menu** lets you edit categories, choose illustrations and manage individual items. Enter prices as whole Lebanese pounds. Hidden items and empty or hidden categories are omitted from the public menu.
- **Café details** updates the location, phone number and Instagram handle. **Coffee story** edits the hero captions, roast descriptions and recipes.
- **Save draft** records a private version for all editors. Open **Preview** to check the saved version in a new tab. **Publish** makes all sections live together. Visitors see the latest published version on their next visit or refresh.
- **History** shows the ten most recent versions and the live version. Use **Load** to bring a version into the editor, then save or publish it. If another editor saves first, copy any changes you need before discarding your stale version.

## Edit the hero

Open [the desktop scene](resources/blender/Concierge.blend) or [the portrait scene](resources/blender/Portrait.blend) in Blender 5.3. Both use Cycles. The 43 sack shape keys store sampled poses from the browser cloth solver. Use the active camera view and scrub the timeline to preview the scene. Choose CPU rendering if your machine has no compatible GPU.

| Blender frames | Action |
| --- | --- |
| 1–10 | The sack stands upright on its closed seam |
| 11–19 | It tips forward until the lip hits the counter |
| 20–42 | The cloth settles and the spilled beans bounce and roll |
| 43–79 | The camera moves toward the espresso machine |
| 80–138 | The two steel outlets start pouring in sequence and fill the demitasse |
| 139–152 | The final drops fall and the crema settles |

The browser uses Three.js and WebGL 2. In [the hero assets](public/images/hero), `concierge.glb` contains the foreground model and `motion.json` contains both camera tracks. The shelves use a separate Cycles backdrop. The Blender files and website share the walnut and burlap textures. The other web materials and lights are set up in [materials.ts](resources/js/coffee/materials.ts) and [bar.ts](resources/js/coffee/bar.ts).

To refresh the model and motion data after editing the scenes, run this from the project root with Blender 5.3 on your path. The exporter works on a temporary scene in memory. Keep the collection numbers, object names and material names when editing.

```sh
blender --background resources/blender/Concierge.blend --python-exit-code 1 --python resources/blender/export.py
```

The web opening runs [a cloth simulation](resources/js/coffee/cloth.ts) at 90 steps per second. A short push initiates the tip. The 849 beans start in staggered layers inside the cloth. The solver resolves their contact with each other, the walls, the closed base and the counter. It uses spherical collision shapes, with friction and rotation from motion on the wood. The sack and beans share forces, so their mass affects the landing. Click the sack to replay the fall. Move the pointer to orbit the current camera focus while scrolling or paused. The browser builds the sack separately from the GLB in [sack.ts](resources/js/coffee/sack.ts). The Blender shape keys are an editable snapshot of the cloth motion. Changes to those keys do not overwrite the live simulation. The instanced spill and floating beans use [beans.ts](resources/js/coffee/beans.ts) for their trajectories and pointer response. GSAP drives the camera, extraction and mascot from scroll progress. The two stills for each screen shape are independent renders for reduced motion or unavailable WebGL. Refresh them separately from frames 43 and 152 when changing the composition.

The [espresso animation](resources/js/coffee/espresso.ts) follows the open double spout in Blender. Each `Last drop` origin marks a pouring lip. Keep `Ristretto` directly above it on the same vertical axis. The shader uses the midpoint between the two outlets as the fork, half their separation as the bend radius and the vertical offset to locate each lip. Scroll controls the fill level and droplet timing. The shader animates the liquid, including the ripples where the jets hit the crema, while the camera pauses.

## Public pages

[CoffeeStory.tsx](resources/js/coffee/CoffeeStory.tsx) renders the roast descriptions, brewing recipes, bean tray and visit section. The recipes are suggested starting points.

The standalone [menu page](resources/js/pages/Menu.tsx) is available at `/menu`. It loads the published menu separately from the home page and filters it in the browser. The [mascots](resources/js/coffee/MenuMascot.tsx) follow the pointer and balance their cups when the category changes. Reduced motion disables both effects.

[The roast and tray scenes](resources/js/coffee/beanScenes.ts) load as they approach the viewport. They share the hero’s bean geometry and surface maps. The [tray simulation](resources/js/coffee/tray.ts) runs on a plane with circular collision shapes. With reduced motion enabled, roasts stack vertically and the shake button rearranges the beans in one step. If WebGL 2 is unavailable, the tray uses the same physics with illustrated beans.

Regenerate the four grind samples in a background Blender session from the project root.

```sh
blender --background --python-exit-code 1 --python resources/blender/grinds.py
```

## Checks

```sh
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
node --test tests/cloth.mjs tests/tray.mjs tests/espresso.mjs
npm run types:check
npm run check
npm run build:ssr
```
