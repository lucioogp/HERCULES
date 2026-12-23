/* Cálculo de cargas, fisiología y periodización (fase P1). node plan/p1-test.js */
const {end,assert,G,R,C,P,START,day,mark,LIFTS,run,its,of,dec,cs,T}=require(__dirname+'/harness.js');

const sess=(g,w,L)=>g.sessions.find(s=>s.week===g.firstWeek+w&&s.label===L);
const vol=o=>dec(run({to:2,...o}),'Volumen');
const near=(a,b)=>assert(Math.abs(a-b)<.02,`${a} ≠ ${b}`);

T('10 · sin valorar no es «fue bien»: ni sube niveles ni confirma cargas',()=>{
  const it={id:'x',ladder:'t2b',lvl:1,cap:4,w:0};assert.equal(G.resolve(it,[null,null,null]).lvlNow,1);assert.equal(G.resolve(it,[[],null,[]]).lvlNow,2);
  assert(!R.rated({status:'done',items:{a:{fb:[]}}}));assert(R.rated({rpe:7}));assert(R.rated({items:{a:{fb:['duro']}}}));
  const g=run({to:3,ses:(s,n)=>n===2?{rpe:null}:{}});assert(/sin subir ni bajar/.test(dec(g,'Sentadilla trasera')));assert(/no las cuento/.test(dec(g,'Sesiones sin valorar')));assert.equal(of(g,'back_squat')[0].sets,3);
  const c=run({to:3,days:'2-3',ses:(s,n)=>({rpe:null})});assert(cs(c).every(s=>s.optional),'la C no pasa a fija por omisión')});

T('11 · 1RM con repeticiones en reserva, 1–6 reps y sin redondeo intermedio',()=>{
  const l={rpe:7},b=(it,x,k)=>{const v=R.bestSet(it,x,k||l);return v&&v.v},S=(kg,reps)=>[{kg,reps}];
  near(b({detail:'5 × 5 subiendo hasta RPE 8',reps:5},{sets:S(80,5)}),80*(1+7/30));near(b({pct:75,reps:5},{sets:S(80,5)}),93.333);near(b({pct:75},{sets:S(80,5),rpe:9}),96);
  near(b({test:true,detail:'subir hasta 3RM'},{sets:S(80,3)}),88);near(b({detail:'hasta RPE 8'},{sets:S(80,5),fb:['duro']}),93.333);
  assert.equal(b({pct:70},{sets:S(60,8)}),null);assert.equal(b({pct:70},{sets:S(60,5),fb:['tecnica']}),null);assert.equal(b({pct:70},{sets:S(60,5),fb:['molestia']}),null)});
T('11 · levantamientos sin marca: se infieren desde el bloque 2',()=>{const g=run({to:3,item:it=>['hang_power_snatch','push_press'].includes(it.ref)?{none:1}:null,prs:{back_squat:mark(100),strict_press:mark(50),deadlift:mark(130)}});
  const L=G.decide(g.analysis).lifts;near(L.front_squat.e1,85);near(L.push_press.e1,65);assert(L.power_clean.e1&&L.hang_power_snatch.e1<L.clean_jerk.e1);assert(of(g,'hang_power_snatch')[0].kg)});

T('12 · umbrales proporcionales: 2 y 3 días reaccionan igual',()=>{
  const some=k=>s=>s.block===1&&s.week>2&&s.label!=='C'&&(k-->0)?{tags:['sueno']}:{};
  assert(/quito 1/.test(vol({days:'2',skip:s=>s.label==='C',ses:some(2)})));assert(!/quito 1/.test(vol({ses:some(1)})));
  let i=0;assert(!/me sentí fuerte/i.test(vol({ses:()=>({tags:i++%6===0?['fuerte']:[]})})),'2 de 12 no llega al 30%')});
