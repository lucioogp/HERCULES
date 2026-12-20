/* HERCULES · Temporizador de WODs (AMRAP, EMOM, For Time, intervalos, Tabata) con sonidos */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const fmt=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+pad(s%60)};
const PREP=10;

/* ---------- lectura del formato de un bloque ---------- */
function parse(block){
  const f=((block.format||'')+' '+(block.title||'')).toLowerCase().replace(/′|'/g,"'").replace(/″|"/g,'"');
  const items=block.items||[];const det=items.map(i=>(i.detail||'')).join(' | ').toLowerCase().replace(/′/g,"'");
  const title=block.title||'WOD';let m;
  if(/tabata/.test(f))return{type:'tabata',rounds:8,work:20,rest:10,title};
  if((m=f.match(/(\d+)\s*[×x]\s*\(?\s*(\d+)'[^()]*?\/\s*(\d+)'\s*descanso/))||(m=f.match(/(\d+)\s*[×x]\s*(\d+)'[^\d]*?(\d+)'\s*descanso/)))
    return{type:'intervals',rounds:+m[1],work:+m[2]*60,rest:+m[3]*60,title,stations:items.filter(i=>!/descanso/i.test(i.name)).map(i=>i.name+(i.detail?' · '+i.detail:''))};
  if((m=f.match(/emom\s*(\d+)/))||(m=det.match(/emom\s*(\d+)/))){const total=+m[1];
    let st=items.filter(i=>/^min(uto)?s?\s*\d|impares|pares/i.test(i.name)).map(i=>i.name.replace(/^(min(uto)?s?\s*(\d+|impares|pares)\s*·\s*)/i,'')+(i.detail?' · '+i.detail:''));
    if(!st.length&&/emom/.test(det)){const it=items.find(i=>/emom/i.test(i.detail||''));st=it?[it.name+' · '+String(it.detail).replace(/emom\s*\d+′?'?\s*/i,'').replace(/^·\s*/,'')]:[]}
    return{type:'emom',rounds:total,work:60,title,stations:st}}
  if((m=f.match(/amrap\s*(\d+)/)))return{type:'amrap',work:+m[1]*60,title,counter:true};
  if(/por tiempo|for time/.test(f)||block.resultType==='time'){m=f.match(/cap\s*(\d+)/);return{type:'fortime',cap:m?+m[1]*60:(+block.minutes||0)*60||null,title,counter:/rondas/.test(f)}}
  if((m=f.match(/^\s*(\d+)'/)))return{type:'down',work:+m[1]*60,title,counter:block.resultType==='rounds'};
  return{type:'down',work:(+block.minutes||10)*60,title}}

/* ---------- línea de tiempo ---------- */
function phases(c){const P=[{k:'prep',d:PREP,l:'Prepárate'}];
  if(c.type==='amrap'||c.type==='down')P.push({k:'work',d:c.work,l:c.type==='amrap'?'AMRAP':'Tiempo'});
  else if(c.type==='fortime')P.push({k:'up',d:c.cap||5940,l:'Por tiempo'});
  else if(c.type==='emom')for(let i=0;i<c.rounds;i++){const st=c.stations&&c.stations.length?c.stations[i%c.stations.length]:'';P.push({k:'work',d:c.work,l:`Minuto ${i+1} de ${c.rounds}`,st,r:i+1})}
  else{for(let i=0;i<c.rounds;i++){P.push({k:'work',d:c.work,l:`Ronda ${i+1} de ${c.rounds}`,st:c.stations&&c.stations.join(' · '),r:i+1});if(i<c.rounds-1&&c.rest)P.push({k:'rest',d:c.rest,l:'Descanso',st:`Siguiente: ronda ${i+2}`})}}
  let t=0;for(const p of P){p.t0=t;t+=p.d}return P}

/* ---------- sonido ---------- */
let ac=null;
function unlock(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();const b=ac.createBuffer(1,1,22050),s=ac.createBufferSource();s.buffer=b;s.connect(ac.destination);s.start(0)}catch(e){}}
function tone(freq,dur,vol,when){try{if(!ac||S.muted)return;const t=ac.currentTime+(when||0),o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=freq;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol||.18,t+.01);g.gain.setValueAtTime(vol||.18,t+dur-.03);g.gain.linearRampToValueAtTime(0,t+dur);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+dur+.02)}catch(e){}}
const SND={tick:()=>tone(660,.12),go:()=>tone(1100,.5,.22),rest:()=>{tone(520,.25);tone(440,.35,.18,.28)},ten:()=>{tone(880,.1);tone(880,.1,.18,.15)},
  minute:()=>tone(990,.35,.2),half:()=>tone(770,.2),end:()=>{tone(1100,.3,.24);tone(1100,.3,.24,.4);tone(1320,.7,.26,.8)}};
function vib(p){try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}}

/* ---------- estado ---------- */
const S={cfg:null,P:null,run:false,t0:0,acc:0,raf:0,int:0,fired:{},rounds:0,done:false,onResult:null,muted:false,wl:null,setup:false};
const now=()=>S.acc+(S.run?(performance.now()-S.t0)/1000:0);
function cur(){const t=now();const P=S.P;for(let i=0;i<P.length;i++)if(t<P[i].t0+P[i].d)return{i,p:P[i],t,inP:t-P[i].t0};const L=P[P.length-1];return{i:P.length-1,p:L,t,inP:L.d,over:true}}
async function wake(on){try{if(on&&'wakeLock' in navigator&&!S.wl){S.wl=await navigator.wakeLock.request('screen');S.wl.addEventListener?.('release',()=>{S.wl=null})}else if(!on&&S.wl){await S.wl.release();S.wl=null}}catch(e){}}

function sounds(c){const {i,p,inP,over}=c;const left=p.d-inP;const key=(k)=>{const id=i+':'+k;if(S.fired[id])return false;S.fired[id]=1;return true};
  if(over){if(key('end')){SND.end();vib([300,100,300,100,600]);finishRun()}return}
  const nxt=S.P[i+1];
  if(left<=3.05&&left>0){const n=Math.ceil(left);if(key('c'+n)){(nxt||p.k==='prep')?SND.tick():SND.tick()}}
  if(inP<0.25&&i>0&&key('start')){if(p.k==='rest'){SND.rest();vib(200)}else if(S.cfg.type==='emom'&&p.r>1){SND.minute();vib(150)}else{SND.go();vib(400)}}
  if((p.k==='work'||p.k==='up')&&p.d>=60&&S.cfg.type!=='emom'&&S.cfg.type!=='intervals'){if(left<=10.05&&left>9&&key('ten'))SND.ten();if(Math.abs(inP-p.d/2)<.3&&p.d>=240&&key('half'))SND.half()}}

function finishRun(){S.acc=now();S.run=false;S.done=true;cancelAnimationFrame(S.raf);clearInterval(S.int);wake(false);draw()}
function upd(c){const r=document.getElementById('htimer');const P=S.P;const {p,inP,t}=c;const total=P[P.length-1].t0+P[P.length-1].d;
  const big=p.k==='prep'?String(Math.ceil(p.d-inP)):p.k==='up'?fmt(inP):fmt(p.d-inP);const e=r&&r.querySelector('.ht-big');if(e&&e.textContent!==big)e.textContent=big;
  const bar=r&&r.querySelector('.ht-bar i');if(bar)bar.style.width=Math.max(0,Math.min(1,(t-PREP)/(total-PREP)))*100+'%'}
function loop(){if(!S.run)return;const c=cur();sounds(c);if(!S.run)return;if(c.i!==S.lastI)draw(c);else upd(c);S.raf=requestAnimationFrame(loop)}
function start(){unlock();if(S.done)reset();if(S.run)return;S.run=true;S.t0=performance.now();clearInterval(S.int);S.int=setInterval(()=>{if(S.run){const c=cur();sounds(c)}},200);wake(true);S.raf=requestAnimationFrame(loop);draw()}
function pause(){if(!S.run)return;S.acc=now();S.run=false;cancelAnimationFrame(S.raf);clearInterval(S.int);wake(false);draw()}
function reset(){pause();S.acc=0;S.fired={};S.rounds=0;S.done=false;draw()}

/* ---------- interfaz ---------- */
const TYPES=[['amrap','AMRAP'],['emom','EMOM'],['fortime','For Time'],['intervals','Intervalos'],['tabata','Tabata']];
function root(){let r=document.getElementById('htimer');if(!r){r=document.createElement('div');r.id='htimer';r.setAttribute('role','dialog');r.setAttribute('aria-modal','true');r.setAttribute('aria-label','Temporizador');document.body.appendChild(r);r.addEventListener('click',onClick);r.addEventListener('input',onInput)}return r}
function label(c){return c.type==='amrap'?`AMRAP ${c.work/60}′`:c.type==='emom'?`EMOM ${c.rounds}′`:c.type==='fortime'?`For Time${c.cap?' · cap '+c.cap/60+'′':''}`:c.type==='intervals'?`${c.rounds} × ${fmt(c.work)} / ${fmt(c.rest)}`:c.type==='tabata'?'Tabata 8 × 20″/10″':`${c.work/60}′`}
function draw(c){const r=document.getElementById('htimer');if(!r||!S.cfg)return;
  if(S.setup){r.innerHTML=setupHTML();return}
  c=c||cur();S.lastI=c.i;const {p,inP,t}=c;const P=S.P;const total=P[P.length-1].t0+P[P.length-1].d;
  const up=p.k==='up';const big=p.k==='prep'?Math.ceil(p.d-inP):up?fmt(inP):fmt(p.d-inP);
  const done=S.done;const pr=done?1:Math.min(1,(t-PREP)/(total-PREP));
  r.className='ht '+(done?'k-done':'k-'+p.k);
  r.innerHTML=`<div class="ht-top"><button class="ht-x" data-t="close" aria-label="Cerrar temporizador">✕</button><div class="ht-ttl"><span>${esc(S.cfg.title||'')}</span><b>${esc(label(S.cfg))}</b></div><button class="ht-x" data-t="mute" aria-label="${S.muted?'Activar sonido':'Silenciar'}">${S.muted?'🔇':'🔊'}</button></div>
  <div class="ht-mid"><div class="ht-ph">${done?'¡Terminado!':esc(p.l)}</div><div class="ht-big${!done&&p.k==='prep'?' prep':''}" aria-live="off">${done?(S.cfg.type==='fortime'?fmt(S.final||0):'0:00'):big}</div>
  ${!done&&p.st?`<div class="ht-st">${esc(p.st)}</div>`:''}${!done&&P[c.i+1]&&P[c.i+1].k!=='prep'&&S.cfg.type==='emom'&&P[c.i+1].st?`<div class="ht-nx">Siguiente: ${esc(P[c.i+1].st)}</div>`:''}
  ${S.cfg.counter||S.cfg.type==='amrap'||S.cfg.type==='fortime'?`<div class="ht-cnt"><button data-t="rm" aria-label="Quitar ronda">−</button><div><b>${S.rounds}</b><span>rondas</span></div><button data-t="add" aria-label="Sumar ronda">+</button></div>`:''}</div>
  <div class="ht-bar"><i style="width:${Math.max(0,pr)*100}%"></i></div>
  <div class="ht-btns">${done?`<button class="ht-b ghost" data-t="reset">Repetir</button>${S.onResult?`<button class="ht-b" data-t="save">Apuntar resultado</button>`:`<button class="ht-b" data-t="close">Cerrar</button>`}`
   :`<button class="ht-b ghost" data-t="reset">Reiniciar</button><button class="ht-b" data-t="${S.run?'pause':'start'}">${S.run?'Pausa':(S.acc?'Seguir':'Empezar')}</button>${S.acc||S.run?`<button class="ht-b ghost" data-t="stop">${S.cfg.type==='fortime'?'¡Hecho!':'Terminar'}</button>`:`<button class="ht-b ghost" data-t="setup">Ajustar</button>`}`}</div>`}
function setupHTML(){const c=S.cfg;const n=(k,l,v,u)=>`<label class="ht-f"><span>${l}</span><input inputmode="numeric" data-k="${k}" value="${v}"><small>${u}</small></label>`;
  let f='';if(c.type==='amrap')f=n('work','Duración',c.work/60,'min');
  else if(c.type==='emom')f=n('rounds','Minutos',c.rounds,'min')+n('work','Cada',c.work,'seg');
  else if(c.type==='fortime')f=n('cap','Time cap',c.cap?c.cap/60:'', 'min');
  else if(c.type==='intervals')f=n('rounds','Rondas',c.rounds,'')+n('work','Trabajo',c.work,'seg')+n('rest','Descanso',c.rest,'seg');
  else if(c.type==='tabata')f=n('rounds','Rondas',c.rounds,'')+n('work','Trabajo',c.work,'seg')+n('rest','Descanso',c.rest,'seg');
  return`<div class="ht-top"><button class="ht-x" data-t="close" aria-label="Cerrar">✕</button><div class="ht-ttl"><span>Temporizador</span><b>${esc(c.title||'Libre')}</b></div><span style="width:44px"></span></div>
  <div class="ht-set"><div class="ht-types" role="group" aria-label="Tipo">${TYPES.map(([k,l])=>`<button data-t="type" data-v="${k}" aria-pressed="${c.type===k}" class="${c.type===k?'on':''}">${l}</button>`).join('')}</div><div class="ht-fs">${f}</div>
  <p class="ht-help">${{amrap:'Tantas rondas como puedas. Pita a mitad y en los últimos 10″.',emom:'Pita al empezar cada minuto. Si el WOD tiene estaciones, te dice cuál toca.',fortime:'Cuenta hacia arriba hasta que pulses «¡Hecho!» o llegue el time cap.',intervals:'Trabajo y descanso alternos, con aviso 3-2-1 antes de cada cambio.',tabata:'8 rondas de 20″ de trabajo y 10″ de descanso.'}[c.type]||''}</p></div>
  <div class="ht-btns"><button class="ht-b" data-t="go">Listo</button></div>`}
function onInput(e){const k=e.target.dataset.k;if(!k)return;const v=Math.max(0,parseInt(e.target.value,10)||0);const c=S.cfg;
  if(k==='work')c.work=c.type==='amrap'?v*60:v;else if(k==='cap')c.cap=v?v*60:null;else c[k]=v}
function onClick(e){const b=e.target.closest('[data-t]');if(!b)return;const t=b.dataset.t;
  if(t==='close'){close();return}
  if(t==='mute'){S.muted=!S.muted;draw();return}
  if(t==='start'){start();return}if(t==='pause'){pause();return}if(t==='reset'){reset();return}
  if(t==='stop'){S.final=Math.max(0,now()-PREP);S.fired[(S.P.length-1)+':end']=1;SND.end();finishRun();return}
  if(t==='add'){S.rounds++;tone(1200,.06,.12);draw();return}if(t==='rm'){S.rounds=Math.max(0,S.rounds-1);draw();return}
  if(t==='setup'){S.setup=true;draw();return}
  if(t==='type'){const v=b.dataset.v;const D={amrap:{work:720},emom:{rounds:10,work:60},fortime:{cap:600},intervals:{rounds:4,work:180,rest:60},tabata:{rounds:8,work:20,rest:10}}[v];S.cfg={...S.cfg,type:v,...D,stations:v==='emom'||v==='intervals'?S.cfg.stations:null,counter:v==='amrap'||v==='fortime'};draw();return}
  if(t==='go'){if(S.cfg.type==='fortime'&&!S.cfg.cap)S.cfg.cap=null;if(!((S.cfg.work||S.cfg.cap||S.cfg.type==='fortime')&&(S.cfg.type!=='emom'&&S.cfg.type!=='intervals'&&S.cfg.type!=='tabata'||S.cfg.rounds>0)))return;S.setup=false;S.P=phases(S.cfg);reset();return}
  if(t==='save'){const c=S.cfg;let res=null;if(c.type==='fortime'){if(S.final!=null&&S.final<(c.cap||1e9)-0.5)res=fmt(S.final);else res=(S.rounds?S.rounds+' rondas':'')||null}
    else if(c.type==='amrap'||c.counter)res=S.rounds+'+';
    const cb=S.onResult;close();if(cb)cb(res,c);return}}
function onKey(e){if(!S.cfg)return;if(e.key==='Escape')close();if(e.key===' '&&!S.setup&&e.target.tagName!=='INPUT'&&e.target.tagName!=='BUTTON'){e.preventDefault();S.run?pause():start()}}
function open(cfg,opts){opts=opts||{};S.cfg={...cfg};S.onResult=opts.onResult||null;S.setup=!!opts.setup;S.final=null;S.P=phases(S.cfg);S.acc=0;S.run=false;S.fired={};S.rounds=0;S.done=false;
  const r=root();r.hidden=false;document.documentElement.classList.add('ht-open');document.addEventListener('keydown',onKey);draw();setTimeout(()=>r.querySelector('[data-t=start],[data-t=go]')?.focus(),30)}
function close(){pause();const r=document.getElementById('htimer');if(r){r.hidden=true;r.innerHTML=''}document.documentElement.classList.remove('ht-open');document.removeEventListener('keydown',onKey);S.cfg=null}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.run)wake(true)});

