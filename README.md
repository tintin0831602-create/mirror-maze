# Mirror Maze

A pocket platformer about **Mallow**, an original pinkish-coral blob, in a single maze room. This is step 1: walk, variable jump, and a limited puff-float. Art, name, and audio cues are original — no Nintendo assets.

The playfield is a 240×160 view, scaled up with nearest-neighbour filtering. On a phone the top half is the game and the bottom half is a touch pad.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (the app is served under `/mirror-maze/`). For a phone layout, use the browser device toolbar at about 390×844.

```bash
npm run build
npm run preview
```

## Controls

Touch (multi-touch: hold a direction and press A):

- D-pad: move. Sliding a finger across the pad switches direction.
- A: jump. Release early for a shorter hop. Press again in the air to puff-float (three times, until you land).
- B: action (unused for now).
- Start: pause.
- Select: unused for now.

Keyboard:

- Arrows or WASD: move
- Z or Space: jump / puff
- X: action
- Enter: pause
- Shift: select

Gamepad (standard mapping):

- D-pad or left stick: move
- South button (A / Cross): jump / puff
- East button (B / Circle): action
- Start: pause
- Back / Select: select

On a landscape or wide screen the pad sits to the side. It hides after a keyboard or gamepad is used, and comes back if you touch the screen.

## Install

The production build is a PWA (portrait, standalone). On a phone, open the deployed site and use Add to Home Screen. It opens fullscreen and respects the notch via safe-area insets. A service worker caches the app for offline play.

## Deploy

Pushes to `main` build the site and deploy it with GitHub Actions to:

https://tintin0831602-create.github.io/mirror-maze/

In the repo settings, **Pages → Build and deployment → Source** must be **GitHub Actions**.
