# Dark Realms — production roadmap

## Current playable slice
- Third-person browser arena with keyboard/touch movement and orbit camera.
- Basic combo attacks, dodge, healing, Arc Nova, and selectable original supernatural disciplines.
- Power mastery grows when the equipped discipline hits an enemy.
- Enemy pursuit/attacks, guardian encounters, ten realm progression, equipment, quests, local saves, and capped idle rewards.
- Responsive HUD and PWA shell.

## Next gameplay milestones
1. **Combat feel:** replace procedural capsules with rigged original characters; locomotion, idle, run, jump, dodge, light/heavy combo, hit-stun, knockback, death and boss attack animations; animation cancel windows; lock-on; stamina; status effects; telegraphed boss attacks.
2. **Build variety:** original power families, weapon classes, armor sets, passive skill tree, rarity rolls, crafting, drops and build loadouts. Powers must be original rather than copied from existing anime/game IP.
3. **World content:** ten handcrafted biomes, hub town, portals, dungeons, elite hunts, world events, secrets, NPC dialogue, quest chains and unique boss phases.
4. **PvP:** authoritative dedicated server; matchmaking; 1v1 and 3v3 arenas; ranked seasons; latency compensation; server-validated movement, cooldowns, damage and inventory; reconnect handling; anti-cheat telemetry; reporting, blocking and moderation tools. Do not label local bots as online PvP.
5. **Social systems:** parties, guilds, friends, safe chat, trade with server-side escrow and trade confirmation, leaderboards and spectating. Add age-appropriate safety/moderation before public chat or trading.
6. **Mobile/desktop quality:** scalable graphics presets, dynamic resolution, touch layout editor, controller support, accessibility options, reduced motion, safe-area handling, battery/thermal limits and device testing.
7. **Production operations:** account auth, cloud saves, database migrations, backups, crash/error monitoring, rate limiting, content patching, privacy policy, terms, community rules and support contact.

## Technical architecture target
- Client: Three.js renderer with modular scene, input, combat, animation, UI, audio and asset systems.
- Server: authoritative game simulation for PvP and valuable inventory/economy state. Client is never trusted to award currency, items, wins or purchases.
- Persistence: authenticated player profiles, versioned schema, server-side inventory and progression, idempotent reward grants.
- Networking: secure WebSocket transport, server tick, interpolation, prediction for movement where appropriate, reconciliation and region-aware matchmaking.

## Commercial payments — deliberately not active
The current browser build has no real-money payment flow. A production store must be implemented only after a parent/guardian or eligible business operator establishes the merchant account and bank payout details, and legal/consumer requirements are reviewed. Use hosted Stripe Checkout created by a server, never expose secret keys in the client, verify webhook signatures, make fulfillment idempotent, store entitlements server-side, support refunds/disputes/tax handling, and clearly disclose prices and odds. Do not sell randomized paid loot without legal review. The game must remain playable without purchases and must not promise earnings or virality.

## IP and community safety
Use original names, characters, silhouettes, music, logos, power effects and story. Do not copy protected characters, assets, or branding from existing franchises. Provide reporting/blocking and moderation before enabling public chat, voice, user-generated content or trading.

## Latest implementation update
- Nine original powers are selectable, each with a separate mastery counter and ability tuning.
- Guardian phase transition triggers at 50% HP with an enrage visual burst and faster attack cadence.
- Rift Shard drops were added to regular enemies (chance-based) and guardians (guaranteed).
- A standalone WebSocket arena-server development scaffold supports 1v1 and 3v3 queueing, server-validated movement bounds, cooldowns, damage and match-end detection.
- The browser now includes a PvP panel that connects to the WebSocket arena prototype, joins 1v1/3v3 queues, renders remote player proxies and sends movement/attack/power/dodge actions. The server remains a development prototype and has not been deployed, authenticated, load-tested or hardened. Production online PvP remains incomplete.


## Recent gameplay and payment prototype update
- Three-hit sword combo with a stronger finisher and impact particle effects.
- Guardian challenge control, boss enrage at half health, faster Phase II attacks and telegraphed attack ring.
- Dash evade window, target lock toggle (T), healing potion use (F), weapon reforging and gold-based upgrade.
- Cosmetic-only Founder Aura and Celestial Outfit store entries.
- Added a Stripe Checkout test-mode backend with server-side fixed-price catalog, raw-body webhook signature verification, duplicate-event guard and local test ledger.
- Live payments are deliberately blocked. A verified adult account representative, bank payout setup, hosted server, durable database, authenticated entitlements and production compliance are required before launch.


## Latest PvP client integration
- Added PvP matchmaking UI with configurable WebSocket endpoint, 1v1 duel and 3v3 skirmish queues, cancel/leave support and match state feedback.
- Added remote opponent avatar proxies and interpolation from authoritative server state.
- Basic sword attacks, powers, movement and dodge actions are sent to the arena server during matches; local PvE spawning is suspended while in a match.
- The local arena server now has automated WebSocket integration coverage for 1v1 matchmaking, 3v3 team balancing, movement bounds and disconnect cleanup. It still requires a public TLS WebSocket host, authentication, server persistence, reconnect handling, moderation and security/load testing before real players can use it.