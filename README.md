# Idle Ascension: Dark Realms

An original anime-inspired 3D action RPG project for desktop and mobile browsers.

## Vision
- Third-person real-time combat with keyboard and touch controls
- Ten original realms and guardian bosses
- Nine original supernatural disciplines with mastery progression
- Weapons, armor, loot, quests, idle rewards and local saves
- Planned online 1v1 and 3v3 PvP, co-op raids and ranked seasons
- Installable progressive web app

## Current development status
This repository contains the playable browser prototype. It includes a Three.js arena, procedural hero and enemy models, combat abilities, boss phase changes, realm progression, equipment, quests, localStorage saves and a WebSocket matchmaking server scaffold.

**Important:** online PvP is not production-ready or connected to the browser client yet. The WebSocket server is a development scaffold only. There is no live Stripe checkout or bank payout integration.

## Run the browser prototype
Serve this folder over HTTP (not by opening index.html as a file), then visit the local URL. Three.js is loaded from a CDN, so the first load requires internet access.

## Run the arena server scaffold
```sh
cd server
npm install
npm start
```
This server is for local development only. Do not expose it publicly without authentication, abuse protection, rate limits, reconnect handling, authoritative movement/combat validation, persistence and load/security testing.

## Development principles
- Original IP only: original characters, names, art, effects and lore.
- Mobile-first performance and accessible controls.
- No secrets or payment keys in client code.
- Keep purchases disabled until a legally eligible merchant account, secure server-side checkout, signed webhooks, refunds and consumer disclosures are configured.
- Never promise players earnings or guaranteed virality.

See [ROADMAP.md](ROADMAP.md) for milestones.
