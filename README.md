# jordglob.io

Interactive voxel globe billboard built for `jordglob.io`.

## Features
- **3D Interactive Voxel Jordglob** — drag to spin, tap to mine sparks & level up the XP bar.
- **3 Playable Biomes** — Overworld, Nether, and Snowy Tundra with matching skies, terrain strips, and ambient particles.
- **Zero-KB Web Audio Engine** — biome-matched blocky tap & XP chime SFX + an optional synthesized ambient felt-piano loop.
- **Book & Quill Inquiry Form** — delivers inquiries directly to `kenny@kcwlabs.com` via FormSubmit AJAX (honeypot spam protection included).

## One-Time Form Activation
After deploying to `https://jordglob.io`, submit one test message through the **Claim / Contact** form. FormSubmit will email `kenny@kcwlabs.com` a one-click activation link (plus an optional randomized endpoint string you can swap into `js/app.js` if you want to hide the email from client source).

## Local Preview
Run any static server in this directory:
```bash
npx serve .
```