T('13 · el cansancio de las 2 últimas semanas manda',()=>{assert(!/quito 1/.test(vol({ses:s=>s.week<=2?{tags:['sueno','energia']}:{}})));assert(/quito 1/.test(vol({ses:s=>s.week>2?{tags:['energia']}:{}})))});
T('13 · −10 puntos solo con señal repetida, y falta de tiempo no es fallo',()=>{
  const adj=f=>G.decide(run({to:3,item:(it,n,s)=>n===2&&it.ref==='back_squat'?f(s):null}).analysis).lifts.back_squat;
  assert.equal(adj(s=>s.week===5?{fb:['duro'],reps:1}:null).adj,-5);assert.equal(adj(s=>s.week<=6?{fb:['duro'],reps:1}:null).adj,-10);
  const g=run({to:3,item:(it,n,s)=>n===2&&s.week===5&&it.ref==='back_squat'?{reps:2}:null,ses:s=>s.week===5?{tags:['tiempo']}:{}});const L=G.decide(g.analysis).lifts.back_squat;assert.equal(L.adj,0);assert.equal(L.missed,0);assert.equal(of(g,'back_squat')[0].sets,4);
  assert.equal(adj(s=>s.week===8?{fb:['facil']}:null).adj,0,'«Fácil» en descarga')});
T('13 · el feedback de un levantamiento intermitente caduca',()=>{const f=(to,n0)=>G.decide(run({to,item:(it,n)=>n===n0&&it.ref==='front_squat'?{fb:['duro']}:null}).analysis).lifts.front_squat.adj;assert.equal(f(7,6),-10);assert.equal(f(9,6),-5);assert.equal(Math.abs(f(11,6)),0)});

const year=run({to:12}),y2=run({to:12,days:'2'});
T('14 · METCONs → fuerza → potencia → taper y tests',()=>{assert.deepEqual([9,10,11,12].map(n=>year.gens[n].meta.blockName.replace(/^Bloque \d+ · /,'')),['METCONs largos e intensos','Fuerza máxima','Potencia y halterofilia pesada','Test final y descarga']);
  for(const n of [9,10,11,12]){assert.equal(G.NAMES[n],year.gens[n].meta.blockName);assert(G.EXPLAIN[n].length)}
  for(const g of [year,y2]){const w0=its(g).filter(i=>i.w===0&&i.ref);assert(w0.length&&w0.every(i=>i.pct<=80&&i.reps<=2&&i.sets<=4));assert(!its(g).some(i=>i.w===0&&(R.isTest(i)||i.b.benchmark)))}});
T('15 · peso muerto con menos volumen y press con menos % que la sentadilla',()=>{for(const n of [2,5,10]){const v=r=>of(year.gens[n],r).filter(i=>i.pct),reps=r=>v(r).reduce((a,i)=>a+i.sets*i.reps,0);assert(reps('deadlift')<reps('back_squat'),'B'+n);assert(v('strict_press')[0].pct<v('back_squat')[0].pct,'B'+n)}
  assert.equal(of(run({to:2,ses:()=>({rpe:6})}),'deadlift')[0].sets,3)});
T('16 · sin benchmarks intensos en descarga ni junto a un máximo',()=>{for(const g of [year,y2])for(let n=2;n<=12;n++)for(const s of g.gens[n].sessions){const b=s.blocks.map(b=>b.benchmark).filter(b=>['fran','cindy','helen','karen'].includes(b));
    if(/descarga/i.test(s.title+s.focus)||(n!==12&&s.week-g.gens[n].firstWeek===3))assert(!b.length,`B${n} ${s.title}`);
    if([4,12].includes(n)&&s.blocks.some(b=>b.items.some(R.isTest)))assert(!s.blocks.some(b=>b.benchmark),`B${n} ${s.title}`)}
  const all=new Set([...Array(11)].flatMap((_,i)=>year.gens[i+2].sessions.flatMap(s=>s.blocks.map(b=>b.benchmark))));for(const b of ['fran','cindy','helen','karen','calibracion_1','row_2k','grace'])assert(all.has(b),b)});
