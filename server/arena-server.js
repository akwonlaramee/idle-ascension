const { WebSocketServer } = require('ws');
const crypto = require('node:crypto');
const PORT = Number(process.env.PORT || 8080);
const wss = new WebSocketServer({ port: PORT, maxPayload: 4096 });
const queues = { duel: [], skirmish: [] }, rooms = new Map(), clients = new Map();
const now = () => Date.now();
function send(ws,type,payload={}) { if(ws.readyState===ws.OPEN) ws.send(JSON.stringify({type,...payload})); }
function safeName(v) { return String(v||'Wanderer').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,16)||'Wanderer'; }
function removeFromQueue(ws) { for(const q of Object.values(queues)){const i=q.indexOf(ws);if(i>=0)q.splice(i,1);} }
function publicState(room) { return {id:room.id,mode:room.mode,tick:room.tick,elapsedSec:Math.max(0,Math.floor((now()-room.startedAt)/1000)),players:[...room.players.values()].map(p=>({id:p.id,name:p.name,team:p.team,x:p.x,z:p.z,hp:p.hp,maxHp:p.maxHp,alive:p.alive,kills:p.kills,deaths:p.deaths,invulnerable:p.invulnerableUntil>now()}))}; }
function broadcast(room,type,payload={}) { const packet=JSON.stringify({type,...payload});for(const p of room.players.values())if(p.ws.readyState===p.ws.OPEN)p.ws.send(packet); }
function startRoom(mode,players) {
 const id=crypto.randomUUID(),room={id,mode,tick:0,startedAt:now(),players:new Map(),lastBroadcast:0};
 players.forEach((ws,i)=>{const meta=clients.get(ws),team=mode==='duel'?i:i%2,p={id:meta.id,ws,name:meta.name,team,x:team?5:-5,z:i%2?2:-2,hp:100,maxHp:100,alive:true,kills:0,deaths:0,lastMove:0,lastAttack:0,lastPower:0,lastDodge:0,invulnerableUntil:0};room.players.set(p.id,p);meta.roomId=id;send(ws,'match_found',{roomId:id,mode,playerId:p.id,team,state:publicState(room)});});
 rooms.set(id,room);
}
function matchQueue(mode){const q=queues[mode],needed=mode==='duel'?2:6;while(q.length>=needed){const group=q.splice(0,needed).filter(ws=>ws.readyState===ws.OPEN);if(group.length===needed)startRoom(mode,group);}}
function finishRoom(room,winnerTeam){broadcast(room,'match_end',{winnerTeam,result:'complete'});for(const p of room.players.values()){const m=clients.get(p.ws);if(m)m.roomId=null;send(p.ws,'return_to_lobby');}rooms.delete(room.id);}
function handleAction(ws,msg){
 const meta=clients.get(ws),room=meta&&rooms.get(meta.roomId);if(!room)return send(ws,'error',{message:'You are not in a match.'});
 const p=room.players.get(meta.id);if(!p||!p.alive)return;const t=now();
 if(msg.action==='move'){if(t-p.lastMove<45)return;p.lastMove=t;const x=Number(msg.x),z=Number(msg.z);if(!Number.isFinite(x)||!Number.isFinite(z))return;p.x=Math.max(-14,Math.min(14,p.x+Math.max(-1,Math.min(1,x))*.9));p.z=Math.max(-14,Math.min(14,p.z+Math.max(-1,Math.min(1,z))*.9));return;}
 if(msg.action==='dodge'){if(t-p.lastDodge<1800)return;p.lastDodge=t;p.invulnerableUntil=t+650;p.x=Math.max(-14,Math.min(14,p.x+Math.max(-1,Math.min(1,Number(msg.dx)||0))*2.2));p.z=Math.max(-14,Math.min(14,p.z+Math.max(-1,Math.min(1,Number(msg.dz)||0))*2.2));return broadcast(room,'combat_event',{event:'dodge',playerId:p.id});}
 if(msg.action==='attack'||msg.action==='power'){const power=msg.action==='power',cooldown=power?7000:550,last=power?p.lastPower:p.lastAttack;if(t-last<cooldown)return;if(power)p.lastPower=t;else p.lastAttack=t;const range=power?4.8:2.8,damage=power?28:12,candidates=[...room.players.values()].filter(v=>v.alive&&v.team!==p.team&&v.invulnerableUntil<=t&&Math.hypot(v.x-p.x,v.z-p.z)<=range).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)),target=candidates[0];if(!target)return send(ws,'combat_event',{event:'miss',action:msg.action});target.hp=Math.max(0,target.hp-damage);if(!target.hp){target.alive=false;target.deaths++;p.kills++;}broadcast(room,'combat_event',{event:'hit',attackerId:p.id,targetId:target.id,damage,power,targetHp:target.hp,targetMaxHp:target.maxHp,eliminated:!target.alive,attackerKills:p.kills,targetDeaths:target.deaths});broadcast(room,'state',{state:publicState(room)});const teams=new Set([...room.players.values()].filter(v=>v.alive).map(v=>v.team));if(teams.size<=1)finishRoom(room,teams.size?[...teams][0]:null);}
}
wss.on('connection',ws=>{const meta={id:crypto.randomUUID(),name:'Wanderer',roomId:null};clients.set(ws,meta);send(ws,'hello',{playerId:meta.id,protocol:1,modes:['duel','skirmish']});ws.on('message',raw=>{let msg;try{msg=JSON.parse(raw.toString())}catch{return send(ws,'error',{message:'Invalid packet.'})}if(!msg||typeof msg.type!=='string')return;if(msg.type==='identify'){meta.name=safeName(msg.name);return send(ws,'identified',{name:meta.name});}if(msg.type==='queue'){if(meta.roomId)return send(ws,'error',{message:'Already in a match.'});const mode=msg.mode==='skirmish'?'skirmish':'duel';removeFromQueue(ws);queues[mode].push(ws);send(ws,'queued',{mode,position:queues[mode].length});matchQueue(mode);return;}if(msg.type==='leave_queue'){removeFromQueue(ws);return send(ws,'queue_left');}if(msg.type==='action')return handleAction(ws,msg);});ws.on('close',()=>{removeFromQueue(ws);const room=meta.roomId&&rooms.get(meta.roomId);if(room){room.players.delete(meta.id);if(room.players.size<(room.mode==='duel'?2:6))finishRoom(room,null);}clients.delete(ws);});});
setInterval(()=>{for(const room of rooms.values()){room.tick++;if(now()-room.lastBroadcast>=100){room.lastBroadcast=now();broadcast(room,'state',{state:publicState(room)});}}},50);
console.log(`Dark Realms arena prototype listening on :${PORT}`);
