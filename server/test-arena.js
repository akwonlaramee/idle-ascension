const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const net = require('node:net');
const WebSocket = require('ws');

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
function connect(url) {
  const ws = new WebSocket(url);
  const messages = [];
  const waiters = [];
  ws.on('message', raw => {
    const message = JSON.parse(raw.toString());
    messages.push(message);
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].test(message)) {
        const waiter = waiters.splice(i, 1)[0];
        clearTimeout(waiter.timer);
        waiter.resolve(message);
      }
    }
  });
  function next(test, timeout = 4000, label = 'arena message') {
    const found = messages.find(test);
    if (found) return Promise.resolve(found);
    return new Promise((resolve, reject) => {
      const waiter = { test, resolve, timer: setTimeout(() => {
        const index = waiters.indexOf(waiter);
        if (index >= 0) waiters.splice(index, 1);
        reject(new Error(`Timed out waiting for ${label}; received: ${messages.map(m => m.type + (m.event ? ':' + m.event : '')).join(', ')}`));
      }, timeout) };
      waiters.push(waiter);
    });
  }
  return { ws, messages, next, send: value => ws.send(JSON.stringify(value)) };
}
async function run() {
  const port = await freePort();
  const server = spawn(process.execPath, ['arena-server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let serverOutput = '';
  server.stdout.on('data', chunk => serverOutput += chunk.toString());
  server.stderr.on('data', chunk => serverOutput += chunk.toString());
  const clients = [];
  try {
    const url = `ws://127.0.0.1:${port}`;
    let ready = false;
    for (let i = 0; i < 40; i++) {
      try {
        const probe = new WebSocket(url);
        await new Promise((resolve, reject) => {
          probe.once('open', resolve);
          probe.once('error', reject);
        });
        probe.close();
        ready = true;
        break;
      } catch { await wait(100); }
    }
    assert.equal(ready, true, `arena server failed to start: ${serverOutput}`);

    const duel = [connect(url), connect(url)];
    clients.push(...duel);
    for (let i = 0; i < duel.length; i++) {
      await duel[i].next(m => m.type === 'hello');
      duel[i].send({ type: 'identify', name: `Duelist ${i}` });
      duel[i].send({ type: 'queue', mode: 'duel' });
    }
    await Promise.all(duel.map(c => c.next(m => m.type === 'match_found')));
    const duelState = await duel[0].next(m => m.type === 'state' && m.state?.players?.length === 2);
    assert.equal(duelState.state.mode, 'duel');
    assert.equal(new Set(duelState.state.players.map(p => p.id)).size, 2);
    assert.ok(Number.isInteger(duelState.state.elapsedSec) && duelState.state.elapsedSec >= 0, 'server state must include a non-negative match timer');
    assert.ok(duelState.state.players.every(p => p.kills === 0 && p.deaths === 0), 'new match players must start with clean KO/death stats');

    // Movement is server-clamped even if a client sends an extreme input.
    duel[0].send({ type: 'action', action: 'move', x: 999, z: -999 });
    await wait(160);
    const bounded = duel[0].messages.filter(m => m.type === 'state').at(-1);
    const moved = bounded.state.players.find(p => p.id === duel[0].messages.find(m => m.type === 'match_found').playerId);
    assert.ok(Math.abs(moved.x) <= 14 && Math.abs(moved.z) <= 14, 'server must clamp arena coordinates');

    // Bring both duelists into sword range, then verify authoritative damage and cooldowns.
    const playerA = duel[0].messages.find(m => m.type === 'match_found').playerId;
    const playerB = duel[1].messages.find(m => m.type === 'match_found').playerId;
    for (let step = 0; step < 5; step++) {
      duel[0].send({ type: 'action', action: 'move', x: 1, z: step < 3 ? 1 : 0 });
      duel[1].send({ type: 'action', action: 'move', x: -1, z: step < 3 ? -1 : 0 });
      await wait(55);
    }
    duel[0].send({ type: 'action', action: 'attack' });
    await duel[1].next(m => m.type === 'combat_event' && m.event === 'hit' && m.targetId === playerB, 7000, 'server-authoritative melee hit');
    await wait(140);
    const hitState = duel[1].messages.filter(m => m.type === 'state').at(-1);
    assert.equal(hitState.state.players.find(p => p.id === playerB).hp, 88, 'a sword hit must deal 12 server-side damage');
    duel[0].send({ type: 'action', action: 'attack' });
    await wait(150);
    const cooldownState = duel[1].messages.filter(m => m.type === 'state').at(-1);
    assert.equal(cooldownState.state.players.find(p => p.id === playerB).hp, 88, 'attack cooldown must prevent immediate repeat damage');
    assert.ok(hitState.state.players.some(p => p.id === playerA));

    // Powers have a stronger hit and their own independent cooldown.
    duel[0].send({ type: 'action', action: 'power' });
    await duel[1].next(m => m.type === 'combat_event' && m.event === 'hit' && m.targetId === playerB && m.power === true, 4000, 'power hit');
    await wait(140);
    const powerState = duel[1].messages.filter(m => m.type === 'state').at(-1);
    assert.equal(powerState.state.players.find(p => p.id === playerB).hp, 60, 'a power hit must deal 28 server-side damage');
    duel[0].send({ type: 'action', action: 'power' });
    await wait(140);
    const powerCooldownState = duel[1].messages.filter(m => m.type === 'state').at(-1);
    assert.equal(powerCooldownState.state.players.find(p => p.id === playerB).hp, 60, 'power cooldown must prevent immediate repeat damage');

    // Dodge grants a short server-side invulnerability window.
    duel[1].send({ type: 'action', action: 'dodge', dx: -1, dz: 0 });
    await duel[1].next(m => m.type === 'combat_event' && m.event === 'dodge' && m.playerId === playerB, 4000, 'dodge event');
    const dodgeState = await duel[1].next(m => m.type === 'state' && m.state?.players?.find(p => p.id === playerB)?.invulnerable === true, 4000, 'dodge invulnerability state');
    assert.ok(dodgeState.state.players.some(p => p.id === playerB && p.invulnerable), 'dodge must grant invulnerability');
    await wait(300);
    duel[0].send({ type: 'action', action: 'attack' });
    await duel[0].next(m => m.type === 'combat_event' && m.event === 'miss', 4000, 'attack blocked during dodge');
    const dodgedState = duel[1].messages.filter(m => m.type === 'state').at(-1);
    assert.equal(dodgedState.state.players.find(p => p.id === playerB).hp, 60, 'an invulnerable dodging player must take no damage');

    duel[1].ws.close();
    await duel[0].next(m => m.type === 'return_to_lobby', 7000, 'disconnect lobby notification');
    duel[0].ws.close();

    const skirmish = Array.from({ length: 6 }, () => connect(url));
    clients.push(...skirmish);
    for (let i = 0; i < skirmish.length; i++) {
      await skirmish[i].next(m => m.type === 'hello');
      skirmish[i].send({ type: 'queue', mode: 'skirmish' });
    }
    await Promise.all(skirmish.map(c => c.next(m => m.type === 'match_found')));
    const teamState = await skirmish[0].next(m => m.type === 'state' && m.state?.players?.length === 6, 7000, 'full 3v3 state');
    assert.equal(teamState.state.mode, 'skirmish');
    assert.equal(teamState.state.players.filter(p => p.team === 0).length, 3);
    assert.equal(teamState.state.players.filter(p => p.team === 1).length, 3);
    // A fresh duel must publish a complete results snapshot when one fighter is eliminated.
    const finals = [connect(url), connect(url)];
    clients.push(...finals);
    for (let i = 0; i < finals.length; i++) {
      await finals[i].next(m => m.type === 'hello');
      finals[i].send({ type: 'identify', name: `Finalist ${i}` });
      finals[i].send({ type: 'queue', mode: 'duel' });
    }
    await Promise.all(finals.map(c => c.next(m => m.type === 'match_found')));
    const finalIds = finals.map(c => c.messages.find(m => m.type === 'match_found').playerId);
    for (let step = 0; step < 6; step++) {
      finals[0].send({ type: 'action', action: 'move', x: 1, z: step < 3 ? 1 : 0 });
      finals[1].send({ type: 'action', action: 'move', x: -1, z: step < 3 ? -1 : 0 });
      await wait(55);
    }
    let matchEnd;
    for (let hit = 0; hit < 9; hit++) {
      finals[0].send({ type: 'action', action: 'attack' });
      if (hit < 8) await finals[1].next(m => m.type === 'combat_event' && m.event === 'hit' && m.targetId === finalIds[1], 3000, 'final duel hit');
      else matchEnd = await finals[0].next(m => m.type === 'match_end', 3000, 'match results snapshot');
      if (hit < 8) await wait(570);
    }
    assert.ok(Array.isArray(matchEnd.players) && matchEnd.players.length === 2, 'match end must include final player results');
    assert.equal(matchEnd.players.find(p => p.id === finalIds[0]).kills, 1, 'winner result must include one KO');
    assert.equal(matchEnd.players.find(p => p.id === finalIds[1]).deaths, 1, 'eliminated result must include one death');
    assert.equal(matchEnd.winnerTeam, 0, 'duel winner team must be reported');
    console.log('Arena integration tests passed: 1v1 matchmaking, bounded movement, disconnect cleanup, 3v3 teams, and final PvP results.');
  } finally {
    for (const client of clients) {
      try { client.ws.close(); } catch {}
    }
    server.kill('SIGTERM');
    await wait(100);
  }
}
run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