const css=`#htimer{position:fixed;inset:0;z-index:50;background:#141312;color:#f2efe8;display:flex;flex-direction:column;padding:max(14px,env(safe-area-inset-top)) 18px max(18px,env(safe-area-inset-bottom));transition:background .25s}
#htimer[hidden]{display:none}html.ht-open,html.ht-open body{overflow:hidden}
#htimer.k-rest{background:#1d2b22}#htimer.k-prep{background:#26211a}#htimer.k-done{background:#3a0f0c}
.ht-top{display:flex;align-items:center;justify-content:space-between;gap:10px}.ht-ttl{text-align:center;min-width:0}.ht-ttl span{display:block;font-size:13px;color:#b5b0a6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ht-ttl b{font-size:17px;font-stretch:112%;font-weight:850}
.ht-x{width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:inherit;font-size:18px;flex:none}
.ht-mid{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;min-height:0}
.ht-ph{font-size:18px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#ff5a4e}.k-rest .ht-ph{color:#4cc785}.k-prep .ht-ph{color:#e0b04f}
.ht-big{font-size:min(30vw,190px);line-height:1;font-weight:850;font-stretch:112%;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.ht-big.prep{color:#e0b04f}
.ht-st{font-size:20px;font-weight:700;max-width:36ch}.ht-nx{font-size:14px;color:#b5b0a6}
.ht-cnt{display:flex;align-items:center;gap:18px;margin-top:14px}.ht-cnt button{width:64px;height:64px;border-radius:50%;border:2px solid rgba(255,255,255,.25);background:none;color:inherit;font-size:30px;font-weight:700}
.ht-cnt button[data-t=add]{width:84px;height:84px;background:#d42a20;border-color:#d42a20;font-size:40px}.ht-cnt div{min-width:70px}.ht-cnt b{display:block;font-size:40px;font-weight:850;font-stretch:112%}.ht-cnt span{font-size:13px;color:#b5b0a6}
.ht-bar{height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden;margin:12px 0}.ht-bar i{display:block;height:100%;background:#d42a20}
.ht-btns{display:flex;gap:10px}.ht-b{flex:1;min-height:56px;border-radius:12px;border:0;background:#d42a20;color:#fff;font-size:17px;font-weight:800}.ht-b.ghost{background:rgba(255,255,255,.1);color:#f2efe8}
.ht-set{flex:1;display:flex;flex-direction:column;justify-content:center;gap:18px;max-width:480px;width:100%;margin:0 auto}
.ht-types{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}.ht-types button{min-height:44px;padding:0 16px;border-radius:99px;border:1.5px solid rgba(255,255,255,.25);background:none;color:inherit;font-weight:700;font-size:15px}.ht-types button.on{background:#f2efe8;color:#141312;border-color:#f2efe8}
.ht-fs{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}.ht-f{display:flex;flex-direction:column;align-items:center;gap:4px}.ht-f span{font-size:13px;color:#b5b0a6}.ht-f input{width:96px;height:64px;border-radius:12px;border:1.5px solid rgba(255,255,255,.25);background:rgba(255,255,255,.06);color:inherit;text-align:center;font-size:30px;font-weight:800}.ht-f small{font-size:12px;color:#b5b0a6}
.ht-help{text-align:center;color:#b5b0a6;font-size:14px;margin:0}
@media (prefers-reduced-motion:reduce){#htimer{transition:none}}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

window.HTIMER={open,close,parse,phases,label,_S:S};
})();
