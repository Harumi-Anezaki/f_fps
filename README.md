# f_fps

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md)

A browser-based 3D Battle Royale FPS/TPS game (`WILDLANDS FPS`) built with TypeScript, Vite, and Three.js.

## Features

- **25-Player Battle Royale (AI Bots)**: 1 player and 24 AI bots drop from a transport aircraft and fight until a single survivor remains.
- **FPP / TPP Toggle & ADS**: Switch between over-the-shoulder TPP and FPP (with weapon viewmodel) via `V`. Hold Right-Click / ADS to zoom, with a 4x scope overlay for sniper rifles.
- **Parachute Drop & Shrinking Safe Zone**: Jump anywhere along a randomized flight line, deploy your parachute, and survive a 5-stage shrinking blue storm zone.
- **Weapons, Armor, Healing & Death Boxes**: Loot fists + 5 firearms (`M4A1`, `UZ-9`, `Kar-98`, `M870`, `AWM`), Lv1–Lv3 helmets and vests, medkits, bandages, and enemy death boxes.
- **Drivable Vehicles & Supply Airdrops**: Drive 6 off-road jeeps (with roadkill damage and explosions) and chase red-smoke airdrops containing the `AWM` sniper and Lv3 armor.
- **PC & Mobile Touch Controls**: Supports Pointer Lock + keyboard on desktop, plus a virtual joystick, touch-drag look, and action buttons on mobile (`Auto / ON / OFF` in Settings).
- **Minimap, Web Audio & Local Records**: Includes a 2D minimap/full map, procedural Web Audio SFX (gunfire, vehicle engine, alerts), and local best-record storage.

## Requirements

- Node.js 20 or later (including `npm`)
- A modern browser supporting WebGL 2 and the Pointer Lock API (desktop) or touch input (mobile)

## Installation & Usage

Run the following commands to install dependencies, start the dev server, or build for production (use `npm.cmd` on Windows PowerShell if `.ps1` scripts are blocked):

```bash
npm install
npm run dev
npm run build
```

## Configuration

No API keys or `.env` configuration are required. Game settings (sensitivity, volume, default perspective, touch UI mode) and best records are stored locally in browser `localStorage` only.

## Notes & Limitations

- v1 is an offline AI bot battle royale with no backend server or online multiplayer. Player/bot control intent is decoupled from simulation to support future multiplayer expansion.
- All 3D models and audio effects are procedurally generated to stay lightweight, with no external media assets bundled.
- Saved settings and records live locally in the current browser and are cleared if site data is removed.

## Developer Documentation

- [AGENTS.md](AGENTS.md): Project structure, guardrails, and coding conventions (Japanese)
- [docs/SPEC.md](docs/SPEC.md): Specification of implemented features (Japanese)
- [docs/DECISIONS.md](docs/DECISIONS.md): Design decisions, non-goals, and backlog (Japanese)
- [docs/VERIFY.md](docs/VERIFY.md): Verification and smoke-test checklist (Japanese)
