# Based Christmas 2026

Based Christmas 2026 is an interactive winter village built for the Base community. Explore a snowy 3D world, find ornaments and villagers, send holiday wishes, and export a Christmas passport or a panoramic village snapshot.

Created by [SAGA (@null_saga)](https://x.com/null_saga) · [Visit the original project](https://basedchristmas.fun/)

![Snowy Christmas village with illuminated trees, cottages and Santa’s sleigh](docs/screenshots/village.webp)

## Features

| Feature | What you can do |
| --- | --- |
| 3D village | Explore three decorated trees, snow-covered cottages, Santa’s sleigh, and a cast of illustrated characters. |
| Ornaments and Finder | Search for villagers and ornaments, inspect the tree roster, and focus the camera on a match. Sign in to preview and hang your own ornament. |
| Wishing Mailbox | Browse community wishes and submit a message after signing in. |
| Christmas Passport | Preview a guest passport, download a PNG, or open a prefilled X post. Sign in to use your own profile. |
| Village snapshots | Frame a panoramic view and export a still from the 3D scene. |
| Mobile and WebGL fallback | Use touch controls on mobile, or browse with a static background when WebGL is unavailable. |

## Screenshots

| Ornament Finder | Christmas Passport | Mobile village |
| --- | --- | --- |
| ![Finder results for fictional villagers](docs/screenshots/ornament-finder.webp) | ![Christmas passport preview for a sample guest](docs/screenshots/christmas-passport.webp) | <img src="docs/screenshots/mobile-village.webp" alt="The village on a mobile screen" width="260"> |

Screenshots were captured from the public build with fictional profiles.

## Run locally

Use Node.js 22.13 or later with npm.

~~~sh
git clone https://github.com/NullSagaDm/based-christmas-2026.git
cd based-christmas-2026
npm ci
npm run build
npm run serve
~~~

Open [http://127.0.0.1:3301](http://127.0.0.1:3301). The app initializes a fresh SQLite database in the ignored data directory. Browse the village, search for sample members, and download a sample passport without credentials. Signing in, posting wishes, and hanging ornaments require an X OAuth application.

For frontend hot reload, keep the Node server running in one terminal and run **npm run dev** in another. Open [http://127.0.0.1:5174](http://127.0.0.1:5174). The Vite dev server forwards API requests to port 3301.

### Configure X sign-in

Register **http://127.0.0.1:3301/api/auth/x/callback** if your X application accepts a loopback callback, or use the corresponding HTTPS URL for your deployment. Set the following variables in the server process environment and restart it.

| Variable | Purpose |
| --- | --- |
| BC_PUBLIC_ORIGIN | Origin used to build callback URLs. Defaults to the server’s local address. |
| X_OAUTH2_CLIENT_ID | OAuth 2.0 client ID from your X application. |
| X_OAUTH2_CLIENT_SECRET | OAuth 2.0 client secret for a confidential client. |
| X_REDIRECT_URI | Optional exact callback URL registered with X. |
| BC_HOST, BC_PORT | Bind address and port. Defaults to 127.0.0.1 and 3301. |
| BC_DATA_DIR | Writable directory for the SQLite database and avatar cache. Defaults to the local data directory. |

For a public deployment, run the Node process behind an HTTPS reverse proxy and set **BC_PUBLIC_ORIGIN** to the public HTTPS origin. Keep the environment and writable data directory private. For optional background audio, set **VITE_BACKGROUND_AUDIO_URL** at build time to a track you have permission to use. The sound control appears when this setting is present.

## Technology and architecture

| Layer | Implementation |
| --- | --- |
| Client | React 19, TypeScript, Vite, Tailwind CSS, Motion, and Zustand |
| 3D rendering | Three.js, React Three Fiber, and Drei |
| API and persistence | Node.js HTTP server, built-in SQLite, and local avatar storage |
| Authentication | X OAuth 2.0 with PKCE and server-managed sessions |
| Captures and QA | Canvas exports in the app, Playwright for browser checks and screenshots |

~~~text
Browser
  React UI and Zustand state
    ├── Three.js village, interaction and camera controls
    └── Same-origin API requests
          Node HTTP server
            ├── Built frontend and static assets
            ├── Community, wishes and ornament routes → SQLite
            └── Authentication and avatar cache → X during sign-in
~~~

| Directory | Responsibility |
| --- | --- |
| src/scene | Village geometry, lighting, animation, picking, and camera controls |
| src/ui | Navigation, dialogs, ornament confirmation, Finder, mailbox, and passport |
| src/data | Fictional cast, tree setup, and deterministic layout data |
| src/lib | Placement logic, API clients, canvas exports, and rendering utilities |
| server | Static serving, OAuth, sessions, and persistent community API |
| public/assets | Demo artwork and rendered fallback images |
| scripts | Layout utilities, browser QA, and screenshot generation |

Run **npm run typecheck** to check TypeScript. With Playwright Chromium and ImageMagick installed, run **npm run shots** against the local server to regenerate the screenshot gallery and fallback art. Rebuild afterwards to include updated fallback assets in the served build.

## Public edition

This edition uses fictional profile names and original demo illustrations. Community identities, profile images, third-party artwork, the production soundtrack, runtime data, and deployment secrets are excluded. The app creates its own local data on first run. Dependencies retain their respective licenses.
