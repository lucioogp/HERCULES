/* HERCULES · Generadores de los bloques 4 a 12 (resto del año).
   Igual que los bloques 2 y 3: deterministas, leen tus registros (series, marcas, tests, RPE,
   opciones marcadas, clases del box) y devuelven sesiones + un informe con cada decisión. */
(function(){
'use strict';
const G=window.HGEN;if(!G||!G._)return;
const {RU,load,finishBlock,wodBlock,extraSets,r25,kgs,clamp,ladderItem,capFor,gym,muNeed,LADDER_TXT,BAR,PULL_LV,IDX,fmtT,L2,rangeKg,PROFILE_LIFT}=G._;
const RC=RU.C;
const ok=x=>x!=null&&isFinite(x);
const pc1=x=>kgs(Math.round(x*10)/10);

const NM={back_squat:'Sentadilla trasera',front_squat:'Sentadilla frontal',strict_press:'Press estricto',push_press:'Push press',deadlift:'Peso muerto',
  power_clean:'Power clean',hang_power_snatch:'Hang power snatch',clean_jerk:'Clean & jerk',snatch:'Snatch',bench_press:'Press de banca'};
const MV={clean_jerk:'power_clean',snatch:'hang_power_snatch'};

/* ---------- contexto común a todos los bloques ---------- */
function ctx(D,n){
  const A=G.analyze(D),K=G.decide(A),prof=A.profile,prs=A.prs,sk=prof.skills||{};
  const goals=Array.isArray(prof.goals)?prof.goals:[];
  const R=K.R.filter(r=>['Frecuencia','Volumen','WODs','Clases del box'].includes(r.area));const why=(a,t)=>R.push({area:a,text:t});
  const W0=A.lastWeek+1,base=Date.now().toString(36).slice(-4);
  const order0=Math.max(0,...(D.sessions||[]).map(s=>s.order||0));let order=order0;
  /* 1RM estimado: el de referencia de tus registros; si no, el perfil; si no, una relación típica con otro levantamiento */
  const best=ref=>A.refs[ref]?A.refs[ref].e1rm_referencia:null;
  const prof1=ref=>{const k=PROFILE_LIFT[ref]||({snatch:'snatch'})[ref];return k?rangeKg((prof.lifts||{})[k]):null};
  const own=ref=>best(ref)||prof1(ref);
  const e1=ref=>{const b=own(ref);if(b)return b;const f=RU.infer(ref,own);if(f)return f.v;const w=RU.bodyE1(ref,prof)||(RU.infer(ref,r=>own(r)||RU.bodyE1(r,prof))||{}).v;return w||null};
  /* tendencia de un levantamiento desde el inicio del bloque anterior */
  const trend=ref=>A.refs[ref]?A.refs[ref].change:null;
  const trAdj={};
  const useTrend=(refs)=>{for(const ref of refs){const g=trend(ref);const L=K.lifts[ref];
    if(L&&L.pain){why(NM[ref],`Molestia en el bloque anterior: ${L.safe.name.toLowerCase()} por RPE hasta que desaparezca.`);continue}
    let a=0,t;if(g==null)t=e1(ref)?`1RM estimado ${kgs(r25(e1(ref)))} kg. Sin dato anterior para comparar: porcentajes estándar.`:'Sin carga registrada: irá por RPE.';
    else if(g>0){t=`Subió un ${pc1(g)}% en el último bloque: la subida ya está en los kilos (1RM de referencia ${kgs(r25(e1(ref)))} kg), porcentajes estándar.`}
    else if(g===0){t=`1RM de referencia ${kgs(r25(e1(ref)))} kg, igual que en el bloque anterior: porcentajes estándar.`}
    else{a=RC.TREND_DOWN_ADJ;t=`Bajó un ${pc1(Math.abs(g))}% en el último bloque: probablemente fatiga, empiezo ${kgs(Math.abs(a))} puntos más abajo.`}
    const adj=L?L.adj:0;if(adj)t+=` Tu feedback suma ${adj>0?'+':''}${kgs(adj)} puntos.`;
    if(L&&L.tech)t+=' Marcaste «Técnica»: no subo la carga.';
    trAdj[ref]=L&&L.tech?Math.min(0,a):a;why(NM[ref],t)}};
  /* levantamiento con % del 1RM */
  const lift=(ref,sets,reps,pct,o)=>{o=o||{};const L=K.lifts[ref];
    if(L&&L.pain){const v=L.safe,s=Math.min(sets,5);return{id:o.id||'e_'+ref,base:ref,pz:L.pz,name:v.name,move:v.move,detail:`${s} × ${Math.max(reps,5)} a RPE 6-7 · ${v.note}`,track:'sets',sets:s,reps:Math.max(reps,5),rpe:'6-7'}}
    /* o.off: ajuste propio del bloque (p. ej. prioridad técnica); cuenta como bajada, no como % base */
    const adj=o.deload?0:((L&&!L.tech?L.adj:Math.min(0,L?L.adj:0))+(trAdj[ref]||0)+(o.off||0));
    const e=e1(ref),q=load(K,ref,pct,reps,adj,e,!!o.deload),{pct:p,kg}=q;
    const smax=o.emom&&reps<=RC.EMOM_MAX_REPS&&p<=RC.EMOM_MAX_PCT?RC.EMOM_SETS_MAX:RC.SETS_MAX,s=clamp(sets+(o.deload||o.fixed?0:extraSets(K,ref)),1,smax);
    return{id:o.id||'e_'+ref,name:o.name||NM[ref],...(MV[ref]?{move:MV[ref]}:{}),detail:`${s} × ${reps} al ${kgs(p)}%`+(kg?` · ≈ ${kgs(kg)} kg`:' · sin 1RM: a RPE '+(o.rpe||'7'))+(o.note?' · '+o.note:''),track:'sets',sets:s,reps,ref,...q,rpe:o.rpe||(p>=88?'8-9':p>=80?'8':'7')}};
  const tested=ref=>(D.sessions||[]).some(s=>{const l=(D.logs||{})[s.id];return l&&l.status==='done'&&s.blocks.some(b=>b.items.some(it=>it.ref===ref&&(it.guided||RU.isTest(it))&&((l.items||{})[it.id]||{}).sets?.some(q=>q.kg&&q.reps)))});
  const test=(ref,reps,o)=>{o=o||{};const L=K.lifts[ref];if(L&&L.pain)return lift(ref,3,5,70,{deload:true});
    const e=e1(ref);
    /* halterofilia sin un test previo: el 1RM es una estimación, así que se sube por RPE y sin fallar */
    if(reps===1&&['hang_power_snatch','clean_jerk','snatch'].includes(ref)&&!tested(ref))return{id:o.id||'t_'+ref,name:(o.name||NM[ref])+' · test guiado',...(MV[ref]?{move:MV[ref]}:{}),
      detail:'subir hasta un single técnico'+(e?` · empieza en ≈ ${kgs(Math.max(BAR(),r25(e*0.6,ref)))} kg, estimación ≈ ${kgs(r25(e))} kg`:' · empieza con la barra vacía')+' · 5–6 singles, saltos de 2,5–5 kg, para en RPE 8 o al primer fallo',track:'sets',sets:6,reps:1,ref,guided:true,rpe:'8'};
    return{id:o.id||'t_'+ref,name:(o.name||NM[ref])+' · test',...(MV[ref]?{move:MV[ref]}:{}),detail:`subir hasta ${reps}RM`+(e?` · tu referencia ≈ ${kgs(r25(e*(reps===1?1:reps===2?0.95:0.92)))} kg`:'')+' · series de '+reps+', descansa 2–3′',track:'sets',sets:6,reps,ref,test:true,rpe:'9'}};
  /* gimnásticos: nivel alcanzado en bloques anteriores (con su feedback) o, si no hay, el de tu perfil y tests */
  const ses=(D.sessions||[]).slice().sort((a,b)=>(a.order||0)-(b.order||0));
  const reached=key=>{let last=null;for(const s of ses)for(const b of s.blocks||[])for(const it of b.items||[])if(it.ladder===key)last={s,it};if(!last)return null;
    const hist=[];for(const s of ses){if((s.order||0)>(last.s.order||0))break;if((s.order||0)<(last.it.hfrom||0))continue;const l=(D.logs||{})[s.id];if(!l||l.status!=='done')continue;
      for(const b of s.blocks||[])for(const it of b.items||[])if(it.ladder===key)hist.push(RU.rated(l)?((l.items||{})[it.id]||{}).fb||[]:null)}
    const x=G.resolve(last.it,hist);return{lvl:x.lvlNow,dropped:!!x.dropped}};
  const lastVal=id=>{const p=prs[id];const h=p&&p.history&&p.history.filter(x=>!x.scaled);return h&&h.length?h[h.length-1].value:null};
  const pmax=lastVal('max_strict_pullups')??K.pull;
  const GY=gym(prs,sk,pmax,K.du),M=GY.M;if(GY.LV.t2b==null)GY.LV.t2b=K.t2bLvl<=1?0:2;
  /* un test puede subir el nivel alcanzado, salvo que tu feedback lo acabe de bajar; el perfil solo decide si aún no has entrenado la escalera */
  const LV={};for(const k of Object.keys(GY.LV)){const r=reached(k);LV[k]=clamp(!r?GY.LV[k]:r.dropped||!GY.tested[k]?r.lvl:Math.max(r.lvl,GY.LV[k]),0,capFor(k,M))}
  if(K.lifts.strict_press&&K.lifts.strict_press.pain){LV.hspu=0;LV.dip=0}
  const lad=(id,key,w)=>{const it=ladderItem(id,key,LV[key],w,{max:M,...(key==='pull'?RU.pullVolume(pmax,w):{})});it.hfrom=order0+1;return G.resolve(it,[])};
  const gymWhy=keys=>why('Gimnásticos',keys.map(k=>`${G.LADDERS[k].label} nivel ${LV[k]+1}/${G.LADDERS[k].lv.length}`).join(', ')+'. '+LADDER_TXT);
  const pullS=LV.pull===0?'ring rows':LV.pull===1?'saltando + negativa':LV.pull<3?'estrictas o con banda':'kipping';
  const t2bS=LV.t2b<=1?'knee raises':LV.t2b===2?'T2B o knee raises':'T2B';
  const duS=LV.du>=3?'':' (o el doble de simples)';
  const row=prs.row_2k&&prs.row_2k.best;const split=row?row/4:null;
  /* min: minutos que dura cada esfuerzo; cuanto más largo, más margen sobre el ritmo de 2.000 m */
  const pace=min=>split?`ritmo ${fmtT(split+RU.rowOff(min))}/500 m`:'ritmo 7/10';
  const two=K.third==='none',optC=K.third!=='required';
  const mk=(w,L,title,focus,blocks,opt)=>({id:`b${n}${base}-w${w+1}${L.toLowerCase()}`,block:n,order:++order,week:W0+w,label:L,optional:!!opt,title,focus,blocks});
  const W=(id,title,format,min,items,scaled,extra)=>wodBlock(id,title,format,min,items,K,scaled,extra||{});
  const L2_=(a,b)=>L2(a,b,K);
  const fit=out=>{for(const s of out){
    /* con una variante por molestia no hay EMOM ni test: el formato es el de la variante */
    for(const b of s.blocks)if(b.format&&b.items[0]&&b.items[0].base){b.format=fmt(b.items[0]);b.notes='';if(/test|single/i.test(b.title))b.title='Fuerza adaptada'}
    }return finishBlock(out,A,K,why)};
    /* ¿se ha entrenado de verdad en los 3 últimos bloques? Sin ningún registro no se descarta nada */
  const recent=(D.sessions||[]).filter(s=>RU.blk(s)>=n-3),doneR=recent.filter(s=>((D.logs||{})[s.id]||{}).status==='done');
  const trained=ref=>!doneR.length||doneR.filter(s=>s.blocks.some(b=>b.items.some(it=>(it.ref||it.base)===ref&&it.track==='sets'))).length>=2;
  const skills=new Set(ses.filter(s=>RU.blk(s)>=6&&((D.logs||{})[s.id]||{}).status==='done').flatMap(s=>s.blocks.flatMap(b=>b.items.map(i=>i.ladder))).filter(Boolean));
  return{D,M,trained,skills,A,K,prof,prs,sk,goals,R,why,W0,e1,trend,useTrend,lift,test,lad,LV,pmax,gymWhy,pullS,t2bS,duS,pace,split,two,optC,mk,W,L2:L2_,fit,n}}

/* ---------- piezas de sesión ---------- */
const WU={
 legs:[{id:'e1',name:'Remo',detail:'250 m'},{id:'e2',name:'Sentadillas al aire',detail:'10'},{id:'e3',name:'Cossack squats',detail:'8'},{id:'e4',name:'Puente de glúteo',detail:'10'}],
 upper:[{id:'e1',name:'Bici',detail:'2′'},{id:'e2',name:'Band pull-aparts',detail:'10'},{id:'e3',name:'Scap pull-ups',detail:'8'},{id:'e4',name:'Flexiones',detail:'8'}],
 clean:[{id:'e1',name:'Bici',detail:'2′'},{id:'e2',name:'Pass-through con PVC',detail:'10'},{id:'e3',name:'Progresión con barra vacía',detail:'hang muscle clean, front squat, push press · 3 de cada'}],
 snatch:[{id:'e1',name:'Bici',detail:'2′'},{id:'e2',name:'Pass-through con PVC',detail:'10'},{id:'e3',name:'Progresión de snatch',detail:'overhead squat, snatch balance, hang muscle snatch · 3 de cada'}],
 post:[{id:'e1',name:'Remo',detail:'250 m'},{id:'e2',name:'Good mornings con barra vacía',detail:'10'},{id:'e3',name:'Bird dogs',detail:'8'}],
 gym:[{id:'e1',name:'Remo',detail:'250 m'},{id:'e2',name:'Scap pull-ups',detail:'8'},{id:'e3',name:'Kip swings',detail:'8'},{id:'e4',name:'Hollow hold',detail:'20″'}],
 motor:[{id:'e1',name:'Remo progresivo',detail:'500 m'},{id:'e2',name:'Comba simple',detail:'1′'},{id:'e3',name:'Inchworms',detail:'5'}]};
const wu=(k,m,f)=>({id:'b1',kind:'warmup',title:'Calentamiento',minutes:m||8,...(f!==false?{format:'2 rondas'}:{}),items:WU[k]});
const cd=(t,m)=>({id:'b9',kind:'cooldown',title:'Vuelta a la calma',minutes:m||5,items:[{id:'e_cd',name:t,detail:(m||5)+'′'}]});
const st=(id,title,m,items,o)=>({id,kind:'strength',title,minutes:m,...(o||{}),items});
const sk_=(id,title,m,items,o)=>({id,kind:'skill',title,minutes:m,...(o||{}),items});
const fmt=it=>it.detail.split(' · ')[0];
const CAL=[{id:'w1',name:'Wall balls',detail:'10 · 9/6 kg'},{id:'w2',name:'Kettlebell swings rusos',detail:'10 · 24/16 kg'},{id:'w3',name:'Carrera',detail:'200 m'}];

/* semanas de test (bloques 4 y 12). Un 3RM/1RM nunca comparte sesión con un benchmark intenso */
const CIN=(C,min)=>C.W('b4','Cindy suave','{M}′ a ritmo de conversación',min,[{id:'w1',name:'Dominadas',detail:'3 · '+C.pullS},{id:'w2',name:'Flexiones',detail:'6'},{id:'w3',name:'Sentadillas al aire',detail:'9'}],'ring rows y flexiones en cajón',{resultType:'none',notes:'Versión submáxima para descargar: no es un test.'});
const easy=(id,min)=>C=>C.W(id,'Motor suave','{M}′ a ritmo cómodo',min,[{id:'w1',name:'Bici',detail:'2′'},{id:'w2',name:'Plancha',detail:'30″'}],'',{resultType:'none'});
const ROW2K=(C,id)=>C.W(id,'Remo 2.000 m','Por tiempo',12,[{id:'w1',name:'Remo',detail:'2.000 m'}],'',{resultType:'time',benchmark:'row_2k',notes:'Sal controlado y aprieta los últimos 500 m.'});
/* el skill que has entrenado desde el bloque 6 también se mide al final (como mucho uno) */
const SKILL_T={mu:['Muscle-ups en anillas seguidos','max_mu'],bmu:['Muscle-ups en barra seguidos','max_bmu'],hspu:['HSPU estrictos máx.','max_hspu'],dip:['Fondos estrictos máx.','max_dips']};
const skillTest=(C,key)=>{const k=key||Object.keys(SKILL_T).find(k=>C.skills.has(k));return k&&SKILL_T[k]&&!(C.K.lifts.strict_press||{}).pain?[{id:'t5',name:SKILL_T[k][0],detail:/mu$/.test(k)?'mejor de 3 intentos, o 0 si aún no sale':'1 serie',track:'value',ref:SKILL_T[k][1]}]:[]};
function strengthTests(C,w,title){const {mk,W,test,two}=C,RM=C.n===12?1:3,f='Subir hasta '+RM+'RM',out=[];
  out.push(mk(w,'A',`${title}: sentadilla y press`,'Test · fuerza',[wu('legs',9),st('b2','Test de sentadilla',18,[test('back_squat',RM)],{format:f,notes:'Sube en saltos cada vez más pequeños. Usa los seguros del rack o un compañero.'}),st('b3','Test de press',14,[test('strict_press',RM)],{format:f}),easy('b4',6)(C),cd('Cadera y hombros')]));
  out.push(mk(w,'B',`${title}: dominadas y Calibración`,'Test · gimnásticos',[wu('upper',9),sk_('b2','Tests',10,[{id:'t1',name:'Dominadas estrictas máx.',detail:'1 serie',track:'value',ref:'max_strict_pullups'},...(C.n===12?[{id:'t2',name:'Toes-to-bar seguidos máx.',detail:'1 serie',track:'value',ref:'max_t2b'},{id:'t3',name:'Double unders seguidos máx.',detail:'mejor de 3 intentos',track:'value',ref:'max_du'},...skillTest(C)]:[])],{notes:'Dominadas: una serie, solo estrictas, sin balanceo.'}),
    W('b3','Calibración','AMRAP 12′ · repetición',12,CAL,'',{resultType:'rounds',benchmark:'calibracion_1',notes:'El mismo WOD del bloque 1. Compara tu resultado.'}),cd('Hombros y dorsal')]));
  if(C.n===4)out.push(two?mk(w,'C',`${title}: remo 2.000 m`,'Test · motor',[wu('motor',10,false),ROW2K(C,'b3'),cd('Remo muy suave + isquios',8)],true)
    :mk(w,'C',`${title}: peso muerto`,'Test · motor',[wu('post',9),st('b2','Test de peso muerto',15,[test('deadlift',3)],{format:f}),easy('b4',10)(C),cd('Isquios y espalda baja',8)],C.optC));
  else if(C.trained('deadlift'))out.push(mk(w,'C',`${title}: peso muerto`,'Test · fuerza',[wu('post',9),st('b2','Test de peso muerto',18,[test('deadlift',1)],{format:f}),easy('b4',12)(C),cd('Isquios y espalda baja',8)],C.optC));
  return out}

/* ================= BLOQUE 4 · CONSOLIDACIÓN Y RE-TEST ================= */
function build4(D){const C=ctx(D,4);const {lift,lad,W,mk,why,pullS,t2bS,duS,pace,two,optC}=C;
  C.useTrend(['back_squat','strict_press','deadlift']);C.gymWhy(['pull','t2b','du']);
  why('Estructura','Semanas 1–3: consolidar lo ganado en fuerza y gimnásticos con volumen moderado. Fran se repite en la semana 3 y los 3RM en la 4, en sesiones sin benchmark intenso, para que no se pisen.');
  const out=[];
  for(let w=0;w<3;w++){
    const A=[wu('legs'),st('b2','Fuerza',15,[lift('back_squat',4,4,[75,78,81][w])],{}),sk_('b3','Dominadas',8,[lad('g_pull','pull',w)]),
      [()=>W('b4','AMRAP {M}′','AMRAP {M}′',12,[{id:'w1',name:'Thrusters',detail:C.L2('8 · 35/25 kg','8 · 25/15 kg')},{id:'w2',name:'Dominadas',detail:'6 · '+pullS},{id:'w3',name:'Box jumps',detail:'10 · 60/50 cm'}],'thruster de 20 kg y ring rows'),
       ()=>W('b4','3 rondas','3 rondas por tiempo · cap {M}′',13,[{id:'w1',name:'Carrera',detail:'400 m'},{id:'w2',name:'Wall balls',detail:'15 · 9/6 kg'},{id:'w3',name:'Dominadas',detail:'8 · '+pullS}],'wall ball de 6 kg y ring rows',{resultType:'time'}),
       ()=>W('b4','EMOM {M}′','EMOM {M}′ · 4 rondas',12,[{id:'w1',name:'Min 1 · Kettlebell swings',detail:'15 · 24/16 kg'},{id:'w2',name:'Min 2 · Burpees',detail:'8'},{id:'w3',name:'Min 3 · Remo',detail:'12/10 cal'}],'kettlebell de 16 kg',{resultType:'none'})][w](),cd('Cadera y dorsal')];
    A[1].format=fmt(A[1].items[0]);
    out.push(mk(w,'A','Sentadilla y dominadas','Pierna · tirón',A));
    const fran=w===2,pc=lift('power_clean',fran?3:5,2,[70,73,76][w]),pr=lift('strict_press',4,4,[72,75,78][w]);
    const B=[wu('clean',8,false),sk_('b2','Power clean',fran?9:12,[pc],{format:fmt(pc)}),st('b3','Fuerza',10,[pr],{format:fmt(pr)}),sk_('b4','Toes-to-bar',6,[lad('g_t2b','t2b',w)])];
    if(two&&!fran)B.push(sk_('b5','Double unders',5,[lad('g_du','du',w)]));
    if(fran)B.push(W('b6','Fran','21-15-9 por tiempo · cap 10′',10,[{id:'w1',name:'Thrusters',detail:'Rx 43/30 kg'},{id:'w2',name:'Dominadas',detail:pullS}],C.L2('30 kg y ring rows','20 kg y ring rows'),{resultType:'time',benchmark:'fran',notes:'Re-test del bloque 1, una semana antes de los 3RM para que no se pisen.'}),cd('Muñecas y hombros'));
    else B.push(W('b6','AMRAP {M}′','AMRAP {M}′',two?6:8,[{id:'w1',name:'Power cleans',detail:C.L2('5 · 50/35 kg','5 · 35/25 kg')},{id:'w2',name:'Toes-to-bar',detail:'6 · '+t2bS},{id:'w3',name:'Double unders',detail:'20'+duS}],'power clean a 30 kg'),cd('Muñecas y hombros'));
    out.push(mk(w,'B',fran?'Press y Fran':'Power clean y press','Halterofilia · empuje',B));
    if(!two){const dl=lift('deadlift',3,4,[75,78,81][w]);
      out.push(mk(w,'C','Peso muerto y motor','Cadena posterior · motor',[wu('post',7),st('b2','Fuerza',12,[dl],{format:fmt(dl)}),sk_('b3','Double unders',6,[lad('g_du','du',w)]),
w===2?ROW2K(C,'b4'):W('b4','Intervalos',['4 × 4′ · 1′ descanso','3 × 6′ · 1′30″ descanso','5 × 3′ · 1′ descanso'][w],[19,21,19][w],[{id:'w1',name:'Remo',detail:'250 m · '+pace([4,6,3][w])},{id:'w2',name:'Burpees',detail:'8'},{id:'w3',name:'Kettlebell swings',detail:'máx. en el tiempo restante · 24/16 kg'}],'kettlebell de 16 kg',{resultType:'reps',notes:'Mismo ritmo en todos los intervalos.'}),cd('Isquios y espalda baja')],optC))}}
  out.push(...strengthTests(C,3,'Re-test'));
  return{analysis:C.A,decisions:C.R,sessions:C.fit(out),firstWeek:C.W0,meta:{blockName:'Bloque 4 · Consolidación y re-test',
    blockGoal:`Tres semanas para asentar la fuerza y los gimnásticos de la fase 1 y una semana ${C.W0+3} para repetir los tests del bloque 1: 3RM de sentadilla, press y peso muerto, dominadas, Calibración y remo 2.000 m (Fran, en la semana ${C.W0+2}).`,
    coachNotes:'La semana de re-test es la foto de la fase 1: duerme bien, calienta a fondo y anota todo. Con esos datos se calcula la fase 2.'}}}

/* ================= BLOQUE 5 · FUERZA INTENSA ================= */
const W5=[{s:4,r:4,p:80},{s:5,r:3,p:84},{s:4,r:2,p:88},{s:3,r:3,p:70}];
function build5(D){const C=ctx(D,5);const {lift,lad,W,mk,why,pullS,t2bS,duS,pace,two,optC}=C;
  C.useTrend(['back_squat','strict_press','deadlift','power_clean']);C.gymWhy(['pull','t2b','du']);
  why('Intensidad','Ondas de 4, 3 y 2 repeticiones al 80, 84 y 88% de tu 1RM de referencia (press, 2 puntos menos; peso muerto, menos series), más tu ajuste por tendencia y feedback. Semana 4 de descarga al 70%.');
  const out=[];
  for(let w=0;w<4;w++){const dl=w===3,Q=W5[w],o={deload:dl,rpe:dl?'6':undefined};
    const by=ref=>{const q=RU.scheme(ref,Q.s,Q.p);return lift(ref,q.s,Q.r,q.p,o)},sq=by('back_squat');
    out.push(mk(w,'A',dl?'Descarga: sentadilla y Cindy suave':'Sentadilla pesada y dominadas',dl?'Descarga':'Pierna · tirón',[wu('legs'),st('b2','Fuerza',dl?12:17,[sq],{format:fmt(sq),notes:dl?'':'Descansa 2–3′ entre series. Si la última serie sale a RPE 9 o más, márcalo como «Muy duro».'}),
      ...(dl?[]:[sk_('b3','Dominadas',7,[lad('g_pull','pull',w)])]),
      dl?CIN(C,12)
        :W('b4',['AMRAP {M}′','For time','EMOM {M}′'][w],['AMRAP {M}′','21-15-9 · cap {M}′','EMOM {M}′'][w],[9,8,10][w],[[{id:'w1',name:'Box jumps',detail:'8 · 60/50 cm'},{id:'w2',name:'Ring rows',detail:'10'},{id:'w3',name:'Sentadillas al aire',detail:'12'}],[{id:'w1',name:'Kettlebell swings',detail:'21-15-9 · 24/16 kg'},{id:'w2',name:'Burpees',detail:'21-15-9'}],[{id:'w1',name:'Min impares · Remo',detail:'12/10 cal'},{id:'w2',name:'Min pares · Toes-to-bar',detail:'8 · '+t2bS}]][w],'kettlebell de 16 kg o box step-ups',{resultType:['rounds','time','none'][w]}),cd('Cadera y tobillo')]));
    const pr=by('strict_press'),pc=lift('power_clean',dl?3:[5,5,6][w],2,dl?60:[74,78,82][w],{deload:dl,fixed:true});
    const B=[wu('clean',8,false),st('b2','Fuerza',dl?10:14,[pr],{format:fmt(pr)}),sk_('b3','Power clean',dl?8:11,[pc],{format:fmt(pc)}),...(dl?[]:[sk_('b4','Toes-to-bar',6,[lad('g_t2b','t2b',w)])])];
    if(two&&!dl)B.push(sk_('b5','Double unders',5,[lad('g_du','du',w)]));
    B.push(W('b6',dl?'Motor suave':'AMRAP {M}′',dl?'{M}′ a ritmo cómodo':'AMRAP {M}′',dl?12:(two?6:8),dl?[{id:'w1',name:'Remo',detail:'500 m'},{id:'w2',name:'Flexiones',detail:'10'},{id:'w3',name:'Abmat sit-ups',detail:'15'}]:[{id:'w1',name:'Push press',detail:C.L2('6 · 40/30 kg','6 · 30/20 kg')},{id:'w2',name:'Double unders',detail:'20'+duS},{id:'w3',name:'Abmat sit-ups',detail:'10'}],'push press con 25 kg',{resultType:dl?'none':'rounds'}),cd('Hombros y muñecas'));
    out.push(mk(w,'B',dl?'Descarga: press y clean ligero':'Press pesado y power clean',dl?'Descarga':'Empuje · halterofilia',B));
    if(!two){const dt=by('deadlift');
      out.push(mk(w,'C',dl?'Descarga: peso muerto y motor':'Peso muerto pesado y motor','Cadena posterior · motor',[wu('post',7),st('b2','Fuerza',dl?10:15,[dt],{format:fmt(dt)}),...(dl?[]:[sk_('b3','Double unders',6,[lad('g_du','du',w)])]),
        W('b4','Motor a ritmo','{M}′ a ritmo de conversación',[18,18,16,16][w],[{id:'w1',name:'Bici o remo',detail:'2′ · '+pace(30)},{id:'w2',name:'Zancadas',detail:'12'},{id:'w3',name:'Plancha',detail:'30″'}],'',{resultType:'none',notes:'Aeróbico suave: compensa el trabajo pesado.'}),cd('Isquios y espalda baja')],optC))}}
  return{analysis:C.A,decisions:C.R,sessions:C.fit(out),firstWeek:C.W0,meta:{blockName:'Bloque 5 · Fuerza intensa',
    blockGoal:`Cuatro semanas de más intensidad y menos repeticiones en sentadilla, press y peso muerto (4×4 → 5×3 → 4×2), con power clean a 2 repeticiones. La semana ${C.W0+3} descarga.`,
    coachNotes:'Los WODs son cortos a propósito: la prioridad es llegar fresco a las series pesadas. Marca «Muy duro» si no completas una serie: el bloque siguiente lo tiene en cuenta.'}}}

/* ================= BLOQUE 6 · HALTEROFILIA ================= */
function build6(D){const C=ctx(D,6);const {lift,lad,W,mk,why,pullS,t2bS,duS,two,optC,e1,prs}=C;
  const pc=e1('power_clean'),bs=e1('back_squat'),ratio=pc&&bs?pc/bs:null;const pcL=C.K.lifts.power_clean||{};
  let mode=ratio==null?'tech':ratio<0.6?'tech':ratio>0.7?'strength':'balanced';if(pcL.tech)mode='tech';
  const off=mode==='tech'?-5:mode==='strength'?0:0;const pulls=mode==='strength'&&!C.K.lifts.deadlift.pain&&!C.K.lifts.power_clean.pain;
  why('Halterofilia',(ratio==null?'Sin datos de clean y sentadilla: ':`Tu power clean es el ${Math.round(ratio*100)}% de tu sentadilla. `)+(mode==='tech'?'Prioridad técnica: porcentajes 5 puntos más bajos en los levantamientos sin marca propia o con «Técnica».':mode==='strength'?pulls?`Buena eficiencia: te limita la fuerza, así que añado clean pulls al 90–100% en la sesión ${two?'A':'C'}.`:'Te limita la fuerza, pero con molestia en el tirón no añado clean pulls.':'Equilibrado: porcentajes estándar.'));
  /* con marca propia manda la señal del levantamiento; el ratio del power clean solo decide cuando no la hay */
  const offOf=ref=>{const L=C.K.lifts[ref];return L.tech?-5:C.A.refs[ref]?0:off};
  C.useTrend(['hang_power_snatch','clean_jerk','front_squat','push_press']);C.gymWhy(['t2b','du']);
  if(C.K.level>1)why('Movimientos','Además de las versiones de potencia, practico con poco peso overhead squat, squat snatch, squat clean y split jerk.');
  why('Volumen','Más volumen de snatch y clean & jerk a cargas medias (65–80%), 2 sesiones por semana con barra. Semana 4: single pesado de cada uno y Grace.');
  if(!two&&!pulls)why('Peso muerto','Sin clean pulls en este bloque: la sesión C mantiene el peso muerto con 3 × 3 al 75%.');
  const cp=(w,sets)=>{const kg=pc?r25(pc*[0.9,0.95,1][w]):null;return{id:'e_cp',name:'Clean pull',move:'deadlift',detail:`${sets} × 3 al ${[90,95,100][w]}% de tu clean`+(kg?` · ≈ ${kgs(kg)} kg`:''),track:'sets',sets,reps:3,rpe:'7'}};
  const out=[];
  for(let w=0;w<4;w++){const dl=w===3;
    const hs=dl?C.test('hang_power_snatch',1,{name:'Hang power snatch'}):lift('hang_power_snatch',[8,8,10][w],2,[65,70,75][w],{off:offOf('hang_power_snatch'),emom:true,fixed:true,name:'Hang power snatch',note:'EMOM, 1 serie por minuto'});
    const fs=dl?lift('front_squat',3,3,65,{deload:true}):lift('front_squat',4,3,[75,78,81][w]);
    out.push(mk(w,'A',dl?'Test: snatch pesado':'Snatch y sentadilla frontal',dl?'Test · halterofilia':'Halterofilia · pierna',[wu('snatch',8,false),
      sk_('b2',dl?'Single pesado':'Snatch',dl?16:14,[hs,...(dl||hs.base?[]:[w===0||C.K.level<=1?{id:'e_ohs',name:'Overhead squat',move:'ohs',detail:'3 × 3 · ligero, pausa de 2″ abajo'}:{id:'e_ohs',name:'Squat snatch',moves:['snatch_balance','ohs'],detail:['','3 × 2 · ligero, recibe abajo','3 × 1 · RPE 6-7, recibe abajo'][w]}])],{format:dl?'Subir hasta un single técnico':'EMOM',notes:dl?'Solo cuenta si la técnica es buena: para cuando se rompa.':''}),
      st('b3','Fuerza',dl?8:11,[fs],{format:fmt(fs)}),...(two&&pulls&&!dl?[st('b5','Fuerza para el clean',7,[cp(w,3)])]:[]),
      W('b4',dl?'Motor suave':'AMRAP {M}′',dl?'{M}′ a ritmo cómodo':'AMRAP {M}′',dl?10:[8,9,10][w],dl?[{id:'w1',name:'Remo',detail:'250 m'},{id:'w2',name:'Sentadillas al aire',detail:'15'}]:[{id:'w1',name:'Hang power snatch',detail:C.L2('5 · 40/25 kg','5 · 25/15 kg')},{id:'w2',name:'Burpees',detail:'6'},{id:'w3',name:'Toes-to-bar',detail:'6 · '+t2bS}],'barra de 20/15 kg',{resultType:dl?'none':'rounds'}),cd('Hombros y muñecas')]));
    const cj=dl?C.test('clean_jerk',1,{name:'Clean & jerk'}):lift('clean_jerk',[5,6,5][w],2,[70,74,78][w],{off:offOf('clean_jerk'),fixed:true,name:'Clean & jerk',note:'power clean + push jerk'});
    const pp=dl?null:lift('push_press',4,3,[75,78,81][w]);
    const B=[wu('clean',8,false),sk_('b2',dl?'Single pesado':'Clean & jerk',dl?14:13,[cj,...(dl||cj.base||C.K.level<=1?[]:[w<2?{id:'e_sc',name:'Squat clean',moves:['hang_power_clean','front_squat'],detail:'3 × 2 · ligero, recibe en sentadilla'}:{id:'e_sc',name:'Split jerk',move:'push_press',detail:'3 × 2 · ligero, desde el rack'}])],{format:dl?'Subir hasta un single técnico':fmt(cj)}),...(pp?[st('b3','Fuerza',10,[pp],{format:fmt(pp)})]:[])];
    if(two&&!dl)B.push(sk_('b4','Double unders',5,[lad('g_du','du',w)]));
    B.push(dl?W('b5','Grace','30 clean & jerks por tiempo · cap 8′',8,[{id:'w1',name:'Clean & jerks',detail:'30 · Rx 61/43 kg'}],C.L2('40 kg','30 kg')+' o el 60% de tu single de hoy',{resultType:'time',benchmark:'grace',notes:'Benchmark de halterofilia: singles rápidos y técnicos.'})
      :W('b5',['EMOM {M}′','For time','AMRAP {M}′'][w],['EMOM {M}′','3 rondas · cap {M}′','AMRAP {M}′'][w],two?7:9,[[{id:'w1',name:'Min impares · Power cleans',detail:'3 · 60%'},{id:'w2',name:'Min pares · Double unders',detail:'25'+duS}],[{id:'w1',name:'Clean & jerks',detail:C.L2('5 · 50/35 kg','5 · 35/25 kg')},{id:'w2',name:'Dominadas',detail:'8 · '+pullS},{id:'w3',name:'Carrera',detail:'200 m'}],[{id:'w1',name:'Push jerks',detail:C.L2('5 · 50/35 kg','5 · 35/25 kg')},{id:'w2',name:'Box jumps',detail:'8 · 60/50 cm'},{id:'w3',name:'Wall balls',detail:'10 · 9/6 kg'}]][w],'barra de 30/20 kg',{resultType:['none','time','rounds'][w]}));
    B.push(cd('Muñecas, hombros y dorsal'));
    out.push(mk(w,'B',dl?'Test: clean & jerk y Grace':'Clean & jerk y push press',dl?'Test · halterofilia':'Halterofilia · empuje',B));
    if(!two){const c2=dl?null:pulls?cp(w,4):lift('deadlift',3,3,75,{fixed:true});
      out.push(mk(w,'C',dl?'Descarga: motor y movilidad':pulls?'Tirones y motor':'Peso muerto y motor',dl?'Descarga':'Cadena posterior · motor',[wu('post',7),
        ...(dl?[]:[st('b2',pulls?'Fuerza para el clean':'Fuerza · mantenimiento',12,[c2],{format:fmt(c2)}),sk_('b3','Toes-to-bar y comba',8,[lad('g_t2b','t2b',w),lad('g_du','du',w)])]),
        W('b4','Motor','{M}′ a ritmo constante',dl?20:[18,18,16][w],[{id:'w1',name:'Remo',detail:'500 m · '+C.pace(18)},{id:'w2',name:'Kettlebell swings',detail:'15 · 24/16 kg'},{id:'w3',name:'Double unders',detail:'30'+duS}],'kettlebell de 16 kg',{resultType:'rounds'}),cd(dl?'Movilidad completa':'Isquios y espalda baja',dl?10:5)],optC))}}
  return{analysis:C.A,decisions:C.R,sessions:C.fit(out),firstWeek:C.W0,meta:{blockName:'Bloque 6 · Halterofilia',
    blockGoal:`Cuatro semanas con más volumen de snatch y clean & jerk a cargas medias, con front squat y push press de apoyo. La semana ${C.W0+3} sube a un single técnico de cada uno y repite Grace.`,
    coachNotes:'En halterofilia la técnica manda: si una serie sale fea, márcala como «Técnica» y el algoritmo no sube la carga.'}}}

/* ================= BLOQUE 7 · SKILLS DE TUS OBJETIVOS ================= */
function build7(D){const C=ctx(D,7);const {lift,lad,W,mk,why,pullS,t2bS,duS,two,optC,goals,pmax,LV}=C;
  const P=[];const add=k=>{if(!P.includes(k))P.push(k)};
  for(const g of goals){const m=g==='Muscle-up en barra'?'bmu':/^Muscle-up/.test(g)?'mu':null;
    if(m){const [mp,md]=muNeed(m),nm=G.LADDERS[m].label;if((pmax||0)>=mp&&C.M.dip>=md)add(m);else{if((pmax||0)<mp)add('pull');if(C.M.dip<md)add('dip');why('Muscle-up',`${nm} es tu objetivo, pero pide ${mp} dominadas estrictas (tienes ${pmax??0}) y ${md} fondos (tienes ${C.M.dip}): priorizo lo que falta.`)}}
    if(g==='Handstand push-ups')add('hspu');if(g==='Primera dominada estricta')add('pull');if(g==='Kipping y toes-to-bar'){add('t2b');add('pull')}if(g==='Double-unders')add('du')}
  const fromGoals=P.length;for(const k of ['pull','t2b','du','dip'])add(k);
  const [p0,p1,p2,p3]=P;
  why('Prioridades',(fromGoals?'Según tus objetivos del perfil: ':'No hay skills en tus objetivos: trabajo las básicas. ')+`principal ${G.LADDERS[p0].label} (2 veces por semana), después ${G.LADDERS[p1].label} y ${G.LADDERS[p2].label}.`+(two?` Con 2 días, cada sesión lleva 2 skills: ${G.LADDERS[p2].label} y ${G.LADDERS[p3].label} se alternan por semanas en la A, y el press de la B baja a 2 series.`:''));
  C.gymWhy([p0,p1,p2,p3]);C.useTrend(['back_squat','strict_press','deadlift']);
  why('Fuerza','Mantenimiento: 3 × 3 al 80% para no perder lo ganado en la fase 2.');
  const out=[];
  for(let w=0;w<4;w++){
    if(w<3){const sq=lift('back_squat',3,3,80);
      out.push(mk(w,'A',`${G.LADDERS[p0].label} y sentadilla`,'Gimnásticos · pierna',[wu('gym'),
        sk_('b2','Skill principal',w===2?12:14,[lad('g_'+p0,p0,w),lad('g_'+(two&&w%2?p3:p2),two&&w%2?p3:p2,w)],{format:'En fresco · calidad antes que cantidad',notes:'Para cada serie antes de que se rompa la técnica.'}),
        st('b3','Fuerza · mantenimiento',10,[sq],{format:fmt(sq)}),
        w===2?W('b4','Cindy','AMRAP 20′',20,[{id:'w1',name:'Dominadas',detail:'5 · '+pullS},{id:'w2',name:'Flexiones',detail:'10'},{id:'w3',name:'Sentadillas al aire',detail:'15'}],'ring rows y flexiones en cajón',{benchmark:'cindy',notes:'Compara con el bloque 3.'}):W('b4',['AMRAP {M}′','EMOM {M}′','For time'][w],['AMRAP {M}′','EMOM {M}′','4 rondas · cap {M}′'][w],12,[[{id:'w1',name:'Dominadas',detail:'5 · '+pullS},{id:'w2',name:'Flexiones',detail:'10'},{id:'w3',name:'Box jumps',detail:'10 · 60/50 cm'}],[{id:'w1',name:'Min 1 · Toes-to-bar',detail:'8 · '+t2bS},{id:'w2',name:'Min 2 · Double unders',detail:'30'+duS},{id:'w3',name:'Min 3 · Wall balls',detail:'12 · 9/6 kg'}],[{id:'w1',name:'Carrera',detail:'200 m'},{id:'w2',name:'Dominadas',detail:'8 · '+pullS},{id:'w3',name:'Burpees',detail:'8'}]][w],'ring rows y knee raises',{resultType:['rounds','none','time'][w]}),cd('Hombros y dorsal')]));
      const pr=lift('strict_press',two?2:3,3,80,two?{fixed:true}:{});
      const B=[wu('upper'),sk_('b2','Skills',13,[lad('g_'+p1,p1,w),lad('g_'+p0+'2',p0,w)],{format:'En fresco'}),st('b3','Fuerza · mantenimiento',10,[pr],{format:fmt(pr)})];
      B.push(W('b5','AMRAP {M}′','AMRAP {M}′',two?8:10,[{id:'w1',name:'Power cleans',detail:C.L2('5 · 50/35 kg','5 · 35/25 kg')},{id:'w2',name:'Toes-to-bar',detail:'6 · '+t2bS},{id:'w3',name:'Remo',detail:'10/8 cal'}],'power clean a 30 kg'),cd('Muñecas y hombros'));
      out.push(mk(w,'B',`${G.LADDERS[p1].label} y press`,'Gimnásticos · empuje',B));
      if(!two){const dt=lift('deadlift',3,3,80);
        out.push(mk(w,'C',`${G.LADDERS[p3].label} y motor`,'Gimnásticos · motor',[wu('motor',7,false),sk_('b2',G.LADDERS[p3].label,7,[lad('g_'+p3,p3,w)]),st('b3','Fuerza · mantenimiento',9,[dt],{format:fmt(dt)}),
          W('b4','Motor','{M}′ a ritmo constante',[18,20,20][w],[{id:'w1',name:'Remo',detail:'400 m · '+C.pace(20)},{id:'w2',name:'Double unders',detail:'40'+duS},{id:'w3',name:'Sentadillas al aire',detail:'15'}],'simples en vez de dobles',{resultType:'rounds'}),cd('Isquios y espalda baja')],optC))}
    }else{
      out.push(mk(w,'A','Test de dominadas y motor suave','Descarga · test',[wu('gym'),sk_('b2','Tests',6,[{id:'t1',name:'Dominadas estrictas máx.',detail:'1 serie',track:'value',ref:'max_strict_pullups'},...(two?[{id:'t3',name:'Double unders seguidos máx.',detail:'mejor de 3 intentos',track:'value',ref:'max_du'}]:[])]),
easy('b3',15)(C),cd('Hombros y dorsal')]));
      out.push(mk(w,'B','Tests: toes-to-bar y fuerza ligera','Descarga · test',[wu('upper'),sk_('b2','Test de toes-to-bar y empuje',7,[{id:'t2',name:'Toes-to-bar seguidos máx.',detail:'1 serie',track:'value',ref:'max_t2b'},...(P.slice(0,4).map(k=>SKILL_T[k]&&k).filter(Boolean).slice(0,1).flatMap(k=>skillTest(C,k)))]),
        sk_('b3','Skill principal · demostración',8,[lad('g_'+p0+'t',p0,2)],{notes:'Comprueba hasta dónde has llegado este bloque.'}),st('b4','Fuerza · descarga',8,[lift('strict_press',2,3,70,{deload:true})]),cd('Muñecas y hombros')]));
      if(!two)out.push(mk(w,'C','Test: double unders y motor suave','Descarga · test',[wu('motor',7,false),sk_('b2','Test de double unders',5,[{id:'t3',name:'Double unders seguidos máx.',detail:'mejor de 3 intentos',track:'value',ref:'max_du'}]),
        W('b3','Motor suave','{M}′ a ritmo de conversación',20,[{id:'w1',name:'Remo',detail:'500 m'},{id:'w2',name:'Sentadillas al aire',detail:'15'},{id:'w3',name:'Plancha',detail:'30″'}],'',{resultType:'none'}),cd('Movilidad completa',8)],optC))}}
  return{analysis:C.A,decisions:C.R,sessions:C.fit(out),firstWeek:C.W0,meta:{blockName:'Bloque 7 · Skills de tus objetivos',
    blockGoal:`Cuatro semanas centradas en ${G.LADDERS[p0].label.toLowerCase()} (dos veces por semana) y ${G.LADDERS[p1].label.toLowerCase()}, con fuerza de mantenimiento. La semana ${C.W0+2} hace Cindy y la ${C.W0+3} repite los tests de gimnásticos.`,
    coachNotes:'Los skills van siempre en fresco, al principio de la sesión. '+LADDER_TXT}}}

/* ================= BLOQUE 8 · MOTOR Y MANTENIMIENTO ================= */
const name8=sum=>sum?'Verano: motor y mantenimiento':'Motor y mantenimiento';
function build8(D){const C=ctx(D,8);const {lift,lad,W,mk,why,pullS,t2bS,duS,two,optC}=C,sum=RU.isSummer(D.startDate,D.breaks);
  C.useTrend(['back_squat','power_clean','strict_press']);C.gymWhy(['pull','du']);
  why('Estructura',`${two?'Dos sesiones':'A y B'} de menos de 50′: fuerza de mantenimiento corta y un METCON largo de motor.${two?'':' La C es un aeróbico suave con peso muerto de mantenimiento.'} Si un día no tienes box, abre la sesión y elige «Sin box».`);
  const out=[];
  for(let w=0;w<4;w++){const dl=w===3;
    const sq=lift('back_squat',3,3,dl?70:[75,78,80][w],{deload:dl});
    out.push(mk(w,'A',dl?'Descarga: sentadilla ligera':w===2?'Sentadilla y Helen':'Sentadilla y motor','Pierna · motor',[wu('legs',7),st('b2','Fuerza · mantenimiento',10,[sq],{format:fmt(sq)}),sk_('b3',dl?'Dominadas · descarga':'Dominadas',6,[lad('g_pull','pull',w)]),
      dl?easy('b4',15)(C):w===2?W('b4','Helen','3 rondas por tiempo · cap 15′',15,[{id:'w1',name:'Carrera',detail:'400 m'},{id:'w2',name:'Kettlebell swings',detail:'21 · 24/16 kg'},{id:'w3',name:'Dominadas',detail:'12 · '+pullS}],'kettlebell de 16 kg y ring rows',{resultType:'time',benchmark:'helen',notes:'Benchmark de motor: anota el tiempo para compararte más adelante.'})
        :W('b4',['AMRAP {M}′','For time','AMRAP {M}′'][w],['AMRAP {M}′','5 rondas · cap {M}′','AMRAP {M}′'][w],[18,20,22][w],[[{id:'w1',name:'Carrera',detail:'400 m'},{id:'w2',name:'Air squats',detail:'20'},{id:'w3',name:'Flexiones',detail:'10'}],[{id:'w1',name:'Remo',detail:'500 m'},{id:'w2',name:'Wall balls',detail:'15 · 9/6 kg'},{id:'w3',name:'Burpees',detail:'10'}],[{id:'w1',name:'Carrera',detail:'200 m'},{id:'w2',name:'Kettlebell swings',detail:'15 · 24/16 kg'},{id:'w3',name:'Dominadas',detail:'6 · '+pullS},{id:'w4',name:'Zancadas',detail:'12'}]][w],'menos reps y kettlebell de 16 kg',{resultType:['rounds','time','rounds'][w]}),cd('Cadera y tobillo')]));
    const pc=lift('power_clean',4,2,dl?60:[70,73,75][w],{deload:dl,fixed:true}),pr=lift('strict_press',3,3,dl?70:[75,78,80][w],{deload:dl});
    out.push(mk(w,'B',dl?'Descarga: clean, press y comba':'Clean, press y comba','Halterofilia · empuje · motor',[wu('clean',7,false),sk_('b2','Power clean',9,[pc],{format:fmt(pc)}),st('b3','Fuerza · mantenimiento',8,[pr],{format:fmt(pr)}),sk_('b4','Double unders',5,[lad('g_du','du',w)]),
      W('b5',dl?'Motor suave':'Intervalos',dl?'{M}′ a ritmo cómodo':['5 × 3′ · 1′ descanso','4 × 4′ · 1′ descanso','3 × 6′ · 1′ descanso'][w],dl?12:[19,19,20][w],[{id:'w1',name:'Bici o remo',detail:'12/10 cal'},{id:'w2',name:'Double unders',detail:'30'+duS},{id:'w3',name:'Toes-to-bar',detail:'6 · '+t2bS}],'simples y knee raises',{resultType:dl?'none':'reps'}),cd('Hombros y muñecas')]));
    if(!two){const dt=lift('deadlift',dl?2:3,3,dl?65:75,{deload:dl,fixed:true});
      out.push(mk(w,'C',dl?'Descarga: motor suave':'Peso muerto y motor largo','Cadena posterior · aeróbico',[wu('post',7),st('b2','Fuerza · mantenimiento',10,[dt],{format:fmt(dt)}),
        W('b3','Motor largo','{M}′ a ritmo de conversación',[22,24,24,15][w],[{id:'w1',name:'Carrera',detail:'800 m'},{id:'w2',name:'Remo',detail:'500 m · '+C.pace(30)},{id:'w3',name:'Snatch alterno con mancuerna',detail:'10 · 15/10 kg'}],'bici en vez de carrera',{resultType:'rounds',notes:'Debes poder hablar en frases cortas.'}),cd('Isquios y gemelos')],optC))}}
  return{analysis:C.A,decisions:C.R,sessions:C.fit(out),firstWeek:C.W0,meta:{blockName:'Bloque 8 · '+name8(sum),
    blockGoal:`Cuatro semanas para mantener la fuerza y ganar motor con METCONs de 18–22′. La semana ${C.W0+2} hace Helen y la ${C.W0+3} descarga.`,
    coachNotes:'¿De viaje o sin box? Abre la sesión y elige «Sin box»: cambia todo a peso corporal y puedes deshacerlo.'}}}

/* ================= BLOQUE 9 · FUERZA MÁXIMA ================= */
const W9=[{s:5,r:3,p:82},{s:4,r:2,p:87},{s:3,r:1,p:92}];
function build9(D,n){const C=ctx(D,n);const {lift,test,lad,W,mk,why,pullS,t2bS,duS,two,optC}=C;
  C.useTrend(['back_squat','strict_press','deadlift','push_press']);C.gymWhy(['pull','t2b','du']);
  why('Intensidad','Pico de fuerza: 5×3 al 82%, 4×2 al 87% y 3 singles al 92% con una serie de vuelta al 80% (press, 2 puntos menos; peso muerto, menos series). La semana 4 busca nuevos 1RM.');
  const out=[];
  for(let w=0;w<4;w++){const t=w===3,Q=W9[Math.min(w,2)];
    const main=ref=>{if(t)return test(ref,1);const q=RU.scheme(ref,Q.s,Q.p);return lift(ref,q.s,Q.r,q.p,{})};
    /* semana 3: singles al 92% y, como ejercicio aparte con sus kilos, la serie de vuelta al 80% */
    const back=(ref,m)=>w===2&&!m.base?[lift(ref,1,3,RU.scheme(ref,1,80).p,{fixed:true,id:'e_'+ref+'_bo',name:NM[ref]+' · serie de vuelta'})]:[];
    const fm=(m,b)=>fmt(m)+(b.length?' + '+fmt(b[0]):'');
    const sq=main('back_squat'),sqB=back('back_squat',sq);
    out.push(mk(w,'A',t?'Test: 1RM de sentadilla':'Sentadilla máxima y dominadas',t?'Test · pierna':'Pierna · tirón',[wu('legs',9),st('b2',t?'Test de fuerza':'Fuerza',t?20:18,[sq,...sqB],{format:t?'Subir hasta 1RM':fm(sq,sqB),notes:t?'Último calentamiento al 90% de tu marca y luego saltos de 2,5–5 kg.':'Descansa 3′ entre series.'}),
      ...(t?[sk_('b3','Test de dominadas',5,[{id:'t1',name:'Dominadas estrictas máx.',detail:'1 serie',track:'value',ref:'max_strict_pullups'}])]:[sk_('b3','Dominadas',7,[lad('g_pull','pull',w)])]),
      W('b4',t?'Motor suave':'AMRAP {M}′',t?'{M}′ a ritmo cómodo':'AMRAP {M}′',t?8:[8,7,6][w],t?[{id:'w1',name:'Bici',detail:'10/8 cal'},{id:'w2',name:'Sentadillas al aire',detail:'10'}]:[{id:'w1',name:'Box jumps',detail:'6 · 60/50 cm'},{id:'w2',name:'Toes-to-bar',detail:'6 · '+t2bS},{id:'w3',name:'Remo',detail:'8/6 cal'}],'step-ups y knee raises',{resultType:t?'none':'rounds'}),cd('Cadera y tobillo')]));
    const pr=main('strict_press'),prB=back('strict_press',pr);
    const B=[wu('upper'),st('b2',t?'Test de fuerza':'Fuerza',t?16:15,[pr,...prB],{format:t?'Subir hasta 1RM':fm(pr,prB)}),...(t?[]:[st('b3','Accesorio',8,[lift('push_press',3,3,[78,82,85][w],{fixed:true})])])];
    if(two&&!t)B.push(sk_('b4','Double unders',5,[lad('g_du','du',w)]));
    B.push(W('b5',t?'Motor suave':'EMOM {M}′',t?'{M}′ a ritmo cómodo':'EMOM {M}′',t?8:8,t?[{id:'w1',name:'Remo',detail:'500 m'}]:[{id:'w1',name:'Min impares · Flexiones',detail:'10'},{id:'w2',name:'Min pares · Double unders',detail:'25'+duS}],'flexiones en cajón y simples',{resultType:'none'}),cd('Hombros y dorsal'));
    out.push(mk(w,'B',t?'Test: 1RM de press':'Press máximo y push press',t?'Test · empuje':'Empuje',B));
    if(!two){const dt=main('deadlift'),dtB=back('deadlift',dt);
      out.push(mk(w,'C',t?'Test: 1RM de peso muerto':'Peso muerto máximo','Cadena posterior',[wu('post',8),st('b2',t?'Test de fuerza':'Fuerza',t?18:16,[dt,...dtB],{format:t?'Subir hasta 1RM':fm(dt,dtB)}),...(t?[]:[sk_('b3','Toes-to-bar',6,[lad('g_t2b','t2b',w)])]),
        W('b4','Motor suave','{M}′ a ritmo de conversación',t?10:14,[{id:'w1',name:'Bici o remo',detail:'2′ · '+C.pace(30)},{id:'w2',name:'Plancha',detail:'30″'}],'',{resultType:'none'}),cd('Isquios y espalda baja')],optC))}}
  return{analysis:C.A,decisions:C.R,sessions:C.fit(out),firstWeek:C.W0,meta:{blockName:`Bloque ${n} · Fuerza máxima`,
    blockGoal:`Tres semanas de pico de fuerza (5×3 → 4×2 → singles al 92%) y una semana ${C.W0+3} para buscar nuevos 1RM en sentadilla, press y peso muerto.`,
    coachNotes:'Los WODs son mínimos para que llegues fresco. En la semana de test, si un intento sale lento pero limpio, para ahí: no hace falta fallar.'}}}

/* ================= BLOQUE 10 · POTENCIA Y HALTEROFILIA PESADA ================= */
function build10(D,n){const C=ctx(D,n);const {lift,test,lad,W,mk,why,pullS,t2bS,duS,two,optC}=C;
  C.useTrend(['power_clean','hang_power_snatch','front_squat','push_press','clean_jerk']);C.gymWhy(['t2b','du','pull']);
  why('Intensidad','Cargas altas en power clean (78 → 84 → 88%) y hang power snatch (75 → 80 → 85%), con singles en las semanas 2 y 3. Clean & jerk técnico (65 → 72 → 78%) en las tres semanas para llegar preparado al test. Semana 4: 1RM de power clean, hang power snatch y clean & jerk.');
  const out=[];
  for(let w=0;w<4;w++){const t=w===3;
    const pc=t?test('power_clean',1):lift('power_clean',[5,6,5][w],[2,1,1][w],[78,84,88][w],{fixed:true}),fs=t?null:lift('front_squat',[4,4,3][w],[3,2,2][w],[78,83,86][w]);
    out.push(mk(w,'A',t?'Test: 1RM de power clean':'Power clean pesado','Halterofilia · pierna',[wu('clean',9,false),sk_('b2',t?'Test':'Power clean',t?18:15,[pc],{format:t?'Subir hasta 1RM':fmt(pc)}),...(fs?[st('b3','Fuerza',11,[fs],{format:fmt(fs)})]:[]),
      ...(two&&!t?[sk_('b5','Double unders',5,[lad('g_du','du',w)])]:[]),
      W('b4',t?'Motor suave':'For time',t?'{M}′ a ritmo cómodo':'21-15-9 · cap {M}′',t?10:8,t?[{id:'w1',name:'Remo',detail:'250 m'},{id:'w2',name:'Flexiones',detail:'10'}]:[{id:'w1',name:'Box jumps',detail:'60/50 cm'},{id:'w2',name:'Toes-to-bar',detail:t2bS}],'step-ups y knee raises',{resultType:t?'none':'time'}),cd('Cadera y muñecas')]));
    const hs=t?test('hang_power_snatch',1,{name:'Hang power snatch'}):lift('hang_power_snatch',[5,6,5][w],[2,1,1][w],[75,80,85][w],{fixed:true,name:'Hang power snatch'}),pp=t?test('clean_jerk',1,{name:'Clean & jerk'}):lift('push_press',4,3,[78,82,85][w]);
    const cj=t?null:lift('clean_jerk',[4,4,3][w],[2,1,1][w],[65,72,78][w],{fixed:true,name:'Clean & jerk',note:'power clean + push jerk, técnico'});
    const B=[wu('snatch',9,false),sk_('b2',t?'Test':'Snatch',t?14:13,[hs],{format:t?'Subir hasta 1RM':fmt(hs)}),...(cj?[sk_('b4','Clean & jerk',8,[cj],{format:fmt(cj)})]:[]),st('b3',t?'Test':'Fuerza',t?14:10,[pp],{format:t?'Subir hasta 1RM':fmt(pp)})];
    B.push(W('b5',t?'Motor suave':'EMOM {M}′',t?'{M}′ a ritmo cómodo':'EMOM {M}′',t?6:8,t?[{id:'w1',name:'Bici',detail:'8/6 cal'}]:[{id:'w1',name:'Min impares · Power snatch ligero',detail:C.L2('3 · 40/25 kg','3 · 25/15 kg')},{id:'w2',name:'Min pares · Burpees',detail:'7'}],'barra vacía',{resultType:'none'}),cd('Hombros y muñecas'));
    out.push(mk(w,'B',t?'Test: snatch y clean & jerk':'Snatch pesado y push press',t?'Test · halterofilia':'Halterofilia · empuje',B));
    if(!two)out.push(mk(w,'C',t?'Descarga: motor y movilidad':'Potencia y motor',t?'Descarga':'Potencia · motor',[wu('post',7),
      ...(t?[]:[st('b2','Potencia',8,[{id:'e_bj',name:'Box jumps altos',move:'box_jump',detail:'5 × 3 · máxima altura, baja andando'},{id:'e_kb',name:'Kettlebell swings pesados',move:'kb_swing_ru',detail:'4 × 10 · 32/20 kg'}]),sk_('b3','Gimnásticos',7,[lad('g_t2b','t2b',w),lad('g_pull','pull',w)])]),
      W('b4','Motor','{M}′ a ritmo constante',t?20:16,[{id:'w1',name:'Remo',detail:'500 m · '+C.pace(16)},{id:'w2',name:'Dominadas',detail:'8 · '+pullS},{id:'w3',name:'Double unders',detail:'30'+duS}],'ring rows y simples',{resultType:'rounds'}),cd(t?'Movilidad completa':'Isquios y espalda baja',t?10:5)],optC))}
  return{analysis:C.A,decisions:C.R,sessions:C.fit(out),firstWeek:C.W0,meta:{blockName:`Bloque ${n} · Potencia y halterofilia pesada`,
    blockGoal:`Tres semanas de cargas altas en power clean y hang power snatch, con front squat, push press y clean & jerk técnico. La semana ${C.W0+3} busca nuevos 1RM de power clean, hang power snatch y clean & jerk.`,
    coachNotes:'Singles pesados con 90″–2′ de descanso. Si fallas dos veces el mismo peso, baja un 5% y termina las series ahí.'}}}

/* ================= BLOQUE 11 · METCONs LARGOS E INTENSOS ================= */
function build11(D,n){const C=ctx(D,n);const {lift,lad,W,mk,why,pullS,t2bS,duS,two,optC,prs}=C;
  C.useTrend(['back_squat','deadlift','strict_press']);C.gymWhy(['t2b','du','pull']);
  const cal=prs.calibracion_1&&prs.calibracion_1.best;
  why('METCONs',`WODs que crecen de 16 a 30′ en 3 semanas. Ritmo: ${C.split?`remo a ${fmtT(C.split+RU.rowOff(8))}/500 m en intervalos de 8′ y a ${fmtT(C.split+RU.rowOff(30))}/500 m en el motor largo`:'7/10 al principio y aprieta el último tercio'}${cal?`; tu Calibración (${Math.floor(cal/1000)} rondas) indica que puedes ir Rx en la mayoría`:''}.`);
  why('Fuerza','Mantenimiento corto: 3 × 3 al 80% en 10′, para dejar el tiempo al METCON.');
  const out=[];
  for(let w=0;w<4;w++){const dl=w===3;
    const sq=lift('back_squat',3,3,dl?70:80,{deload:dl});
    out.push(mk(w,'A',dl?'Descarga: sentadilla ligera':'Sentadilla y METCON largo',dl?'Descarga':'Pierna · METCON',[wu('legs',7),st('b2','Fuerza · mantenimiento',10,[sq],{format:fmt(sq)}),
      dl?easy('b3',15)(C)
        :W('b3',['AMRAP {M}′','For time','AMRAP {M}′'][w],['AMRAP {M}′','Chipper · cap {M}′','AMRAP {M}′'][w],[16,22,28][w],[[{id:'w1',name:'Carrera',detail:'400 m'},{id:'w2',name:'Thrusters',detail:C.L2('12 · 35/25 kg','12 · 25/15 kg')},{id:'w3',name:'Dominadas',detail:'9 · '+pullS}],[{id:'w1',name:'Remo',detail:'1.000 m'},{id:'w2',name:'Wall balls',detail:'50 · 9/6 kg'},{id:'w3',name:'Toes-to-bar',detail:'30 · '+t2bS},{id:'w4',name:'Kettlebell swings',detail:'40 · 24/16 kg'},{id:'w5',name:'Burpees',detail:'30'},{id:'w6',name:'Carrera',detail:'800 m'}],[{id:'w1',name:'Bici o remo',detail:'15/12 cal'},{id:'w2',name:'Box jumps',detail:'12 · 60/50 cm'},{id:'w3',name:'Power cleans',detail:C.L2('8 · 50/35 kg','8 · 35/25 kg')},{id:'w4',name:'Double unders',detail:'40'+duS}]][w],'menos carga y reps hasta mantener el ritmo',{resultType:['rounds','time','rounds'][w],notes:'Empieza a ritmo 7/10; aprieta solo en el último tercio.'}),cd('Cadera y dorsal')]));
    const pr=lift('strict_press',3,3,dl?70:80,{deload:dl});
    const B=[wu('upper',7),st('b2','Fuerza · mantenimiento',9,[pr],{format:fmt(pr)})];
    if(two&&!dl)B.push(sk_('b3','Gimnásticos',5,[lad('g_t2b','t2b',w)]));
    B.push(dl?CIN(C,12):w===2?W('b4','Karen','150 wall balls por tiempo · cap 15′',15,[{id:'w1',name:'Wall balls',detail:'150 · 9/6 kg'}],'wall ball de 6/4 kg',{resultType:'time',benchmark:'karen',notes:'Series cortas desde el principio: 15 + descanso breve.'})
      :W('b4',['EMOM {M}′','Intervalos','For time'][w],['EMOM {M}′ · 6 rondas','3 × 8′ · 2′ descanso','5 rondas · cap {M}′'][w],[18,28,26][w],[[{id:'w1',name:'Min 1 · Remo',detail:'14/11 cal'},{id:'w2',name:'Min 2 · Toes-to-bar',detail:'8 · '+t2bS},{id:'w3',name:'Min 3 · Push press',detail:C.L2('8 · 40/30 kg','8 · 30/20 kg')}],[{id:'w1',name:'Carrera',detail:'400 m'},{id:'w2',name:'Dominadas',detail:'10 · '+pullS},{id:'w3',name:'Wall balls',detail:'15 · 9/6 kg'},{id:'w4',name:'Kettlebell swings',detail:'máx. en el tiempo restante'}],[{id:'w1',name:'Remo',detail:'500 m'},{id:'w2',name:'Burpees',detail:'12'},{id:'w3',name:'Sentadilla frontal',detail:C.L2('10 · 50/35 kg','10 · 35/25 kg')}]][w],'escala la carga, no el ritmo',{resultType:['none','reps','time'][w]}));
    B.push(cd('Hombros y dorsal'));
    out.push(mk(w,'B',dl?'Descarga: press y Cindy suave':w===2?'Press y Karen':'Press e intervalos largos',dl?'Descarga':'Empuje · METCON',B));
    if(!two)out.push(mk(w,'C',dl?'Descarga: motor suave':'Motor largo','Aeróbico',[wu('motor',7,false),...(dl?[]:[sk_('b2','Comba',5,[lad('g_du','du',w)])]),
      W('b3','Motor largo','{M}′ a ritmo de conversación',dl?20:[26,30,30][w],[{id:'w1',name:'Remo',detail:'500 m · '+C.pace(30)},{id:'w2',name:'Carrera',detail:'400 m'},{id:'w3',name:'Double unders',detail:'40'+duS},{id:'w4',name:'Zancadas',detail:'16'}],'bici y simples',{resultType:'rounds',notes:'Debes poder hablar en frases cortas.'}),cd('Isquios y gemelos')],optC));}
  return{analysis:C.A,decisions:C.R,sessions:C.fit(out),firstWeek:C.W0,meta:{blockName:`Bloque ${n} · METCONs largos e intensos`,
    blockGoal:`Tres semanas de METCONs de 16 a 30′ para ganar capacidad y ritmo, con fuerza de mantenimiento. La semana ${C.W0+2} hace Karen y la ${C.W0+3} descarga.`,
    coachNotes:'La clave es el ritmo: si la primera ronda te deja sin aire, escala. Marca «Me sobró» o «No terminé» en el WOD: el algoritmo ajusta la duración.'}}}

/* ================= BLOQUE 12 · TEST FINAL Y DESCARGA ================= */
function build12(D){const C=ctx(D,12);const {lift,test,W,mk,why,pullS,duS,two,optC,prs}=C;
  why('Estructura','Semana 1: taper, poco volumen con singles y dobles rápidos para llegar fresco. Semana 2: 1RM de sentadilla, press y peso muerto, y Calibración aparte. Semana 3: 1RM de power clean, Fran y remo 2.000 m, cada uno en su sesión. Semana 4: descarga.');
  const cmp=[];for(const id of ['back_squat','deadlift','strict_press','max_strict_pullups','fran','row_2k']){const p=prs[id];const h=p&&p.history&&p.history.filter(x=>!x.scaled);if(h&&h.length>1)cmp.push(id)}
  why('Comparación',cmp.length?`Ya tienes ${cmp.length===1?'un test':cmp.length+' tests'} con marca anterior: la pestaña Marcas te enseñará cuánto has mejorado en el año.`:'Tras los tests, la pestaña Marcas compara con tus primeras marcas del año.');
  C.useTrend(['back_squat','strict_press','deadlift','power_clean']);
  const noDl=!C.trained('deadlift');if(noDl)why('Tests','No has entrenado peso muerto en los 3 últimos bloques: no hago un 1RM sin preparación previa.');
  {const k=skillTest(C)[0];if(k)why('Skill del año',`${k.name}: lo has entrenado, así que también se mide.`)}
  if(two)why('Frecuencia','En las semanas de tests la sesión C queda como opcional para que puedas completar todos los tests.');
  const T={fixed:true},out=[],sq=lift('back_squat',3,2,80,T),pr=lift('strict_press',3,2,78,T),dt=lift('deadlift',2,2,78,T),pc=lift('power_clean',4,1,80,T);
  out.push(mk(0,'A','Taper: sentadilla y press rápidos','Taper · fuerza',[wu('legs',9),st('b2','Sentadilla',12,[sq],{format:fmt(sq),notes:'Pocas series y barra rápida. Debes acabar con ganas de más.'}),st('b3','Press',9,[pr],{format:fmt(pr)}),easy('b4',8)(C),cd('Cadera y hombros')]));
  out.push(mk(0,'B',noDl?'Taper: clean rápido':'Taper: clean y peso muerto rápidos','Taper · halterofilia',[wu('clean',9,false),sk_('b2','Power clean',10,[pc],{format:fmt(pc)}),...(noDl?[]:[st('b3','Peso muerto',9,[dt],{format:fmt(dt)})]),easy('b4',8)(C),cd('Isquios y dorsal')]));
  out.push(...strengthTests({...C,optC:two||optC},1,'Test final'));
  const pt=test('power_clean',1);
  out.push(mk(2,'A','Test final: power clean','Test · halterofilia',[wu('clean',9,false),sk_('b2','Test',18,[pt],{format:'Subir hasta 1RM'}),easy('b3',10)(C),cd('Hombros y dorsal')]));
  out.push(mk(2,'B','Test final: Fran','Test · benchmark',[wu('upper',10),sk_('b2','Preparación',8,[{id:'e_p1',name:'Thrusters',move:'thruster',detail:'3 × 3 · subiendo hasta tu peso de Fran'},{id:'e_p2',name:'Kip swings',move:'kip_swing',detail:'2 × 5'}]),
    W('b3','Fran','21-15-9 por tiempo · cap 10′',10,[{id:'w1',name:'Thrusters',detail:'Rx 43/30 kg'},{id:'w2',name:'Dominadas',detail:pullS}],C.L2('30 kg y ring rows','20 kg y ring rows'),{resultType:'time',benchmark:'fran',notes:'Compara tu tiempo con el del bloque 1.'}),cd('Hombros y dorsal',8)]));
  out.push(mk(2,'C','Test final: remo 2.000 m','Test · motor',[wu('motor',10,false),ROW2K(C,'b2'),cd('Remo muy suave + isquios',8)],two||optC));
  out.push(mk(3,'A','Descarga: movimiento suave','Descarga',[wu('legs',8),st('b2','Fuerza ligera',10,[lift('back_squat',3,3,55,{deload:true}),lift('strict_press',3,5,55,{deload:true,id:'e_pr2'})]),
    W('b3','Motor suave','{M}′ a ritmo de conversación',15,[{id:'w1',name:'Remo o bici',detail:'2′'},{id:'w2',name:'Sentadillas al aire',detail:'10'},{id:'w3',name:'Flexiones',detail:'8'},{id:'w4',name:'Plancha',detail:'30″'}],'',{resultType:'none'}),cd('Movilidad completa',10)]));
  out.push(mk(3,'B','Juego libre: lo que más te guste','Descarga · técnica',[wu('clean',8,false),sk_('b2','Técnica',10,[{id:'e_t1',name:'Hang power clean',move:'hang_power_clean',detail:'5 × 2 · ligero, solo técnica'},{id:'e_t2',name:'Double unders',move:'double_under',detail:'5′ de práctica'+duS}]),
    W('b3','Partner WOD','{M}′ por parejas, ritmo cómodo',12,[{id:'w1',name:'Wall balls',detail:'10'},{id:'w2',name:'Toes-to-bar',detail:'5 · '+C.t2bS},{id:'w3',name:'Remo',detail:'10 cal'}],'',{resultType:'none'}),cd('Estiramientos',8)],true));
  return{analysis:C.A,decisions:C.R,sessions:C.fit(out),firstWeek:C.W0,meta:{blockName:'Bloque 12 · Test final y descarga',
    blockGoal:`Una semana de taper (${C.W0}), dos de tests repartidos (${C.W0+1} y ${C.W0+2}) y una de descarga para cerrar el año.`,
    coachNotes:'En la semana de taper no busques nada pesado: el objetivo es llegar fresco. Compara cada test con enero en la pestaña Marcas.'}}}

/* ---------- explicación del algoritmo de cada bloque ---------- */
const COMMON='<b>Igual que en los bloques anteriores:</b> las reglas de cansancio (series ±1), frecuencia (2 o 3 sesiones), clases del box, molestias (variante segura por RPE y movimientos cambiados en los WODs), «Técnica» (no sube la carga), WODs a tu medida y presupuesto de 55′.';
const LADDER='<b>Gimnásticos:</b> cada escalera sigue en el nivel que alcanzaste, o en el de tu último test si es mayor. '+LADDER_TXT;
const TREND='<b>Cargas:</b> parten de tu 1RM estimado de referencia (tus registros; si no hay, tu perfil). Es el mejor dato de tus 2 últimos bloques, no tu récord histórico, que se queda en Marcas. Si subió, los kilos ya lo recogen y no se suman puntos; si bajó, empieza 2,5 puntos más abajo. Tu feedback suma o resta como en el bloque 2. <b>Límites:</b> los kilos no suben más de un 7,5% de un bloque a otro, cada número de repeticiones tiene su % máximo (1: 97, 2: 93, 3: 90, 4: 86, 5: 83) y las bajadas se paran en el 55% o a 15 puntos del % base.';
const EXPLAIN={
 4:[TREND,'<b>Semanas 1–3:</b> sentadilla 4×4 (75 → 81%), power clean 5×2, press 4×4 y peso muerto 3×4, con WODs de 12–13′ y un día de intervalos. En la semana 3 se repiten Fran y, si haces la C, el remo 2.000 m.',LADDER,'<b>Semana 4:</b> 3RM de los básicos, dominadas y Calibración, sin mezclar un máximo con un benchmark intenso. Con 2 días, el remo 2.000 m queda en una C opcional.',COMMON],
 5:[TREND,'<b>Ondas:</b> 4×4 al 80%, 5×3 al 84% y 4×2 al 88% en sentadilla. El press va 2 puntos por debajo y el peso muerto con menos series, para cuidar la espalda. Power clean de 74 a 82% a 2 repeticiones. Semana 4 de descarga al 70% con una Cindy suave.','<b>WODs cortos (8–10′)</b> para llegar fresco a las series pesadas, y un día aeróbico suave.',LADDER,COMMON],
 6:['<b>Modo de halterofilia:</b> según tu power clean frente a tu sentadilla. Menos del 60%: porcentajes 5 puntos más bajos en los levantamientos sin marca propia. «Técnica» en uno de ellos lo baja también 5 puntos. Más del 70%: añade clean pulls al 90–100% (en la C, o en la A si entrenas 2 días). Si no, la C mantiene el peso muerto.','<b>Volumen:</b> hang power snatch en EMOM (8–10 × 2 al 65–75%) y clean & jerk 5–6 × 2 al 70–78%, con front squat y push press de apoyo.','<b>Feedback:</b> snatch, clean & jerk, front squat y push press ajustan su carga con lo que marcaste en el último bloque que los entrenó, y cambian a una variante si hubo molestia en el bloque anterior.','<b>Semana 4:</b> sube a un single técnico de snatch y de clean & jerk, y hace Grace. Si nunca los has testado, el test va guiado por RPE: saltos pequeños y parar en RPE 8 o al primer fallo.',LADDER,COMMON],
 7:['<b>Prioridades:</b> salen de tus objetivos del perfil (muscle-up, HSPU, dominadas, toes-to-bar, double unders). El principal se trabaja 2 veces por semana; el muscle-up en anillas pide 10 dominadas estrictas y 5 fondos; en barra, 8 y 5. Si no llegas, prioriza lo que falta. Con 2 días, cada sesión lleva 2 skills.',LADDER,'<b>Fuerza:</b> mantenimiento con 3 × 3 al 80%.','<b>Semana 3:</b> Cindy. <b>Semana 4:</b> descarga con tests de dominadas, toes-to-bar y double unders.',COMMON],
 8:['<b>Frecuencia:</b> la tuya, 2 o 3 días. La C es un aeróbico suave con peso muerto de mantenimiento. Se llama «Verano» solo si cae en julio o agosto.','<b>Sin box:</b> en cualquier sesión de cualquier bloque puedes elegir «Sin box» y pasarla a peso corporal.','<b>Fuerza de mantenimiento:</b> sentadilla y press 3 × 3 (75 → 80%) y power clean 4 × 2.','<b>Motor:</b> METCONs de 18–22′ e intervalos de bici o remo. Helen en la semana 3 y descarga en la 4, con la mitad de series de dominadas.',LADDER,COMMON],
 9:[TREND,'<b>Pico de fuerza:</b> 5×3 al 82%, 4×2 al 87% y 3 singles al 92% más una serie de vuelta de 3 al 80%. El press va 2 puntos por debajo y el peso muerto con menos series. WODs de 6–8′.','<b>Semana 4:</b> nuevos 1RM de sentadilla, press y peso muerto y test de dominadas.',LADDER,COMMON],
 10:[TREND,'<b>Halterofilia pesada:</b> power clean 5×2 al 78%, 6 singles al 84% y 5 al 88%; hang power snatch al 75 → 85%; front squat y push press de apoyo; clean & jerk técnico al 65 → 78%; box jumps y swings pesados para potencia.','<b>Feedback:</b> snatch, front squat y push press ajustan su carga con lo que marcaste en el último bloque que los entrenó, y cambian a una variante si hubo molestia en el bloque anterior.','<b>Semana 4:</b> 1RM de power clean, hang power snatch y clean & jerk.',LADDER,COMMON],
 11:['<b>METCONs:</b> crecen de 16 a 30′ en 3 semanas (AMRAP, chipper, intervalos largos). Los ritmos salen de tu remo de 2.000 m, con más margen cuanto más largo es el esfuerzo, y la escala de tus WODs anteriores.','<b>Fuerza:</b> mantenimiento de 10′ con 3 × 3 al 80%.','<b>Semana 3:</b> Karen. <b>Semana 4:</b> descarga con una Cindy suave.',LADDER,COMMON],
 12:['<b>Semana 1, taper:</b> sentadilla y press a 3 × 2, peso muerto a 2 × 2 y power clean a 4 singles, al 78–80%, con motor suave.','<b>Semana 2:</b> 1RM de sentadilla, press y peso muerto, y otro día dominadas, toes-to-bar, double unders y Calibración.','<b>Semana 3:</b> 1RM de power clean, Fran y remo 2.000 m, cada uno en su sesión.','<b>Semana 4:</b> descarga y juego libre.','<b>Al terminar:</b> la pestaña Marcas compara cada test con tu primera marca del año.']};
/* orden de los bloques 9 a 11: los METCONs van antes de la fuerza, y la potencia justo antes del taper y los tests */
const FINAL={metcon:{b:build11,name:'METCONs largos e intensos',focus:'capacidad y ritmo en WODs de 15–30 min',x:EXPLAIN[11]},fuerza:{b:build9,name:'Fuerza máxima',focus:'buscar nuevas marcas en los básicos',x:EXPLAIN[9]},potencia:{b:build10,name:'Potencia y halterofilia pesada',focus:'cargas altas en clean y snatch',x:EXPLAIN[10]}};
const NAMES={4:'Bloque 4 · Consolidación y re-test',5:'Bloque 5 · Fuerza intensa',6:'Bloque 6 · Halterofilia',7:'Bloque 7 · Skills de tus objetivos',8:'Bloque 8 · Motor y mantenimiento',12:'Bloque 12 · Test final y descarga'};
const B={4:build4,5:build5,6:build6,7:build7,8:build8,12:build12};
const ROAD={12:{name:'Test final y descarga',focus:'taper, re-test del año y descarga'},8:{name:'Motor y mantenimiento',focus:'METCONs largos y fuerza de mantenimiento'}};
RC.FINAL_ORDER.forEach((k,i)=>{const n=9+i,f=FINAL[k];B[n]=D=>f.b(D,n);NAMES[n]=`Bloque ${n} · ${f.name}`;EXPLAIN[n]=f.x;ROAD[n]={name:f.name,focus:f.focus}});
G.ROAD=ROAD;
Object.assign(G.BUILDERS,B);Object.assign(G.NAMES,NAMES);Object.assign(G.EXPLAIN,EXPLAIN);
G.yearVersion=3;G.name8=name8;
})();
