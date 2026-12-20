# f_fps

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md)

A browser-based 3D First-Person Shooter built with TypeScript, Vite, and Three.js.

## Features

- **WebGL 3D Rendering (Planned)**: Renders a lightweight 3D environment in the browser using Three.js.
- **First-Person Controls (Planned)**: Supports mouse-look via the Pointer Lock API and WASD keyboard movement.
- **Sound Effects (Planned)**: Plays gunfire, hit, and feedback audio using the Web Audio API.
- **Tactical HUD (Planned)**: Displays a lightweight DOM overlay HUD that does not interfere with gameplay input.

## Requirements

- Node.js 20 or later (including `npm`)
- A modern desktop browser supporting WebGL 2 and the Pointer Lock API

## Installation & Usage

This repository is currently in the initial guardrail setup stage; `package.json` and the game source code will be added in the next step. Once initialized, install, run, and build with:

```bash
npm install
npm run dev
npm run build
```

## Configuration

No API keys or `.env` configuration are required. All game settings are handled on the client side only.

## Notes & Limitations

- The project is currently at the initial setup stage prior to game implementation. This README and `docs/SPEC.md` will be updated as features are implemented.
- Because Pointer Lock is required for first-person camera look, a desktop mouse and keyboard are required.
- Settings are intended to be stored only in browser `localStorage`, with no data transmitted to external servers.

## Developer Documentation

- [AGENTS.md](AGENTS.md): Project structure, guardrails, and coding conventions (Japanese)
- [docs/SPEC.md](docs/SPEC.md): Specification of implemented features (Japanese)
- [docs/DECISIONS.md](docs/DECISIONS.md): Design decisions, non-goals, and backlog (Japanese)
- [docs/VERIFY.md](docs/VERIFY.md): Verification and smoke-test checklist (Japanese)
