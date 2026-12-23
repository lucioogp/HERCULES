/* Reacción del algoritmo a molestias, feedback y series completadas. node plan/feedback-test.js */
const assert=require('assert');global.window={};
require(__dirname+'/../app/rules.js');require(__dirname+'/../app/gen.js');require(__dirname+'/../app/gen-year.js');const G=window.HGEN,P=require(__dirname+'/bloque-1.json');
const day=w=>{const d=new Date('2027-01-04T12:00:00');d.setDate(d.getDate()+(w-1)*7+2);return d.toISOString().slice(0,10)};
const mark=v=>({best:v,unit:'kg',history:[{value:v,date:'2027-01-06'}]});
/* Simula hasta el bloque «to». fb(it,n) → {fb,zones,kg,reps}; n = bloque en el que se entrena */
function year(to,fb,log){const prs={back_squat:mark(100),strict_press:mark(50),deadlift:mark(130),power_clean:mark(65)};
  let ses=P.sessions.map(s=>({...s,block:1})),g;const logs={};
  for(let n=2;n<=to;n++){for(const s of ses){if(logs[s.id])continue;const l=logs[s.id]={status:'done',rpe:7,items:{},wods:{}};
      for(const b of s.blocks)for(const it of b.items){if(it.track!=='sets')continue;const o=fb(it,s.block)||{};const e=prs[it.ref]?prs[it.ref].best:40;
        const kg=o.kg||Math.max(20,Math.round(e*(it.pct||70)/100/2.5)*2.5);
        l.items[it.id]={sets:Array.from({length:it.sets||1},()=>({kg,reps:o.reps||it.reps})),fb:o.fb||[],zones:o.zones||[]}}}
    g=G.BUILDERS[n]({sessions:ses,logs,prs,profile:{daysPerWeek:'3',goals:[],skills:{}},classes:[],today:day(n*4-3),startDate:'2027-01-04'});
    for(const s of g.sessions)s.block=n;if(log)log(n,g);ses=[...ses,...g.sessions]}
  return g}
const items=g=>g.sessions.flatMap(s=>s.blocks.flatMap(b=>b.items.map(it=>({...it,w:s.week-g.firstWeek,fmt:b.format}))));
const of=(g,ref)=>items(g).filter(i=>(i.ref||i.base)===ref&&i.track==='sets');
const dec=(g,a)=>g.decisions.find(d=>d.area===a).text;

/* 1. la molestia sin zona se mantiene mientras se marque en la variante, y desaparece al dejar de marcarla */
const hurt=(...bl)=>(it,n)=>bl.includes(n)&&(it.ref||it.base)==='back_squat'?{fb:['molestia']}:null;
for(const n of [2,3,4,5])assert(of(year(n,hurt(1,2,3,4)),'back_squat').every(i=>i.name==='Box squat'),'variante B'+n);
assert(of(year(3,hurt(1)),'back_squat').every(i=>i.ref),'vuelve al original sin molestia');
/* «Fácil» en la variante no sube la carga del original */
assert.equal(of(year(4,(it,n)=>n===1&&it.ref==='back_squat'?{fb:['molestia']}:it.base?{fb:['facil']}:null),'back_squat')[0].pct,75);

/* 2. bloques 6 y 10 */
const std=year(6,()=>null);
for(const [ref,name,from] of [['hang_power_snatch','Hang power snatch',3],['push_press','Push press',1]]){
  const p0=of(std,ref)[0].pct,p=f=>of(year(6,(it,n)=>n===from&&it.ref===ref?{fb:[f]}:null),ref)[0].pct;
  /* el feedback caduca: cuenta la mitad a los 2 bloques y nada a partir de 3 */
  if(ref==='push_press'){assert.equal(p('facil'),p0);assert.equal(p('duro'),p0)}else{assert(p('facil')>p0,ref+' fácil');assert(p('duro')<p0,ref+' duro')}}
/* potencia = bloque 11: el push press viene de entrenarse en el 10 y su feedback cuenta; el del 6 ya ha caducado */
for(const ref of ['front_squat','hang_power_snatch','push_press']){const a=of(year(11,()=>null),ref)[0].pct;
  const run=f=>of(year(11,(it,n)=>n===(ref==='push_press'?10:6)&&it.ref===ref?{fb:[f]}:null),ref)[0].pct;
  if(ref==='push_press'){assert(run('facil')>a);assert(run('duro')<a)}else{assert.equal(run('duro'),a);assert.equal(run('facil'),a)}}
const zone=(z,n)=>year(n,(it,m)=>m===n-1&&it.ref?{fb:['molestia'],zones:[z]}:null);
for(const n of [6,11]){const g=zone('Hombro',n);assert(of(g,'hang_power_snatch').every(i=>i.base&&i.fmt!=='EMOM'&&!/RM|single/.test(i.fmt)));
  assert(of(g,'clean_jerk').every(i=>i.base));assert(!items(g).some(i=>i.id==='e_ohs'))}
for(const n of [6,11])assert(of(zone('Rodilla',n),'front_squat').every(i=>i.name==='Sentadilla goblet a cajón'));

/* 3. bloque 3 */
const sq=f=>{const g=year(3,(it,n)=>n===2&&it.ref==='back_squat'?f(it):null);const i=of(g,'back_squat')[0];return[i.sets,i.pct,dec(g,'Sentadilla trasera')]};
assert.deepEqual(sq(()=>null).slice(0,2),[4,80]);
assert.deepEqual(sq(()=>({fb:['facil']})).slice(0,2),[3,82]);
/* no completar lo pautado nunca da más volumen que completarlo */
for(const [k,f,x] of [['duro',()=>({fb:['duro']}),[3,80]],['menos peso',()=>({kg:50}),[3,75]],['menos reps',()=>({reps:1}),[3,75]]]){const r=sq(f);assert.deepEqual(r.slice(0,2),x,k);assert(x[0]<=4)}

/* todo el año, con cualquier feedback: sesiones válidas y de 55′ como máximo */
const Z=['Hombro','Codo','Muñeca','Espalda baja','Cadera','Rodilla','Tobillo','Cuello'];
for(const f of [()=>null,()=>({fb:['facil']}),()=>({fb:['duro']}),()=>({fb:['molestia']}),()=>({fb:['tecnica']}),...Z.map(z=>()=>({fb:['molestia'],zones:[z]}))])
  year(12,f,(n,g)=>{for(const s of g.sessions){assert(s.blocks.reduce((a,b)=>a+(+b.minutes||0),0)<=55,'55′ B'+n);
    const ids=s.blocks.flatMap(b=>b.items.map(i=>i.id));assert.equal(new Set(ids).size,ids.length,'ids B'+n);
    for(const b of s.blocks)for(const i of b.items)assert(i.name&&!/undefined|NaN|null/.test(i.name+i.detail+(b.format||'')),'texto B'+n)}});
console.log('feedback-test: todo correcto');