T('17 · bloque 3 con diagnóstico de fuerza conserva power clean técnico, y bloque 6 equilibrado a 0',()=>{const g=run({to:3,prs:{...LIFTS(),power_clean:mark(75)}});for(let w=0;w<3;w++)assert(of(g,'power_clean').some(i=>i.w===w&&i.pct<=70));
  assert(/Equilibrado/.test(dec(year.gens[6],'Halterofilia')));assert.equal(of(year.gens[6],'hang_power_snatch')[0].pct,65);assert.equal(of(year.gens[6],'clean_jerk')[0].pct,70);
  const own=run({to:6,prs:{...LIFTS(),power_clean:mark(50),clean_jerk:mark(60)}});assert.equal(of(own,'clean_jerk')[0].pct,70,'con marca propia no manda el ratio')});
T('18 · ritmo de remo según la duración',()=>{const p=m=>R.rowOff(m);assert(p(3)<p(4)&&p(4)<p(7)&&p(7)<p(16)&&p(16)<p(30));assert(p(30)-p(8)>=10);
  const g=run({to:9,prs:{...LIFTS(),row_2k:{best:480,unit:'time',history:[{value:480,date:'2027-01-20'}]}}});assert(its(g).some(i=>i.s.label==='C'&&/2:20\/500/.test(i.detail)));assert(its(g.gens[3]).some(i=>/2:05\/500/.test(i.detail))&&its(g.gens[3]).some(i=>/2:09\/500/.test(i.detail)))});

T('19 · la variante no carga la zona que molesta',()=>{const n=(r,...z)=>R.safeFor(r,z).name;assert.equal(n('deadlift','Espalda baja'),'Hip thrust');assert(/bloques/.test(n('deadlift','Cadera')));assert(/Split/.test(n('back_squat','Espalda baja')));assert(/Split/.test(n('back_squat','Cadera')));assert.equal(n('back_squat','Rodilla'),'Box squat');
  for(const z of ['Muñeca','Hombro','Codo'])for(const r of ['power_clean','clean_jerk'])assert(/pull/.test(n(r,z)));assert(/mancuernas/.test(n('power_clean','Espalda baja')));assert(!/swing/i.test(n('hang_power_snatch','Muñeca')));
  for(const z of ['Hombro','Codo','Espalda baja']){const g=run({to:4,item:(it,n)=>n===3&&it.track==='sets'?{fb:['molestia'],zones:[z]}:null});assert(!of(g,'power_clean').length,z)}});
T('19 · leve: mismo ejercicio y primera semana al −10%; limitante: variante y vuelta progresiva',()=>{
  const mk=level=>{const h=run({to:6,item:(it,n)=>n===4&&(it.ref||it.base)==='back_squat'?{fb:['molestia'],zones:['Rodilla'],pain:level}:null});return h};
  const a=of(mk('leve').gens[5],'back_squat');assert.equal(a.length,4);assert(a[0].pct<=a[0].pctBase*.9&&/semana suave/.test(a[0].detail));assert(a[1].pct>=a[1].pctBase-5);assert(!mk('leve').gens[5].sessions.some(s=>s.blocks.some(b=>b.adapted)));
  const b=run({to:7,item:(it,n)=>n===4&&(it.ref||it.base)==='back_squat'?{fb:['molestia'],zones:['Rodilla'],pain:'limitante'}:null});assert(!of(b.gens[5],'back_squat').length);
  const r=of(b.gens[7],'back_squat');assert(/semana suave/.test(r[0].detail)&&r[0].pct===72&&r[1].pct===80);assert(r[0].kg<r[1].kg);assert(/Vuelta/.test(b.gens[7].decisions.map(d=>d.area).join()))});
T('19 · un registro antiguo de molestia, sin nivel, se trata como limitante',()=>{assert(!of(run({to:5,item:(it,n)=>n===4&&it.ref==='back_squat'?{fb:['molestia']}:null}),'back_squat').length)});
end('p1-test');
