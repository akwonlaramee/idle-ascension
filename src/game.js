import * as THREE from 'three';

const $ = id => document.getElementById(id);
const realms = [
  ['The Ashen Wilds',0x263d35,0x7eaa87,'Ashen Sentinel'],
  ['Frostveil Reach',0x243c55,0x9bd8f4,'Glacier Wyrm'],
  ['Emberfall',0x482a25,0xf18b51,'Cinder Tyrant'],
  ['The Sunken Crown',0x153c48,0x55c6bd,'Drowned Regent'],
  ['Thorn Cathedral',0x342b48,0xb995d6,'Thorn Matriarch'],
  ['Stormbreak Peaks',0x34445b,0xa9c9ee,'Tempest Colossus'],
  ['Hollow Sands',0x59452e,0xe0bc78,'Sand Reaper'],
  ['Moonshadow Vale',0x25294c,0xb4a4f2,'Lunar Stalker'],
  ['Iron Dominion',0x393c43,0xd1b47e,'Iron Dreadnought'],
  ['The Rift Eternal',0x3c2148,0xe2a1ff,'Void Sovereign']
];
const powers = [
  ['riftflame','Riftflame','Explosive violet flame',0xff704c,1.7],
  ['stormcall','Stormcall','A focused thunder strike',0x72dfff,1.5],
  ['glacier','Glacier Burst','A freezing shockwave',0x9bdcff,1.35],
  ['gravity','Gravitas','Crush a foe with gravity',0xb08cff,2],
  ['astral','Astral Step','A piercing star strike',0xffdf9b,2.2],
  ['bloom','Verdant Oath','Life-force burst and healing',0x70e2a1,1.2],
  ['magma','Magma Core','A molten area eruption',0xff8748,1.8],
  ['echo','Echo Rift','A spectral repeat strike',0x92a6ff,1.65],
  ['void','Void Brand','A finishing rupture',0xc18aff,2.4]
];
const SAVE='idle-ascension-dark-realms-v2';
const base={level:1,xp:0,gold:250,gems:5,hp:100,maxHp:100,damage:14,realm:0,unlocked:0,kills:0,potions:2,power:'riftflame',masteries:{},last:Date.now()};
let data;try{data={...base,...JSON.parse(localStorage.getItem(SAVE)||'{}')};data.masteries={...base.masteries,...data.masteries};}catch{data={...base};}
const save=()=>{data.last=Date.now();localStorage.setItem(SAVE,JSON.stringify(data));};
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;$('game').append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,150);
scene.background=new THREE.Color(realms[0][1]);scene.fog=new THREE.FogExp2(realms[0][1],.025);
scene.add(new THREE.HemisphereLight(0xc5d8ff,0x29202b,1.5));
const sun=new THREE.DirectionalLight(0xffd6a0,2.2);sun.position.set(-6,12,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const mat=(c,r=.75,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(180,180),mat(realms[0][1]));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const world=new THREE.Group();scene.add(world);
function buildWorld(){world.clear();const [name,bg,accent]=realms[data.realm];scene.background.setHex(bg);scene.fog.color.setHex(bg);floor.material.color.setHex(bg);for(let i=0;i<12;i++){const a=i/12*Math.PI*2,p=new THREE.Mesh(new THREE.CylinderGeometry(.35,.5,1.7+(i%3)*.55,7),mat(0x62635f));p.position.set(Math.cos(a)*6,1,Math.sin(a)*6);p.castShadow=true;world.add(p);}for(let i=0;i<50;i++){const a=Math.random()*Math.PI*2,r=9+Math.random()*28,o=new THREE.Mesh(new THREE.DodecahedronGeometry(.4+Math.random(),0),mat(accent));o.position.set(Math.cos(a)*r,.5+Math.random()*1.5,Math.sin(a)*r);o.scale.y=1+Math.random()*2;o.castShadow=true;world.add(o);}}
const hero=new THREE.Group();scene.add(hero);
function part(parent,g,m,x,y,z){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o;}
const robe=mat(0x344e72,.55,.2),skin=mat(0xd8ad8c),gold=mat(0xd3a45e,.3,.7);
part(hero,new THREE.CapsuleGeometry(.38,.75,5,9),robe,0,1.1,0);part(hero,new THREE.SphereGeometry(.29,16,12),skin,0,1.83,0);part(hero,new THREE.ConeGeometry(.33,.5,8),gold,0,2.18,0).rotation.z=Math.PI;
const cape=part(hero,new THREE.BoxGeometry(.65,.9,.12),mat(0x251d32),0,1.1,-.34);cape.rotation.x=-.12;
const blade=part(hero,new THREE.BoxGeometry(.1,1.15,.055),mat(0xb9d6df,.25,.8),.48,1.78,.05);
let enemy=null,enemyHp=0,enemyMax=0,boss=false,enemyCD=1,attackCD=0,powerCD=0,healCD=0,dashCD=0,novaCD=0,spawnCD=0,camYaw=0,camPitch=.24,keys={},move={x:0,z:0},drag=null;
const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').classList.remove('show'),1800);}
function refresh(){ $('gold').textContent=data.gold;$('gems').textContent=data.gems;$('playername').textContent='WANDERER · LV '+data.level;$('levelxp').textContent=data.xp+' / '+data.level*100+' XP';$('hpbar').style.width=(100*data.hp/data.maxHp)+'%';$('hptext').textContent=Math.ceil(data.hp)+' / '+data.maxHp;$('xpbar').style.width=(100*data.xp/(data.level*100))+'%';$('realmname').textContent=realms[data.realm][0].toUpperCase();$('kills').textContent=data.kills+' defeats';}
function spawn(b=false){if(enemy)scene.remove(enemy);boss=b;enemyHp=enemyMax=b?230+data.realm*85:45+data.realm*24;enemyCD=1.2;enemy=new THREE.Group();const s=b?1.45:.82,m=mat(b?0x573f75:0x8a3942,.6,.2);part(enemy,new THREE.CapsuleGeometry(.42*s,.72*s,5,8),m,0,.85*s,0);part(enemy,new THREE.SphereGeometry(.32*s,14,10),mat(0xd7a18d),0,1.55*s,0);for(const side of [-1,1])part(enemy,new THREE.ConeGeometry(.13*s,.6*s,6),gold,side*.23*s,1.92*s,0).rotation.z=side*-.35;enemy.position.copy(hero.position).add(v(5,0,-5));scene.add(enemy);$('enemyhud').style.display='block';$('enemyname').textContent=b?realms[data.realm][3].toUpperCase():'RIFTBOUND HUSK';enemyUI();}
function enemyUI(){$('enemybar').style.width=Math.max(0,enemyHp/enemyMax*100)+'%';}
function gainXP(n){data.xp+=n;while(data.xp>=data.level*100){data.xp-=data.level*100;data.level++;data.maxHp+=12;data.hp=data.maxHp;data.damage+=3;toast('LEVEL UP · '+data.level);}}
function defeat(){const wasBoss=boss;scene.remove(enemy);enemy=null;$('enemyhud').style.display='none';data.kills++;const g=wasBoss?150+data.realm*50:18+data.realm*6;data.gold+=g;gainXP(wasBoss?100+data.realm*30:25+data.realm*7);if(wasBoss){data.unlocked=Math.max(data.unlocked,Math.min(9,data.realm+1));data.gems+=5;toast('GUARDIAN DEFEATED · REALM UNSEALED');}else if(Math.random()<.12){data.gems++;toast('RIFT SHARD FOUND');}save();refresh();spawnCD=wasBoss?3:1.5;}
function hit(d){if(!enemy)return;enemyHp-=d;enemy.scale.setScalar(enemyHp/enemyMax<=.5&&boss?1.12:1);enemyUI();if(enemyHp<=0)defeat();}
function attack(){if(attackCD>0)return;attackCD=.38;blade.rotation.z=1;setTimeout(()=>blade.rotation.z=0,130);if(enemy&&hero.position.distanceTo(enemy.position)<3.2){hit(data.damage);toast('STRIKE · '+data.damage+' DAMAGE');}}
function usePower(){if(powerCD>0)return;powerCD=7;const p=powers.find(x=>x[0]===data.power)||powers[0],rank=data.masteries[p[0]]||0,d=Math.round(data.damage*p[4]*(1+rank*.025));if(enemy&&hero.position.distanceTo(enemy.position)<6){hit(d);data.masteries[p[0]]=rank+1;if(p[0]==='bloom')data.hp=Math.min(data.maxHp,data.hp+18);toast(p[1].toUpperCase()+' · '+d+' DAMAGE');}else toast(p[1]+' · NO TARGET');save();refresh();}
function useHeal(){if(healCD>0||data.hp>=data.maxHp)return;healCD=8;data.hp=Math.min(data.maxHp,data.hp+35);refresh();toast('VITALITY RESTORED');save();}
function useDash(){if(dashCD>0)return;dashCD=2;hero.position.x+=Math.sin(hero.rotation.y)*2.5;hero.position.z+=Math.cos(hero.rotation.y)*2.5;}
function useNova(){if(novaCD>0)return;novaCD=5;if(enemy&&hero.position.distanceTo(enemy.position)<5)hit(data.damage*1.5);toast('ARC NOVA');}
function openPanel(type){const body=$('panelbody');let title='';if(type==='powers'){title='AWAKENED DISCIPLINES';body.innerHTML='<p>Nine original powers. Master them in combat and equip one before battle.</p><div class="cards">'+powers.map(p=>'<div class="item"><h3>'+p[1]+'</h3><p>'+p[2]+'</p><div class="meta">MASTERY '+(data.masteries[p[0]]||0)+(data.power===p[0]?' · EQUIPPED':'')+'</div><button data-power="'+p[0]+'">'+(data.power===p[0]?'EQUIPPED':'EQUIP')+'</button></div>').join('')+'</div>';}else if(type==='worlds'){title='TEN REALMS';body.innerHTML='<div class="cards">'+realms.map((r,i)=>'<div class="item"><h3>'+r[0]+'</h3><p>Guardian: '+r[3]+'</p><div class="meta">'+(i<=data.unlocked?'UNSEALED':'LOCKED')+'</div><button data-realm="'+i+'" '+(i>data.unlocked?'disabled':'')+'>ENTER REALM</button></div>').join('')+'</div>';}else if(type==='inventory'){title='ARSENAL';body.innerHTML='<div class="item"><h3>Wayfarer Blade</h3><p>Your current weapon. Defeat guardians to earn stronger gear.</p><div class="meta">ATTACK '+data.damage+'</div></div>';}else if(type==='quests'){title='QUESTS';body.innerHTML='<div class="item"><h3>Rift Hunter</h3><p>Defeat enemies and guardians to earn gold and experience.</p><div class="meta">'+data.kills+' DEFEATS</div></div>';}else if(type==='shop'){title='WAYSTONE MERCHANT';body.innerHTML='<div class="item"><h3>Healing Potion</h3><p>Restore vitality in battle.</p><div class="meta">45 GOLD</div><button data-buy="potion">BUY POTION</button></div>';}else{title='CHARACTER';body.innerHTML='<div class="item"><h3>Wanderer · Level '+data.level+'</h3><p>Defeats: '+data.kills+' · Realms: '+(data.unlocked+1)+'/10</p><div class="meta">'+data.damage+' ATTACK · '+data.maxHp+' VITALITY</div></div>';}
$('paneltitle').textContent=title;body.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(b.dataset.power){data.power=b.dataset.power;save();openPanel('powers');}if(b.dataset.realm!==undefined&&+b.dataset.realm<=data.unlocked){data.realm=+b.dataset.realm;buildWorld();spawn();save();refresh();openPanel('worlds');}if(b.dataset.buy==='potion'&&data.gold>=45){data.gold-=45;data.potions++;save();refresh();openPanel('shop');}});$('panel').classList.add('show');}
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>openPanel(b.dataset.panel));$('closepanel').onclick=()=>$('panel').classList.remove('show');$('panel').onclick=e=>{if(e.target===$('panel'))$('panel').classList.remove('show')};
$('attack').onclick=attack;$('power').onclick=usePower;$('heal').onclick=useHeal;$('dash').onclick=useDash;$('nova').onclick=useNova;
window.addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.code==='Space'){e.preventDefault();attack();}if(e.key.toLowerCase()==='q')useHeal();if(e.key.toLowerCase()==='e')useNova();if(e.key.toLowerCase()==='r')usePower();if(e.key==='Shift')useDash();if(e.key==='Escape')$('panel').classList.remove('show');});
window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==2)return;drag={x:e.clientX,y:e.clientY,id:e.pointerId};renderer.domElement.setPointerCapture(e.pointerId);});renderer.domElement.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;camYaw-=(e.clientX-drag.x)*.006;camPitch=THREE.MathUtils.clamp(camPitch+(e.clientY-drag.y)*.003,-.05,.65);drag.x=e.clientX;drag.y=e.clientY;});renderer.domElement.addEventListener('pointerup',()=>drag=null);renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
const pad=$('mobilepad'),stick=$('stick');let padId=null;pad.onpointerdown=e=>{padId=e.pointerId;pad.setPointerCapture(e.pointerId);padMove(e);};pad.onpointermove=e=>{if(e.pointerId===padId)padMove(e);};function padMove(e){const r=pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,l=Math.min(35,Math.hypot(dx,dy)),a=Math.atan2(dy,dx);stick.style.left=33+Math.cos(a)*l+'px';stick.style.top=33+Math.sin(a)*l+'px';move.x=Math.cos(a)*l/35;move.z=Math.sin(a)*l/35;}function padEnd(){padId=null;stick.style.left='33px';stick.style.top='33px';move.x=move.z=0;}pad.onpointerup=padEnd;pad.onpointercancel=padEnd;
function update(dt){attackCD=Math.max(0,attackCD-dt);powerCD=Math.max(0,powerCD-dt);healCD=Math.max(0,healCD-dt);dashCD=Math.max(0,dashCD-dt);novaCD=Math.max(0,novaCD-dt);let x=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),z=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);if(Math.abs(move.x)+Math.abs(move.z)>.05){x=move.x;z=move.z;}const len=Math.hypot(x,z)||1;x/=len;z/=len;const dx=x*Math.cos(camYaw)+z*Math.sin(camYaw),dz=-x*Math.sin(camYaw)+z*Math.cos(camYaw);if(Math.abs(dx)+Math.abs(dz)>.01){hero.position.x+=dx*dt*5.2;hero.position.z+=dz*dt*5.2;hero.rotation.y=Math.atan2(dx,dz);}hero.position.x=THREE.MathUtils.clamp(hero.position.x,-48,48);hero.position.z=THREE.MathUtils.clamp(hero.position.z,-48,48);if(enemy){const d=enemy.position.distanceTo(hero.position),toward=hero.position.clone().sub(enemy.position);toward.y=0;if(d>2.2){toward.normalize();enemy.position.addScaledVector(toward,dt*(boss?1.25:1.7));enemy.rotation.y=Math.atan2(toward.x,toward.z);}else{enemyCD-=dt;if(enemyCD<=0){enemyCD=boss?1.45:1.8;const dmg=boss?16:8;data.hp=Math.max(0,data.hp-dmg);if(data.hp<=0){data.hp=Math.ceil(data.maxHp*.6);hero.position.set(0,0,0);data.gold=Math.max(0,data.gold-20);toast('YOU FELL · RETURNED TO WAYSTONE');}refresh();save();}}}else{spawnCD-=dt;if(spawnCD<=0)spawn(false);}const target=v(hero.position.x+Math.sin(camYaw)*8*Math.cos(camPitch),hero.position.y+3.2+8*Math.sin(camPitch),hero.position.z+Math.cos(camYaw)*8*Math.cos(camPitch));camera.position.lerp(target,1-Math.pow(.001,dt));camera.lookAt(hero.position.x,hero.position.y+1.15,hero.position.z);}
let prev=performance.now();function loop(now){requestAnimationFrame(loop);const dt=Math.min(.04,(now-prev)/1000);prev=now;update(dt);renderer.render(scene,camera);}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));}window.addEventListener('resize',resize);
$('begin').onclick=()=>{$('start').style.display='none';buildWorld();spawn();refresh();requestAnimationFrame(loop);toast('THE WILDS AWAIT, WANDERER');};
const away=Math.min(8*3600000,Math.max(0,Date.now()-data.last));if(away>120000)data.gold+=Math.floor(away/60000*(1.5+data.level*.2));refresh();save();if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
