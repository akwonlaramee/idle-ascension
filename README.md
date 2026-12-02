# Idle Ascension: Dark Realms

An original anime-inspired 3D action RPG for desktop and mobile browsers.

## Current playable prototype
- Third-person Three.js arena, keyboard and touch movement, orbit camera and target lock.
- Three-hit sword combo, dash with a brief evade window, Arc Nova, healing and nine original supernatural disciplines.
- Enemy pursuit and telegraphed attacks; guardian challenge with an enrage phase.
- Ten realm themes, XP/levels, gold, gems, power mastery, weapon reforging, potions, quests and local saves.
- Online PvP matchmaking panel wired to the WebSocket arena prototype, with 1v1/3v3 queues, replicated player avatars, server-state updates and networked basic attacks/powers/dodges (development server only).
- Cosmetic-only shop concepts and a Stripe Checkout **test-mode** backend scaffold.

## Current gameplay additions
- Three distinct enemy archetypes with different durability, speed and attack damage.
- Collectible gold, Rift Shards and healing potions dropped into the arena.
- Three-hit sword combos, finisher damage, dodge window, lock-on camera and guardian Phase II.
- Level-up talent points for Might, Vitality and Fortune; weapon reforging and hunter milestone contracts.
- Realm portals, rune-lit arena dressing and added hero armor details.

## Enable the public static preview
The repository includes a GitHub Pages deployment workflow, but the repository owner must enable Pages once: open **Settings → Pages → Build and deployment → Source: GitHub Actions**. Then the workflow can publish the static game. GitHub Pages cannot run the Stripe API or WebSocket server; those require a separate Node host.

## Run the game and test checkout locally
Requires Node.js 20+.

```sh
cd server
npm install
# Configure test keys as described below
npm run payments
```
Open http://localhost:3000. This runs the game and same-origin API routes together. The WebSocket arena prototype can be run separately with `npm start` from the server folder (port 8080).

### Stripe test-mode setup
1. An adult account representative/guardian must handle Stripe account ownership and financial responsibility while the developer is under 18. Stripe says an under-18 account requires an adult guardian to become the account owner before charges and bank transfers can be enabled.
2. In the Stripe Dashboard, create **test-mode** API credentials and a webhook endpoint targeting `https://YOUR-TEST-HOST/api/stripe-webhook`. Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `checkout.session.async_payment_failed`.
3. Copy `server/.env.example` to `server/.env`, add the test secret key and webhook signing secret, and set `APP_URL` to the public URL of the test server.
4. Start the payment server. Use Stripe test card numbers from Stripe's documentation; never enter real card details in test mode.

The test server intentionally refuses live keys. The webhook verifies Stripe signatures and writes a local development audit ledger. Stripe notes that an under-18 account needs a legal guardian to become account owner before it can accept charges or transfer funds. In Canada, the first payout commonly has a 7-business-day delay, with a typical default speed of 3 business days afterward; exact payout timing depends on account verification and Stripe's schedule. See [Stripe's age requirements](https://support.stripe.com/questions/age-requirement-to-create-a-stripe-account) and [Canada payout timing](https://support.stripe.com/questions/default-payout-speeds-in-europe-and-canada?locale=en-GB). It does **not** grant paid entitlements yet: a real launch requires authenticated player accounts, a durable database, idempotent entitlement fulfillment, refunds/disputes/tax handling, privacy/consumer disclosures, production monitoring and a properly verified live Stripe account with bank payouts. The local JSONL ledger is not production storage. GitHub Pages serves only static files; its static hosting does not run the payment API.

### Environment variables
See `server/.env.example`. Never commit real API keys or webhook secrets. Keep secrets on the server only.

## Online multiplayer status
The browser client now connects to the WebSocket arena prototype for 1v1 and 3v3 matchmaking and displays replicated opponents with live nameplates and health bars. Arena combat now applies server-side sword and power damage, separate attack/power cooldowns, and a dodge invulnerability window. Automated integration tests cover 1v1/3v3 matchmaking, movement bounds, sword/power damage, cooldowns, dodge protection and disconnect cleanup. The server is still a development prototype: no login/authentication, durable player profiles, ranked rating, production TLS deployment, anti-cheat, reconnect flow, moderation or load testing. It is not a public live service yet.

## Safety, fairness and IP
- Use original characters, art, names, effects, music and lore.
- Current real-money items are cosmetics only; no paid power advantage or paid random loot.
- Public chat, trading and social features need moderation, reporting and blocking before launch.
- The game should remain playable without purchases.

See [ROADMAP.md](ROADMAP.md) for the remaining milestones.
