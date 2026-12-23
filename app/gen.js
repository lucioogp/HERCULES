/* HERCULES · Generador del Bloque 2 ("Fuerza base") a partir de los registros del Bloque 1.
   Es determinista: con los mismos datos da siempre el mismo bloque. Devuelve sesiones listas
   para guardar y un informe con cada decisión y su motivo. */
(function(){
'use strict';
const RU=window.HRULES,C=RU.C;
const r25=RU.round,BAR=RU.bar;
/* un decimal; dos solo en cuartos de kilo (41,25) */
const kgs=x=>{const q=Math.round(x*100)/100;return String(Number.isInteger(q*4)?q:Math.round(x*10)/10).replace('.',',')};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const num=v=>{if(v==null||v==='')return null;const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:null};
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;

/* Rangos del perfil ("80–90", "Solo barra (20)", "Más de 190") → 1RM estimado */
function rangeKg(s){if(!s||s==='Sin probar')return null;if(/barra/.test(s))return 20;const m=s.match(/(\d+)\D+(\d+)/);if(m)return(+m[1]+ +m[2])/2;const o=s.match(/(\d+)/);return o?+o[1]:null}
const PROFILE_LIFT={back_squat:'back_squat',front_squat:'front_squat',deadlift:'deadlift',strict_press:'press',bench_press:'bench',power_clean:'clean',snatch:'snatch'};
const T2B_OPT=['No (hago knee raises)','Parciales','1–5 seguidos','6–15 seguidos','Más de 15'];
const PROFILE_PULL={'Aún no / con banda':0,'1–3':2,'4–7':5,'8–12':10,'13 o más':14};

/* Zona de molestia → levantamientos que carga */
const ZONE_LIFTS={'Rodilla':['back_squat','front_squat'],'Espalda baja':['deadlift','back_squat','front_squat','power_clean','clean_jerk','hang_power_snatch'],'Hombro':['strict_press','push_press','power_clean','hang_power_snatch','clean_jerk'],'Codo':['strict_press','push_press','power_clean','hang_power_snatch','clean_jerk'],'Muñeca':['power_clean','strict_press','front_squat','push_press','hang_power_snatch','clean_jerk'],'Cadera':['back_squat','deadlift','front_squat','power_clean','clean_jerk'],'Tobillo':['back_squat','front_squat'],'Cuello':[]};
const MAIN_LIFTS=['back_squat','strict_press','deadlift','power_clean'],AUX_LIFTS=['front_squat','push_press','hang_power_snatch','clean_jerk'];
const newLift=()=>({exp:0,none:0,presc:0,doneReps:0,top:0,pct:0,facil:0,duro:0,molestia:0,leve:0,tecnica:0,missed:0,short:0,bad:0});
/* Suma a L lo registrado en un ejercicio (l = registro de la sesión). Sin valorar y sin series marcadas: «sin dato», no cuenta.
   En una variante (it.base) o en descarga «Fácil» no cuenta. Si faltó tiempo, las reps que faltan no son un fallo de fuerza */
function addLift(L,it,x,l){const fb=x.fb||[],sets=RU.setsOf(x,l);if(!sets.length&&!fb.length){L.none++;return}
  L.exp++;const want=(it.sets||sets.length)*(it.reps||0);
  const got=sets.reduce((a,q)=>a+q.reps,0);L.presc+=want;L.doneReps+=Math.min(got,want||got);let bad=0;
  if(want&&got<want*0.9){if((l.tags||[]).includes('tiempo'))L.short++;else{L.missed++;bad=1}}
  if(it.ref){for(const q of sets)L.top=Math.max(L.top,q.kg);L.pct=Math.max(L.pct,it.pct||0)}
  for(const k of fb){if(k==='molestia'&&x.pain==='leve'&&!it.base){L.leve++;continue}if(k==='facil'&&(it.base||it.deload))continue;if(k in L)L[k]++}
  if(bad||fb.includes('duro')||fb.includes('molestia'))L.bad++}

/* ---------------- 1. ANÁLISIS ---------------- */
/* D.mid: sesiones hechas del propio bloque, cuando se recalcula lo que queda de él. Sus señales cuentan; su asistencia, no */
function analyze(D){RU.setup(D.profile);
  const mid=(D.mid||[]).filter(s=>(D.logs||{})[s.id]?.status==='done');
  const ses=D.sessions||[],logs=D.logs||{},prs=D.prs||{},prof=D.profile||{};
  const lastWeek=Math.max(0,...ses.map(s=>s.week||0));
  const block=ses.filter(s=>s.week>lastWeek-4);
  const req=block.filter(s=>!s.optional),opt=block.filter(s=>s.optional);
  const st=id=>logs[id]?.status;
  const today=D.today||new Date().toISOString().slice(0,10);
  const weekEnd=w=>D.startDate?RU.addDays(RU.weekStart(D.startDate,w,D.breaks),6):null;
  const due=s=>['done','skipped'].includes(st(s.id))||(weekEnd(s.week)&&weekEnd(s.week)<today);
  const reqDue=req.filter(due);
  const doneReq=req.filter(s=>st(s.id)==='done').length,doneOpt=opt.filter(s=>st(s.id)==='done').length;
  const done=block.filter(s=>st(s.id)==='done');
  const A={lastWeek,block,doneCount:done.length,total:block.length,reqTotal:req.length,doneReq,optTotal:opt.length,doneOpt,
    adherence:reqDue.length?doneReq/reqDue.length:1,reqDue:reqDue.length,lifts:{},rpe:[],rpeLate:[],flags:{},wods:{n:0,scaled:0,easy:0,capped:0,peso:0,reps:0,mov:0,plain:0},sig:done.length+mid.length,fbItems:{},pain:{},painMild:{},painMoves:{},late:{n:0,fat:0},fat:0,techn:{},bench:{}};
  for(const s of done.concat(mid)){const l=logs[s.id];const r=num(l.rpe);if(r){A.rpe.push(r);if(s.week>=lastWeek-1)A.rpeLate.push(r)}
    for(const f of l.tags||[])A.flags[f]=(A.flags[f]||0)+1;
    if(!RU.rated(l))A.unrated=(A.unrated||0)+1;
    {const t=(l.tags||[]).some(f=>f==='sueno'||f==='energia');if(t)A.fat++;if(s.week>=lastWeek-1){A.late.n++;if(t)A.late.fat++}}
    for(const z of l.painZones||[])A.pain[z]=(A.pain[z]||0)+1;
    /* molestia avisada al ajustar el día: cuenta como leve */
    if(s.day&&s.day.mode==='molestia')for(const z of s.day.zones||[])A.painMild[z]=(A.painMild[z]||0)+1;
    for(const b of s.blocks||[]){
      for(const it of b.items||[]){const x=(l.items||{})[it.id];if(!x)continue;const fb=x.fb||[];
        const key=it.ref||it.move||it.name;
        if(fb.length){const o=A.fbItems[key]=A.fbItems[key]||{name:it.name,facil:0,duro:0,molestia:0,tecnica:0};for(const k of fb)if(k in o)o[k]++}
        /* leve: baja la carga y solo sugiere cambios en los WODs; limitante (o sin nivel, como en los registros antiguos): cambia el ejercicio */
        const mild=x.pain==='leve'&&!it.base,zs=(x.zones||[]).length?x.zones:fb.includes('molestia')?it.pz||[]:[];
        for(const z of zs){const P=mild?A.painMild:A.pain;P[z]=(P[z]||0)+1}
        if(b.kind==='wod'&&fb.includes('molestia')&&!mild){const n=it.name.replace(/^min\S*\s+\S+\s*·\s*/i,'');for(const k of [it.from,n,(RU.findMove(n)||{}).n])if(k)A.painMoves[k]=1}
        const lift=it.ref||it.base;
        if(lift&&it.track==='sets')addLift(A.lifts[lift]=A.lifts[lift]||newLift(),it,x,l)}
      if(b.kind==='wod'){const w=(l.wods||{})[b.id];if(w&&(w.result||w.scaled&&!b.hint||(w.tags||[]).length)){A.wods.n++;if(w.scaled)A.wods.scaled++;
        const how=(w.tags||[]).filter(k=>['peso','reps','mov'].includes(k));for(const k of how)A.wods[k]++;if(w.scaled&&!how.length&&!b.hint&&!b.adapted)A.wods.plain++;
        const tg=w.tags||[];if(tg.includes('sobra'))A.wods.easy++;if(tg.includes('cap'))A.wods.capped++}}}}
  /* levantamientos que no salen en todos los bloques: el feedback del último bloque que los entrenó */
  A.auxLifts={};const blk=s=>Math.ceil((s.week||1)/4);
  for(const ref of AUX_LIFTS){let last=0,L=null;
    for(const s of ses.concat(mid)){if(st(s.id)!=='done')continue;for(const b of s.blocks||[])for(const it of b.items||[]){
      if((it.ref||it.base)!==ref||it.track!=='sets')continue;const x=(logs[s.id].items||{})[it.id];if(!x)continue;
      const n=blk(s);if(n<last)continue;if(n>last){last=n;L=newLift()}addLift(L,it,x,logs[s.id])}}
    if(L){L.age=Math.ceil(lastWeek/4)-last;A.auxLifts[ref]=L}}
  /* levantamientos que en el último bloque que los entrenó iban solo en variante: al volver, la primera semana es más suave */
  A.wasVariant={};for(const ref of [...MAIN_LIFTS,...AUX_LIFTS]){let n0=0,v=false;for(const s of ses)for(const b of s.blocks||[])for(const it of b.items||[]){if(it.track!=='sets'||(it.ref||it.base)!==ref)continue;const n=RU.blk(s);if(n<n0)continue;if(n>n0){n0=n;v=!!it.base}else v=v&&!!it.base}A.wasVariant[ref]=v}
  /* benchmarks: primera vs última */
  for(const [id,p] of Object.entries(prs)){const h=(p.history||[]).filter(x=>!x.scaled);if(h.length)A.bench[id]={first:h[0].value,last:h[h.length-1].value,best:p.best,unit:p.unit,n:h.length}}
  A.rpeAvg=avg(A.rpe);A.rpeLateAvg=avg(A.rpeLate);
  /* clases del box por semana (últimas 4) */
  const now=D.today?new Date(D.today+'T12:00:00'):new Date();const from=new Date(now);from.setDate(from.getDate()-28);const f=from.toISOString().slice(0,10);
  A.classesPerWeek=Math.round((D.classes||[]).filter(c=>c.date>=f&&c.date<=now.toISOString().slice(0,10)).length/4*10)/10;
  /* 1RM de cada levantamiento: histórico (logros) y de referencia (cargas y tendencia) */
  A.refs={};A.prev={};for(const ref of [...MAIN_LIFTS,...AUX_LIFTS,'snatch']){const x=RU.reference(D,ref);if(x)A.refs[ref]=x;const v=RU.prevLoad(D,ref);if(v)A.prev[ref]=v}
  /* sesiones C del último bloque que las tuvo (el de verano no lleva) */
  {let cs=block.filter(s=>s.label==='C');if(!cs.length&&block.length&&block.every(s=>RU.blk(s)===8))cs=ses.filter(s=>s.label==='C'&&RU.blk(s)===7);
    const fx=cs.filter(s=>!s.optional&&due(s)),dn=fx.filter(s=>st(s.id)==='done');
    A.cFixed={total:fx.length,done:dn.length,rpe:avg(dn.map(s=>num(logs[s.id].rpe)).filter(x=>x))}}
  A.profInj=Array.isArray(prof.injuries)?prof.injuries:[];
  A.profile=prof;A.prs=prs;
  return A}

/* ---------------- 2. DECISIONES ---------------- */
function decide(A){
  const prof=A.profile,R=[],why=(area,text)=>R.push({area,text});
  /* 2.1 días por semana */
  let days=String(prof.daysPerWeek||'2-3');
  let third='optional';
  if(days==='2'){third='none';why('Frecuencia','En tu perfil elegiste 2 sesiones por semana: A y B.')}
  else if(A.doneCount===0){why('Frecuencia','Aún no hay sesiones registradas del bloque 1: mantengo A, B y C (la C opcional).')}
  else if(A.adherence<0.7){third='none';why('Frecuencia',`Completaste ${A.doneReq} de ${A.reqDue} sesiones obligatorias que ya tocaban. Bajo a 2 sesiones por semana para que el bloque sea realista.`)}
  else if(A.classesPerWeek>=C.DROP_CLASSES){third='none';why('Frecuencia',`Vas a ${kgs(A.classesPerWeek)} clases del box por semana: con 2 sesiones HERCULES tienes carga suficiente.`)}
  else if(days==='3'){third='required';why('Frecuencia','En tu perfil elegiste 3 sesiones por semana: A, B y C fijas.')}
  else if(A.cFixed.total){const f=A.cFixed,ok=f.done/f.total>=C.C_ADHERENCE&&(f.rpe??7)<=C.C_RPE;third=ok?'required':'optional';
    why('Frecuencia',`Hiciste ${f.done} de ${f.total} sesiones C fijas${f.rpe!=null?` con RPE medio ${kgs(f.rpe)}`:''}: ${ok?'la C sigue fija':'la C vuelve a ser opcional'}.`)}
  else if(A.optTotal&&A.doneOpt/A.optTotal>=C.C_ADHERENCE&&A.rpeAvg!=null&&A.rpeAvg<=C.C_RPE){third='required';why('Frecuencia',`Hiciste ${A.doneOpt} de ${A.optTotal} sesiones C con buen esfuerzo: la C pasa a ser fija.`)}
  else why('Frecuencia','Mantengo 2 sesiones fijas y la C opcional.');

  /* 2.2 volumen global por fatiga */
  let vol=0;
  /* sueño y energía: mandan las 2 últimas semanas; con menos de 3 sesiones en ellas, el bloque entero */
  const lt=A.late.n>=C.LATE_SAMPLE,fN=lt?A.late.n:A.sig,fat=lt?A.late.fat:A.fat,many=(k,n,share)=>n>=(lt&&n===fN?C.LATE_SAMPLE:C.MIN_SAMPLE)&&k>=C.MIN_COUNT&&k/n>=share,strong=many(A.flags.fuerte||0,A.sig,C.STRONG_SHARE);
  const rl=A.rpeLateAvg??A.rpeAvg;
  if(rl!=null&&rl>=8.5){vol=-1;why('Volumen',`RPE medio de las últimas sesiones ${kgs(rl)}: quito 1 serie a los básicos.`)}
  else if(many(fat,fN,C.FATIGUE_SHARE)){vol=-1;why('Volumen',`Marcaste poco sueño o poca energía en ${fat} de ${fN} sesiones${lt?' de las 2 últimas semanas':''}: quito 1 serie a los básicos.`)}
  /* el cansancio se mira antes y siempre gana; si coinciden las dos señales positivas, el tope es +1 */
  else if(strong&&rl!=null&&rl<=6.5&&A.sig>=4){vol=C.VOL_MAX_ADD;why('Volumen',`Marcaste «me sentí fuerte» ${A.flags.fuerte} veces y tu RPE medio es ${kgs(rl)}: las dos señales juntas suman 1 serie a los básicos, no 2.`)}
  else if(strong&&rl!=null&&rl<=7.5){vol=1;why('Volumen',`Marcaste «me sentí fuerte» ${A.flags.fuerte} veces con RPE ${kgs(rl)}: añado 1 serie a los básicos.`)}
  else if(rl!=null&&rl<=6.5&&A.sig>=4){vol=1;why('Volumen',`RPE medio ${kgs(rl)}: te sobra margen, añado 1 serie a los básicos.`)}
  else why('Volumen',rl!=null?`RPE medio ${kgs(rl)}: volumen estándar.`:'Sin RPE registrado: volumen estándar.');

  /* 2.3 cada levantamiento */
  const lifts={};
  for(const ref of [...MAIN_LIFTS,...AUX_LIFTS]){const aux=AUX_LIFTS.includes(ref);
    const L=(aux?A.auxLifts[ref]:A.lifts[ref])||newLift();
    const own=r=>A.refs[r]?A.refs[r].e1rm_referencia:rangeKg((prof.lifts||{})[PROFILE_LIFT[r]]);const rf=A.refs[ref];let e1=rf?rf.e1rm_referencia:null,src=e1?'tus series registradas':null;
    if(!e1){const pr=rangeKg((prof.lifts||{})[PROFILE_LIFT[ref]]);if(pr){e1=pr;src='el rango que pusiste en el perfil'}}
    if(!e1){const f=RU.infer(ref,own);if(f){e1=f.v;src='la relación típica con '+LIFT_NM[f.from].toLowerCase()}}
    if(!e1){const b=RU.bodyE1(ref,prof),f=b?null:RU.infer(ref,r=>own(r)||RU.bodyE1(r,prof));if(b||f){e1=b||f.v;src='tu peso y tu experiencia, una estimación prudente'}}
    let score=L.facil-L.duro-2*L.molestia-Math.min(1,L.leve)-L.missed;
    let adj=score>=2?5:score===1?2.5:score===-1?-5:score<=-2?(L.bad>=C.BIG_DROP_SESSIONS||L.molestia?-10:-5):0;
    if(aux&&adj&&L.age>0){adj*=C.AUX_DECAY[Math.min(L.age,C.AUX_DECAY.length-1)]}
    if(L.leve&&adj>0)adj=0;
    const zones=Object.keys(A.pain).filter(z=>(ZONE_LIFTS[z]||[]).includes(ref));
    /* la variante solo se mantiene si la molestia es del bloque anterior; una más antigua solo baja la carga */
    const pain=(A.lifts[ref]?A.lifts[ref].molestia:0)>0||zones.length>0;
    const care=A.profInj.filter(z=>(ZONE_LIFTS[z]||[]).includes(ref));
    const clipped=care.length&&adj>0;if(clipped)adj=0;
    const tech=L.tecnica>=1;
    if(tech&&adj>0)adj=0;
    const parts=[];
    if(L.facil)parts.push(`${L.facil}× fácil`);if(L.duro)parts.push(`${L.duro}× muy duro`);if(L.missed)parts.push(`${L.missed}× sin completar las reps`);if(L.short)parts.push(`${L.short}× sin tiempo (no cuenta como fallo)`);if(L.leve)parts.push(`${L.leve}× molestia leve`);if(L.molestia)parts.push(`${L.molestia}× molestia`);if(L.tecnica)parts.push(`${L.tecnica}× técnica`);
    const ramp=!pain&&A.wasVariant[ref];
    lifts[ref]={safe:RU.safeFor(ref,[...new Set([...zones,...care])]),pz:zones,ramp,leve:!pain&&(A.lifts[ref]?A.lifts[ref].leve:0),none:L.none,e1,src,prev:A.prev[ref]||null,adj,pain,zones,tech,score,care,exp:L.exp,missed:L.missed,duro:L.duro,facil:L.facil,top:L.top,pct:L.pct};
    if(aux)continue; /* su motivo se explica en los bloques que los usan */
    const nm={back_squat:'Sentadilla trasera',strict_press:'Press estricto',deadlift:'Peso muerto',power_clean:'Power clean'}[ref];
    let t=e1?`1RM estimado ${kgs(e1)} kg (de ${src}).`:'Sin datos de carga: irá por RPE.';
    t+=parts.length?` Feedback: ${parts.join(', ')}.`:L.exp?' Series completadas sin avisos.':L.none?' Sesiones sin valorar: no subo ni bajo nada por ellas.':'';
    if(!pain)t+=adj?` Ajuste de intensidad ${adj>0?'+':''}${kgs(adj)} puntos.`:' Intensidad estándar.';
    if(clipped&&!pain)t+=` Por tu perfil (${care.join(', ')}) no subo la intensidad.`;
    if(pain)t+=` Molestia${zones.length?' ('+zones.join(', ')+')':''}: cambio a ${lifts[ref].safe.name.toLowerCase()} por RPE.`;
    if(tech)t+=' Añado un ejercicio de técnica antes.';
    why(nm,t)}

  /* 2.4 gimnásticos */
  const sk=prof.skills||{};
  let pull=A.bench.max_strict_pullups?.best;if(pull==null&&sk.pullup in PROFILE_PULL)pull=PROFILE_PULL[sk.pullup];
  const pullFb=A.fbItems.max_strict_pullups||{};
  why('Dominadas',pull==null?'Sin dato de dominadas: empiezo por negativas y ring rows.':`Tu máximo es ${pull} estrictas: ${pull<1?'negativas y ring rows':pull<4?'EMOM de singles estrictos':pull<C.KIP_MIN?'series estrictas al 50% del máximo':'series estrictas + técnica de kipping'}.`);
  const duFb=Object.values(A.fbItems).find(o=>/double/i.test(o.name))||{};
  const duLvl=sk.du?['No (solo comba simple)','Sueltos','Series de 10–30','Series de más de 30'].indexOf(sk.du):(A.bench.max_du?.best>=30?3:A.bench.max_du?.best>=10?2:1);
  const du=duFb.duro||duFb.tecnica?Math.min(duLvl,1):duLvl;
  why('Double unders',du<=1?'Aún no salen en serie: práctica técnica de 6′.':du===2?'Salen series cortas: intervalos de 30″.':'Ya los dominas: van dentro de los WODs.');
  const t2bLvl=sk.t2b?['No (hago knee raises)','Parciales','1–5 seguidos','6–15 seguidos','Más de 15'].indexOf(sk.t2b):1;
  why('Toes-to-bar',t2bLvl<=1?'Escalado con knee raises y kip swings.':'Series de toes-to-bar.');

  /* 2.5 WODs */
  /* cada señal decide lo suyo: duración, carga, repeticiones o movimiento. Un WOD escalado sin decir cómo cuenta como «bajé peso» */
  let wodPct=0;const wmany=k=>k>=C.MIN_COUNT&&k/A.wods.n>=C.WOD_SHARE,easyW=wmany(A.wods.easy),capW=wmany(A.wods.capped),pc=C.WOD_CHANGE*100;
  const ws={peso:wmany(A.wods.peso)||A.wods.n>0&&A.wods.plain/A.wods.n>=.5,reps:wmany(A.wods.reps),mov:wmany(A.wods.mov)},how=[ws.peso&&'bajo un escalón kettlebells y balones',ws.reps&&`quito un ${pc}% de repeticiones`,ws.mov&&`quito un ${C.WOD_REPS_CUT*100}% de repeticiones a los gimnásticos`].filter(Boolean);
  const tail=how.length?` Por cómo los escalaste, ${how.join(' y ')}.`:'';
  if(easyW&&capW)why('WODs',`Marcaste «me sobró» ${A.wods.easy} veces y «no terminé» ${A.wods.capped}: las señales se anulan y mantengo la duración.`+tail);
  else if(easyW){wodPct=C.WOD_CHANGE;why('WODs',`Marcaste «me sobró» ${A.wods.easy} veces: los AMRAP y EMOM duran un ${pc}% más y los WODs por tiempo llevan un ${pc}% más de trabajo con el mismo cap.`+tail)}
  else if(capW){wodPct=-C.WOD_CHANGE;why('WODs',`No terminaste ${A.wods.capped} WODs: los AMRAP y EMOM duran un ${pc}% menos y los WODs por tiempo llevan un ${pc}% menos de trabajo con el mismo cap.`+tail)}
  else why('WODs',(A.wods.n?`${A.wods.n} WODs registrados, ${A.wods.scaled} escalados: mantengo la duración.`:'Sin resultados aún: duración estándar.')+(tail||' Cada movimiento se escala por su cuenta según tu fuerza y tus gimnásticos.'));
  if(A.classesPerWeek>=C.EASY_CLASSES&&third!=='none'){why('Clases del box',`${kgs(A.classesPerWeek)} clases por semana: la sesión C será aeróbica suave para no repetir intensidad.`)}
  const b=A.bench.calibracion_1;if(b&&b.n>1)why('Motor',b.last>b.first?'Mejoraste la Calibración: el motor responde, subo un poco la duración.':'La Calibración no mejoró: más trabajo aeróbico en la C.');
  const easyAero=A.classesPerWeek>=C.EASY_CLASSES||(b&&b.n>1&&b.last<=b.first);
  return{R,third,vol,lifts,pull,du,t2bLvl,wodPct,ws,level:RU.level(prof),easyAero,rx:prof.rxCategory==='Femeninas'?1:0}}

/* ---------------- 3. CONSTRUCCIÓN ---------------- */
const WAVE=[{s:5,r:5,p:72},{s:5,r:4,p:78},{s:5,r:3,p:84},{s:3,r:3,p:65}];  /* % del 1RM estimado */
const PC=[{s:6,r:3,p:62},{s:6,r:2,p:70},{s:5,r:2,p:76},{s:4,r:2,p:60}];
const LIFT_NM={back_squat:'Sentadilla trasera',front_squat:'Sentadilla frontal',strict_press:'Press estricto',push_press:'Push press',deadlift:'Peso muerto',power_clean:'Power clean',hang_power_snatch:'Hang power snatch',clean_jerk:'Clean & jerk',snatch:'Snatch'};
/* % y kilos de una serie. Lo que se guarda en el ejercicio es lo que se enseña al entrenar: los kilos no cambian a mitad de bloque */
function load(K,ref,base,reps,adj,e1,deload){const q=RU.prescribe({base,adj,reps,e1,deload,ref,prev:(K.lifts[ref]||{}).prev});
  for(const l of q.lim){const m=K.limits=K.limits||{};(m[l]=m[l]||new Set()).add(ref)}
  return{pct:q.pct,pctBase:base,...(q.kg?{kg:q.kg,e1:Math.round(e1*100)/100}:{}),...(deload?{deload:true}:{})}}
function limitWhy(K,why){const M=K.limits||{},L=s=>[...s].map(r=>LIFT_NM[r].toLowerCase()).join(', '),t=[];
  if(M.subida)t.push(`subida limitada a un ${kgs(C.MAX_JUMP*100)}% sobre el bloque anterior en ${L(M.subida)}`);
  if(M.tope)t.push(`tope de % según las repeticiones en ${L(M.tope)}`);
  if(M.suelo)t.push(`la bajada se para en el mínimo útil en ${L(M.suelo)}`);
  if(t.length)why('Límites de carga',t.join('; ').replace(/^./,c=>c.toUpperCase())+'.')}
/* últimos pasos comunes a todos los bloques */
function finishBlock(out,A,K,why){limitWhy(K,why);
  const rt=RU.easeReturn(out,K);if(rt.size)why('Vuelta tras molestia',`${[...rt].map(r=>LIFT_NM[r]).join(', ')}: la primera semana va un ${C.RETURN_CUT*100}% más ligera. Si vuelve a molestar, márcalo.`);
  if(A.unrated)why('Sesiones sin valorar',`${A.unrated} ${A.unrated===1?'sesión hecha no tiene':'sesiones hechas no tienen'} RPE ni feedback: no las cuento como «fue bien». Valóralas en Hoy con un toque y recalcula.`);
  RU.easeC(out,A);RU.adaptWods(out,A,K,why);RU.cover(out,A,why);RU.personalize(out,K);return RU.fitTime(out,why)}
/* el peso muerto no gana series extra: la fatiga lumbar no lo compensa */
const extraSets=(K,ref)=>(C.SCHEME[ref]||{}).noExtra?Math.min(0,K.vol):K.vol;
function strengthItem(ref,w,K,week){const L=K.lifts[ref];const W={...(ref==='power_clean'?PC:WAVE)[w]};if(ref!=='power_clean')Object.assign(W,RU.scheme(ref,W.s,W.p));
  const sets=clamp(W.s+(w<3?extraSets(K,ref):0),2,7);
  if(L.pain){const v=L.safe;return{id:'e_'+ref,base:ref,pz:L.pz,name:v.name,move:v.move,detail:`${sets} × ${W.r+3} a RPE ${w<3?'6-7':'6'} · ${v.note}`,track:'sets',sets,reps:W.r+3,rpe:w<3?'6-7':'6'}}
  const q=load(K,ref,W.p,W.r,w<3?L.adj:0,L.e1,w===3),{pct,kg}=q;
  return{id:'e_'+ref,name:{back_squat:'Sentadilla trasera',strict_press:'Press estricto',deadlift:'Peso muerto',power_clean:'Power clean'}[ref],
    detail:`${sets} × ${W.r} al ${kgs(pct)}%`+(kg?` · ≈ ${kgs(kg)} kg`:''),track:'sets',sets,reps:W.r,ref,...q,rpe:String(w===3?6:w===2?8:7)}}
function techItem(ref){return{back_squat:{id:'e_t_back_squat',name:'Sentadilla con pausa',move:'back_squat',detail:'3 × 3 · 2″ abajo, barra vacía o ligera'},
  deadlift:{id:'e_t_deadlift',name:'Peso muerto con barra vacía',detail:'2 × 5 · tempo 3″ al bajar'},
  strict_press:{id:'e_t_strict_press',name:'Pass-through con PVC',detail:'2 × 10'},
  power_clean:{id:'e_t_power_clean',name:'Hang muscle clean',detail:'3 × 3 · barra vacía'}}[ref]}
function pullItems(K,w){const m=K.pull;
  if(w===3)return[{id:'e_pt',name:'Dominadas estrictas máx.',detail:'1 serie · re-test',track:'value',ref:'max_strict_pullups'}];
  if(m==null||m<1)return[{id:'e_p1',name:'Dominadas negativas',move:'strict_pullup',detail:`${[4,4,5][w]} × ${[3,4,4][w]} · baja en 5″`},{id:'e_p2',name:'Ring rows',detail:`3 × ${[8,10,12][w]}`}];
  if(m<4)return[{id:'e_p1',name:'Dominadas estrictas',detail:`EMOM ${[8,8,10][w]}′ × ${[1,2,2][w]}`},{id:'e_p2',name:'Dominadas negativas',move:'strict_pullup',detail:'2 × 2 · baja en 5″'}];
  const r=Math.max(2,Math.round(m*0.5));
  if(m<8)return[{id:'e_p1',name:'Dominadas estrictas',detail:`${[5,5,6][w]} × ${r+[0,1,1][w]} · 90″ descanso`},...(m>=C.KIP_MIN?[{id:'e_p2',name:'Kipping pull-ups',detail:'3 × 3 · técnica'}]:[])];
  return[{id:'e_p1',name:'Dominadas estrictas',detail:`4 × ${Math.round(m*0.6)+[0,1,1][w]}`},{id:'e_p2',name:'Kipping pull-ups',detail:'3 × 5 · técnica'}]}
function duItem(K,w){if(K.du<=1)return{id:'e_du',name:'Double unders',detail:'6′ de práctica · intenta series de 5'};
  if(K.du===2)return{id:'e_du',name:'Double unders',detail:`${[6,7,8][w]||5} × 30″ trabajo / 30″ descanso`};return null}
/* AMRAP y EMOM cambian de duración; un WOD por tiempo conserva el cap y cambia el trabajo; intervalos, ritmos suaves y benchmarks no se tocan */
function wodBlock(id,title,format,minutes,items,K,scaled,extra){
  const fixed=!!extra.benchmark,f=1+(K.wodPct||0),free=!fixed&&f!==1&&!/suave|cómodo|conversación/i.test(format),time=extra.resultType==='time';let min=minutes;
  if(free&&!time&&/\{M\}/.test(format)){const k=RU.stations({format,items});min=Math.max(k,Math.round(minutes*f/k)*k)}
  const work=free&&time;
  return{id,kind:'wod',...(fixed?{is_fixed_benchmark:true}:{}),title:title.replace('{M}',min),minutes:min,format:format.replace('{M}',min),resultType:extra.resultType||'rounds',...(extra.benchmark?{benchmark:extra.benchmark}:{}),
    notes:[extra.notes,work?`Un ${C.WOD_CHANGE*100}% ${f>1?'más':'menos'} de trabajo que el estándar, con el mismo cap.`:'',scaled?'Tu versión: Rx. Si en la primera ronda no mantienes el ritmo, escala: '+scaled+'.':''].filter(Boolean).join(' '),items:work?items.map(i=>({...i,detail:RU.scaleReps(i.detail||'',f)})):items}}
function L2(a,b,K){return K.rx?b:a}

function build(D,opts){
  const A=analyze(D),K=decide(A);
  const W0=A.lastWeek+1,base=Date.now().toString(36).slice(-4);
  const order0=Math.max(0,...(D.sessions||[]).map(s=>s.order||0));
  const out=[];let order=order0;
  const T2B=K.t2bLvl<=1?{id:'e_tb',name:'Knee raises',detail:'3 × 10 + 3 × 5 kip swings'}:{id:'e_tb',name:'Toes-to-bar',detail:'4 × 6 · series limpias'};
  for(let w=0;w<4;w++){const wk=W0+w,dl=w===3;
    /* A · Sentadilla + dominadas */
    const sq=strengthItem('back_squat',w,K);
    const A_={id:`b2${base}-w${w+1}a`,order:++order,week:wk,label:'A',optional:false,
      title:dl?'Descarga: sentadilla y test de dominadas':'Sentadilla y dominadas',focus:dl?'Descarga · test':'Pierna · tirón',blocks:[
      {id:'b1',kind:'warmup',title:'Calentamiento',minutes:10,format:'2 rondas',items:[{id:'e1',name:'Remo',detail:'250 m'},{id:'e2',name:'Sentadillas al aire',detail:'10'},{id:'e3',name:'Scap pull-ups',detail:'8'},{id:'e4',name:'Cossack squats',detail:'8'},...(K.lifts.back_squat.tech?[techItem('back_squat')]:[])]},
      {id:'b2',kind:'strength',title:'Fuerza',minutes:16,format:sq.detail.split(' · ')[0],items:[sq]},
      {id:'b3',kind:'skill',title:dl?'Re-test de dominadas':'Dominadas',minutes:8,items:pullItems(K,w)},
      dl?wodBlock('b4','Motor suave','{M}′ a ritmo de conversación',12,[{id:'e_w1',name:'Remo',detail:'250 m'},{id:'e_w2',name:'Sentadillas al aire',detail:'10'},{id:'e_w3',name:'Ring rows',detail:'8'}],{...K,wodPct:0},'',{resultType:'none',notes:'Descarga de verdad: Fran vuelve, sin cansancio acumulado, en el bloque 4.'})
        :wodBlock('b4',`AMRAP {M}′`,`AMRAP {M}′`,[12,13,14][w],[{id:'e_w1',name:'Wall balls',detail:'12 · 9/6 kg'},{id:'e_w2',name:'Ring rows',detail:'10'},{id:'e_w3',name:'Box jumps',detail:'8 · 60/50 cm'}],K,L2('wall ball de 6 kg y step-ups','wall ball de 4 kg y step-ups',K),{}),
      {id:'b5',kind:'cooldown',title:'Vuelta a la calma',minutes:5,items:[{id:'e9',name:'Movilidad de cadera y tobillo',detail:'5′'}]}]};
    /* B · Press + power clean */
    const pr=strengthItem('strict_press',w,K),pc=strengthItem('power_clean',w,K);
    const B_={id:`b2${base}-w${w+1}b`,order:++order,week:wk,label:'B',optional:false,
      title:dl?'Descarga: press y técnica de clean':'Press y power clean',focus:dl?'Descarga':'Empuje · halterofilia',blocks:[
      {id:'b1',kind:'warmup',title:'Calentamiento',minutes:9,items:[{id:'e1',name:'Bici',detail:'2′'},{id:'e2',name:'Band pull-aparts',detail:'10'},{id:'e3',name:'Progresión con barra vacía',detail:'hang muscle clean, front squat, hang power clean · 3 de cada'},...(K.lifts.power_clean.tech?[techItem('power_clean')]:[]),...(K.lifts.strict_press.tech?[techItem('strict_press')]:[])]},
      {id:'b2',kind:'skill',title:'Power clean',minutes:12,format:pc.detail.split(' · ')[0],items:[pc]},
      {id:'b3',kind:'strength',title:'Fuerza',minutes:12,format:pr.detail.split(' · ')[0],items:[pr]},
      wodBlock('b4',dl?'EMOM {M}′':'3 rondas',dl?'EMOM {M}′ suave':'3 rondas por tiempo · cap {M}′',dl?8:[11,11,12][w],dl?[{id:'e_w1',name:'Min 1 · Power cleans',detail:'3 · 50%'},{id:'e_w2',name:'Min 2 · Flexiones',detail:'8'}]
        :[{id:'e_w1',name:'Carrera',detail:'300 m'},{id:'e_w2',name:'Power cleans',detail:L2('7 · 50/35 kg','7 · 35/25 kg',K)},{id:'e_w3',name:'Flexiones',detail:'10'}],K,L2('power clean a 35 kg y flexiones en cajón','power clean a 25 kg y flexiones en cajón',K),{resultType:dl?'none':'time'}),
      {id:'b5',kind:'cooldown',title:'Vuelta a la calma',minutes:5,items:[{id:'e9',name:'Estiramiento de hombro y dorsal',detail:'5′'}]}]};
    out.push(A_,B_);
    if(K.third!=='none'){const dt=strengthItem('deadlift',w,K),du=duItem(K,w);
      const aero=K.easyAero;
      out.push({id:`b2${base}-w${w+1}c`,order:++order,week:wk,label:'C',optional:K.third!=='required',
        title:dl?'Descarga: peso muerto y motor':'Peso muerto y motor',focus:'Cadena posterior · '+(aero?'aeróbico':'motor'),blocks:[
        {id:'b1',kind:'warmup',title:'Calentamiento',minutes:8,format:'2 rondas',items:[{id:'e1',name:'Remo',detail:'250 m'},{id:'e2',name:'Good mornings con barra vacía',detail:'10'},{id:'e3',name:'Bird dogs',detail:'8'},...(K.lifts.deadlift.tech?[techItem('deadlift')]:[])]},
        {id:'b2',kind:'strength',title:'Fuerza',minutes:14,format:dt.detail.split(' · ')[0],items:[dt]},
        {id:'b3',kind:'skill',title:'Gimnásticos',minutes:7,items:[T2B,...(du?[du]:[])]},
        wodBlock('b4',aero?'Motor a ritmo':'Intervalos',aero?'{M}′ a ritmo de conversación':'4 × (3′ trabajo / 1′ descanso)',aero?[16,18,18,12][w]:[16,16,16,12][w],
          aero?[{id:'e_w1',name:'Remo',detail:'500 m'},{id:'e_w2',name:'Kettlebell swings',detail:'15 · 24/16 kg'},{id:'e_w3',name:'Zancadas goblet',detail:'10'}]
            :[{id:'e_w1',name:'Remo',detail:'250 m'},{id:'e_w2',name:'Burpees',detail:'8'},{id:'e_w3',name:'Kettlebell swings',detail:'máx. en el tiempo restante · 24/16 kg'}],
          {...K,wodPct:dl?0:K.wodPct},L2('kettlebell de 16 kg','kettlebell de 12 kg',K),{resultType:aero?'rounds':'reps'}),
        {id:'b5',kind:'cooldown',title:'Vuelta a la calma',minutes:5,items:[{id:'e9',name:'Isquios y espalda baja',detail:'5′'}]}]})}
  }
  for(const s of out)s.block=2;
  /* límite de 55′ por sesión */
  finishBlock(out,A,K,(area,text)=>K.R.push({area,text}));
  const goal=`Cuatro semanas para subir la fuerza en sentadilla, press y peso muerto con ondas de 5, 4 y 3 repeticiones, y afinar el power clean. La semana ${W0+3} descarga y repite el test de dominadas.`;
  return{analysis:A,decisions:K.R,sessions:out,meta:{blockName:'Bloque 2 · Fuerza base',blockGoal:goal,
    coachNotes:'Las cargas salen de tu 1RM estimado del bloque 1. Si una serie sale fácil o muy dura, márcalo: el bloque 3 se ajusta con eso.'},firstWeek:W0}}


/* ================= BLOQUE 3 · GIMNÁSTICOS Y MOTOR ================= */
/* Escaleras de habilidad. d = detalle por semana (0,1,2). {r} y {s} se rellenan con el volumen calculado. */
const LADDERS={
 pull:{label:'Dominadas',lv:[
  {name:'Dominadas negativas',moves:['strict_pullup','ring_row'],d:['4 × 3 · baja en 5″ + 3 × 8 ring rows','5 × 3 · baja en 5″ + 3 × 10 ring rows','5 × 4 · baja en 5″ + 3 × 12 ring rows']},
  {name:'Dominadas estrictas',move:'strict_pullup',d:['EMOM 8′ × 1 · si falla, negativa de 5″','EMOM 10′ × 1','EMOM 10′ × 2 (o 1 + negativa)']},
  {name:'Dominadas estrictas + kip swings',need:{pull:C.KIP_MIN},moves:['strict_pullup','kip_swing'],d:['{s} × {r} estrictas + 3 × 5 kip swings','{s} × {r} estrictas + 3 × 6 kip swings','{s} × {r} estrictas + 3 × 3 kipping']},
  {name:'Dominadas estrictas + kipping',need:{pull:C.KIP_MIN},risk:true,moves:['strict_pullup','kipping_pullup'],d:['{s} × {r} estrictas + 4 × 5 kipping','{s} × {r} estrictas + 4 × 6 kipping','{s} × {r} estrictas + 5 × 6 kipping']},
  {name:'Estrictas + chest-to-bar',need:{pull:C.C2B_MIN},risk:true,moves:['strict_pullup','kipping_pullup'],d:['{s} × {r} estrictas + 5 × 3 chest-to-bar','{s} × {r} estrictas + 5 × 4 chest-to-bar','{s} × {r} estrictas + 5 × 5 chest-to-bar']},
  {name:'Butterfly + chest-to-bar',need:{pull:C.BUTTERFLY_MIN},risk:true,moves:['kip_swing','kipping_pullup'],d:['5 × 5 drills de butterfly + 3 × 5 C2B','5 × 6 butterfly + 3 × 6 C2B','5 × 8 butterfly + 3 × 6 C2B']}]},
 t2b:{label:'Toes-to-bar',lv:[
  {name:'Knee raises colgado',move:'knee_raise',d:['3 × 8 + hollow hold 3 × 20″','3 × 10 + hollow hold 3 × 25″','4 × 10 + hollow hold 3 × 30″']},
  {name:'Kip swing + rodillas al pecho',moves:['kip_swing','knee_raise'],d:['4 × 5','4 × 6','5 × 6']},
  {name:'Toes-to-bar sueltos',move:'t2b',d:['EMOM 6′ × 2','EMOM 6′ × 3','EMOM 8′ × 3']},
  {name:'Toes-to-bar en series',need:{t2b:C.T2B_SETS_MIN},move:'t2b',d:['5 × 3–5 seguidos','5 × 5 seguidos','5 × 6 seguidos']},
  {name:'Toes-to-bar en series largas',need:{t2b:C.T2B_LONG_MIN},move:'t2b',d:['4 × 8 seguidos','4 × 10 seguidos','4 × 12 seguidos']}]},
 du:{label:'Double unders',lv:[
  {name:'Comba simple + intentos de double under',moves:['single_under','double_under'],d:['6′ · 3 × 30″ simples + 5 intentos','6′ · 3 × 40″ simples + 8 intentos','6′ · 3 × 45″ simples + 10 intentos']},
  {name:'Simple-simple-doble',moves:['single_under','double_under'],d:['6′ de práctica · ritmo S-S-D','6′ · S-D-S-D','6′ · intenta 3–5 seguidos']},
  {name:'Double unders',move:'double_under',d:['EMOM 6′ × 10','EMOM 6′ × 12','EMOM 6′ × 15']},
  {name:'Double unders',move:'double_under',d:['EMOM 6′ × 20','EMOM 6′ × 25','EMOM 6′ × 30']},
  {name:'Double unders',move:'double_under',d:['5 × 30 seguidos','5 × 40 seguidos','5 × 50 seguidos']}]},
 hspu:{label:'Handstand push-ups',lv:[
  {name:'Pike push-ups',move:'pushup',d:['3 × 8','3 × 10','4 × 10']},
  {name:'Pike en cajón + pino en la pared',move:'pushup',d:['3 × 6 + 3 × 20″','3 × 8 + 3 × 25″','4 × 8 + 3 × 30″']},
  {name:'Wall walks + negativas de HSPU',d:['3 × 2 + 3 × 2 negativas','3 × 3 + 3 × 2','3 × 3 + 4 × 2']},
  {name:'HSPU estrictos con abmat',d:['5 × 2','5 × 3','6 × 3']},
  {name:'HSPU kipping',need:{hspu:C.HSPU_STRICT_MIN},risk:true,d:['5 × 3','5 × 4','5 × 5']}]},
/* from: nivel actual de los niveles antiguos (4 peldaños), para los registros guardados sin lv */
 dip:{label:'Fondos',from:[0,1,4,5],lv:[
  {name:'Flexiones',move:'pushup',d:['4 × 8','4 × 10','5 × 10']},
  {name:'Fondos en cajón o con banda',d:['4 × 6','4 × 8','5 × 8']},
  {name:'Fondos en paralelas',d:['4 × 3','4 × 4','5 × 4']},
  {name:'Soporte y negativas en anillas',need:{dip:C.DIP_NEG_MIN},d:['4 × 15″ de soporte + 4 × 2 negativas de 5″','4 × 20″ de soporte + 4 × 3 negativas de 5″','4 × 20″ de soporte + 5 × 3 negativas de 5″']},
  {name:'Fondos en anillas',need:{dip:C.RING_DIP_MIN},risk:true,d:['4 × 3','4 × 4','5 × 4']},
  {name:'Fondos en anillas en series',need:{dip:C.RING_DIP_SETS_MIN},risk:true,d:['5 × 5','5 × 6','5 × 7']}]},
 mu:{label:'Muscle-up en anillas',lv:[
  {name:'Agarre falso',move:'ring_row',d:['ring rows con agarre falso 3 × 8 + colgado 3 × 15″','3 × 10 + 3 × 20″','3 × 10 + 3 × 25″']},
  {name:'Transición en anillas bajas',need:{pull:C.MU_MIN},d:['4 × 5','4 × 6','5 × 6']},
  {name:'Muscle-up en anillas con banda',need:{pull:C.MU_MIN,dip:C.MU_DIP_MIN},risk:true,d:['5 × 2','5 × 3','6 × 3']},
  {name:'Muscle-up en anillas',need:{pull:C.MU_MIN,dip:C.MU_DIP_MIN},risk:true,d:['5 × 1','6 × 1','5 × 2']}]},
 bmu:{label:'Muscle-up en barra',lv:[
  {name:'Kip amplio y dominadas al pecho',need:{},moves:['kip_swing','strict_pullup'],d:['4 × 5 kip swings amplios + 4 × 2 dominadas altas','4 × 6 kip swings amplios + 4 × 3 dominadas altas','5 × 6 kip swings amplios + 4 × 3 dominadas altas']},
  {name:'Transición en barra baja con salto',need:{pull:C.BMU_MIN},d:['4 × 4','4 × 5','5 × 5']},
  {name:'Muscle-up en barra con banda',need:{pull:C.BMU_MIN,dip:C.MU_DIP_MIN},risk:true,d:['5 × 2','5 × 3','6 × 3']},
  {name:'Muscle-up en barra',need:{pull:C.BMU_MIN,dip:C.MU_DIP_MIN},risk:true,d:['5 × 1','6 × 1','5 × 2']}]}
};
/* M: tus máximos {pull, dip, hspu, t2b}. Un número suelto son dominadas. Sin dato cuenta como 0 */
function ladderItem(id,key,lvl,w,extra){const x=extra||{},cap=capFor(key,x.max);
  return resolve({id,ladder:key,lv:2,lvl:clamp(lvl,0,cap),cap,w,r:x.r,s:x.s},[])}
function capFor(key,max){const L=LADDERS[key].lv,M=max&&typeof max==='object'?max:{pull:max};let c=0;
  while(c<L.length-1&&Object.entries(L[c+1].need||{}).every(([k,v])=>(M[k]||0)>=v))c++;return c}
/* Sube un nivel al sumar 2 puntos (sesión limpia y valorada, 1; «Fácil», 2) o 3 si el siguiente es un movimiento de riesgo.
   «Técnica» o «Muy duro» reinician la cuenta y, 3 sesiones seguidas, bajan un nivel. «Molestia» baja un nivel */
function resolve(it,hist){const L=LADDERS[it.ladder];if(!L)return it;const old=L.from&&!it.lv,mp=x=>old&&x!=null?L.from[x]??L.lv.length-1:x;
  const lv0=mp(it.lvl),cap=Math.min(mp(it.cap)??L.lv.length-1,L.lv.length-1);let lvl=lv0,st=0,bad=0;
  for(const fb of hist||[]){if(!fb)continue; /* sesión sin valorar: ni suma ni reinicia */
    if(fb.includes('molestia')){lvl=Math.max(0,lvl-1);st=bad=0}
    else if(fb.includes('tecnica')||fb.includes('duro')){st=0;if(++bad>=C.DROP_STREAK){lvl=Math.max(0,lvl-1);bad=0}}
    else{bad=0;st+=fb.includes('facil')?2:1;if(lvl<cap&&st>=(L.lv[lvl+1].risk?C.UP_RISK:C.UP)){lvl++;st=0}}}
  lvl=clamp(lvl,0,cap);const v=L.lv[lvl],wk=it.w===3?0:Math.min(it.w||0,2); /* descarga: el trabajo de la semana 1 con la mitad de series estrictas */
  const det=v.d[wk].replace('{r}',it.r||3).replace('{s}',it.s||4);
  const o={...it,name:v.name,detail:det+` · nivel ${lvl+1}/${L.lv.length}`+(lvl>lv0?' ↑':lvl<lv0?' ↓':''),lvlNow:lvl,...(lvl<lv0?{dropped:true}:{})};
  delete o.move;delete o.moves;if(v.moves)o.moves=v.moves;else if(v.move)o.move=v.move;return o}
/* máximos y niveles de partida por habilidad: manda el último test; si no hay, el perfil */
function gym(prs,sk,pmax,duLvl){const last=id=>{const h=((prs[id]||{}).history||[]).filter(x=>!x.scaled);return h.length?h[h.length-1].value:null},ix=(o,k)=>{const i=o.indexOf(sk[k]);return i<0?null:i};
  const dipT=last('max_dips'),hsT=last('max_hspu'),tbT=last('max_t2b'),duT=last('max_du'),dp=ix(['No','Con banda','1–5','6 o más'],'dip'),hp=ix(['No','Solo pino en pared','Con abmat o banda','1–5 estrictos','6 o más / kipping'],'hspu'),tp=ix(T2B_OPT,'t2b'),kp=ix(['No','Kipping','Butterfly'],'kip');
  const M={pull:pmax,dip:dipT??[0,0,3,6][dp]??0,hspu:hsT??[0,0,0,3,6][hp]??0,t2b:tbT??[0,0,3,8,16][tp]??0},mu=(k,min)=>(pmax||0)>=min?(ix(['No','Alguno suelto','Series'],k)??0)+1:0;
  let pull=PULL_LV(pmax);if(pmax>=C.C2B_MIN&&kp>=1)pull=4;if(pmax>=C.BUTTERFLY_MIN&&kp===2)pull=5;
  const S=C.T2B_START,LV={pull,t2b:tbT!=null?(tbT>=S[2]?4:tbT>=S[1]?3:tbT>=S[0]?2:0):tp,du:duT!=null?(duT>=30?4:duT>=20?3:duT>=5?2:1):[0,1,3,4][duLvl]??1,
    hspu:hsT!=null?(hsT>=C.HSPU_STRICT_MIN?4:hsT>=1?3:2):hp??0,dip:dipT!=null?(dipT>=C.RING_DIP_SETS_MIN?5:dipT>=C.RING_DIP_MIN?4:dipT>=C.DIP_NEG_MIN?3:dipT>=1?2:1):[0,1,2,4][dp]??0,mu:mu('muring',C.MU_MIN),bmu:mu('mubar',C.BMU_MIN)};
  return{M,LV,tested:{pull:last('max_strict_pullups')!=null,t2b:tbT!=null,du:duT!=null,hspu:hsT!=null,dip:dipT!=null}}}
/* «Muscle-up» a secas es el objetivo antiguo: anillas */
const muGoal=goals=>goals.includes('Muscle-up en anillas')||goals.includes('Muscle-up')?'mu':goals.includes('Muscle-up en barra')?'bmu':null;
const muNeed=k=>[k==='mu'?C.MU_MIN:C.BMU_MIN,C.MU_DIP_MIN];

const LADDER_TXT=`Cada habilidad sube un nivel con 2 sesiones limpias seguidas («Fácil» cuenta doble). Kipping, chest-to-bar, butterfly, anillas y muscle-up piden 3 puntos: nunca suben con una sola sesión. «Técnica» o «Muy duro» repiten el nivel, y ${C.DROP_STREAK} seguidas o una «Molestia» lo bajan.`;
const PULL_LV=m=>m==null||m<1?0:m<C.KIP_MIN?1:m<8?2:3;
const IDX=(arr,v)=>{const i=arr.indexOf(v);return i<0?null:i};
const fmtT=s=>Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0');

function build3(D){
  const A=analyze(D),K=decide(A),prof=A.profile,prs=A.prs,sk=prof.skills||{};
  const goals=Array.isArray(prof.goals)?prof.goals:[];
  const R=K.R.filter(r=>['Frecuencia','Volumen','WODs','Clases del box'].includes(r.area));const why=(a,t)=>R.push({area:a,text:t});
  const W0=A.lastWeek+1,base=Date.now().toString(36).slice(-4);
  /* 1. Fuerza de mantenimiento */
  const M={};const NM={back_squat:'Sentadilla trasera',strict_press:'Press estricto',deadlift:'Peso muerto'};
  const plan3=k=>{const[s,r,pct]=C.B3[k];return{s,r,pct}},px=q=>`${q.s} × ${q.r} al ${q.pct}%`;
  for(const ref of ['back_squat','strict_press','deadlift']){const L=K.lifts[ref]||{},rf=A.refs[ref],now=L.e1,g=rf?rf.change:null,G=g==null?'':kgs(Math.abs(Math.round(g*10)/10));
    /* Las series del bloque 2 son submáximas: cumplirlas confirma tu 1RM. No cumplirlas nunca da más volumen que cumplirlas */
    let plan,txt;
    if(L.pain){plan={s:3,r:5,pct:null};txt=`Molestia en el bloque anterior: ${L.safe.name.toLowerCase()} 3 × 5 por RPE.`}
    else if(!L.exp&&L.none&&now){plan=plan3('none');txt=`Sin series valoradas en el último bloque: ${px(plan)}, sin subir ni bajar.`}
    else if(g==null){plan=plan3('none');txt=now?`1RM de referencia ${kgs(now)} kg. Sin dato previo para comparar: ${px(plan)}.`:'Sin carga registrada: 3 × 3 a RPE 8.';if(!now)plan.pct=null}
    else if(g<0){plan=plan3('down');txt=`Bajó un ${G}% (de ${kgs(rf.before)} a ${kgs(rf.now)} kg): probablemente fatiga, ${px(plan)} y vigilo el RPE.`}
    else if(L.missed){plan=plan3('missed');txt=`No completaste lo pautado ${L.missed===1?'en 1 sesión':'en '+L.missed+' sesiones'}: mantengo el volumen bajo y bajo un poco la carga, ${px(plan)}.`}
    else if(L.duro){plan=plan3('hard');txt=`Completaste lo pautado, pero te resultó muy duro: ${px(plan)}.`}
    else if(g>=5){plan=plan3('up5');txt=`Subió un ${G}% (de ${kgs(rf.before)} a ${kgs(rf.now)} kg): mantener con ${px(plan)}.`}
    else if(g>=2.5){plan=plan3('up2');txt=`Subió un ${G}%: ${px(plan)}.`}
    else if(L.facil>=2){plan=plan3('easy');txt=`Completaste todo lo pautado y te resultó fácil: ${px(plan)}.`}
    else{plan=plan3('met');txt=`Completaste todo lo pautado${L.top?` (hasta ${kgs(L.top)} kg)`:''}: vas bien, ${px(plan)}.`}
    if(ref==='strict_press'&&plan.pct)plan.pct+=C.SCHEME.strict_press.pct;if(ref==='deadlift')plan.s=Math.min(3,plan.s);
    if(plan.pct!=null&&K.vol<0)plan.s=Math.max(2,plan.s-1);
    M[ref]={...plan,e1:now,pain:L.pain};why(NM[ref],txt)}
  const strM=(ref,w)=>{const P=M[ref];if(P.pain){const v=K.lifts[ref].safe;return{id:'e_'+ref,base:ref,pz:K.lifts[ref].pz,name:v.name,move:v.move,detail:`3 × 5 a RPE 7 · ${v.note}`,track:'sets',sets:3,reps:5,rpe:'7'}}
    const dl=w===3,sets=dl?2:P.s,q=P.pct?load(K,ref,dl?70:P.pct,P.r,0,P.e1,dl):null;
    return{id:'e_'+ref,name:NM[ref],detail:q?`${sets} × ${P.r} al ${kgs(q.pct)}%`+(q.kg?` · ≈ ${kgs(q.kg)} kg`:''):`${sets} × ${P.r} a RPE 8`,track:'sets',sets,reps:P.r,ref,...(q||{}),rpe:dl?'6':'8'}};
  /* 2. Halterofilia: técnica vs fuerza */
  const rfv=r=>A.refs[r]?A.refs[r].e1rm_referencia:null,pc=rfv('power_clean'),bs=rfv('back_squat');const ratio=pc&&bs?pc/bs:null;
  const pcL=K.lifts.power_clean||{};let wl=ratio==null?'tech':ratio<0.6?'tech':ratio>0.7?'strength':'balanced';if(pcL.tech)wl='tech';
  why('Halterofilia',ratio==null?'Sin datos de clean y sentadilla: bloque técnico con complejos ligeros.':`Tu power clean es el ${Math.round(ratio*100)}% de tu sentadilla (lo normal es 65–70%). ${wl==='tech'?(pcL.tech?'Marcaste «Técnica» en el clean, así que ':'')+(pcL.tech?'te':'Te')+' limita la técnica: complejos al 60–70%.':wl==='strength'?'Te limita la fuerza: clean pulls al 90–100% y front squat, con 3 × 2 de power clean técnico para no perder el gesto.':'Equilibrado: power clean pesado a 2 repeticiones.'}`);
  const pcv=n=>({id:'e_wl',base:'power_clean',pz:pcL.pz,name:pcL.safe.name,move:pcL.safe.move,detail:`${n} × 5 a RPE 6-7 · ${pcL.safe.note}`,track:'sets',sets:n,reps:5,rpe:'6-7'});
  const wlItems=w=>{if(w===3)return pcL.pain?[pcv(2)]:[{id:'e_wl',name:'Hang power clean',detail:'4 × 2 al 60% · técnica',track:'sets',sets:4,reps:2,ref:'power_clean',...load(K,'power_clean',60,2,0,pc,true),rpe:'6'}];
    const gd=(ref,p)=>{const e=K.lifts[ref].e1;return e?Math.max(BAR(),r25(e*p/100,ref)):null},gk=k=>k?` · guía ≈ ${kgs(k)} kg`:'',sk0=gd('hang_power_snatch',[55,60,65][w]),fk=gd('front_squat',[74,77,80][w]);
    const snL=K.lifts.hang_power_snatch,snatch=snL.pain?{id:'e_sn',base:'hang_power_snatch',pz:snL.pz,name:snL.safe.name,move:snL.safe.move,detail:`4 × 6 a RPE 6 · ${snL.safe.note}`,track:'sets',sets:4,reps:6,rpe:'6'}:{id:'e_sn',name:'Hang power snatch',detail:`EMOM 6′ × 2 · ${['ligero','RPE 7','RPE 7-8'][w]}`+gk(sk0),track:'sets',sets:6,reps:2,ref:'hang_power_snatch',...(sk0?{kg:sk0}:{}),rpe:['6','7','7-8'][w]};
    if(pcL.pain)return[pcv(4),snatch];
    if(wl==='tech'){const q=load(K,'power_clean',[60,65,70][w],3,0,pc),p=kgs(q.pct);return[{id:'e_wl',name:'Complejo de clean',moves:['hang_muscle_clean','hang_power_clean','power_clean'],detail:`EMOM 8′ · 1 hang muscle clean + 1 hang power clean + 1 power clean al ${p}%`+(pc?` · ≈ ${kgs(q.kg)} kg`:''),track:'sets',sets:8,reps:3,ref:'power_clean',...q,rpe:'6-7'},snatch]}
    if(wl==='strength'){const p=[90,95,100][w],tq=load(K,'power_clean',[65,68,70][w],2,0,pc),fL=K.lifts.front_squat,fsv=fL.pain?{id:'e_fs',base:'front_squat',pz:fL.pz,name:fL.safe.name,move:fL.safe.move,detail:`3 × 5 a RPE 6-7 · ${fL.safe.note}`,track:'sets',sets:3,reps:5,rpe:'6-7'}:null;return[{id:'e_wl',name:'Clean pull',move:'deadlift',detail:`3 × 3 al ${p}% de tu clean`+(pc?` · ≈ ${kgs(r25(pc*p/100))} kg`:''),track:'sets',sets:3,reps:3,rpe:'7'},{id:'e_pc',name:'Power clean · técnica',detail:`3 × 2 al ${kgs(tq.pct)}%`+(tq.kg?` · ≈ ${kgs(tq.kg)} kg`:''),track:'sets',sets:3,reps:2,ref:'power_clean',...tq,rpe:'6-7'},fsv||{id:'e_fs',name:'Sentadilla frontal',detail:`3 × 3 · RPE ${[7,7.5,8][w]}`.replace('.',',')+gk(fk),track:'sets',sets:3,reps:3,ref:'front_squat',...(fk?{kg:fk}:{}),rpe:String([7,7.5,8][w])},snatch]}
    const q=load(K,'power_clean',[75,78,80][w],2,0,pc),p=kgs(q.pct);return[{id:'e_wl',name:'Power clean',detail:`5 × 2 al ${p}%`+(pc?` · ≈ ${kgs(q.kg)} kg`:''),track:'sets',sets:5,reps:2,ref:'power_clean',...q,rpe:'7-8'},snatch]};
  /* 3. Gimnásticos */
  const pmax=(prs.max_strict_pullups&&prs.max_strict_pullups.history&&prs.max_strict_pullups.history.length)?prs.max_strict_pullups.history[prs.max_strict_pullups.history.length-1].value:K.pull;
  const GY=gym(prs,sk,pmax,K.du),M_=GY.M;const pl=GY.LV.pull,pullVol=w=>RU.pullVolume(pmax,w);
  why('Dominadas',pmax==null?'Sin test de dominadas: empiezo por negativas.':`Último test: ${pmax} estrictas. Volumen semanal ≈ 3 × tu máximo (${3*pmax} reps) en series de ${pullVol(0).r}, +10% cada semana. Nivel de partida ${pl+1}/6${pmax<C.KIP_MIN?` · el kipping llegará con ${C.KIP_MIN} estrictas`:''}.`);
  let tl=GY.LV.t2b??(K.t2bLvl<=1?0:2);
  const tFb=Object.values(A.fbItems).find(o=>/toes|knee/i.test(o.name));if(tFb&&(tFb.duro||tFb.tecnica)&&tl>0)tl--;
  why('Toes-to-bar',`Nivel de partida ${tl+1}/5 (${LADDERS.t2b.lv[tl].name.toLowerCase()})${tFb&&(tFb.duro||tFb.tecnica)?', un nivel por debajo por tu feedback':''}.`);
  const dl=GY.LV.du;
  why('Double unders',`Nivel de partida ${dl+1}/5. ${dl>=3?'Entran en los WODs.':'En los WODs, escala con 2 simples por cada double under hasta que hagas 20 seguidos.'}`);
  const hsGoal=goals.includes('Handstand push-ups');const push=hsGoal?'hspu':'dip';
  let ph=Math.min(GY.LV[push],capFor(push,M_));
  if(K.lifts.strict_press&&K.lifts.strict_press.pain)ph=0;
  why(hsGoal?'HSPU':'Empuje gimnástico',hsGoal?`Es uno de tus objetivos: escalera de HSPU desde el nivel ${ph+1}/5. El kipping llega con ${C.HSPU_STRICT_MIN} estrictos.`:`Fondos desde el nivel ${ph+1}/${LADDERS.dip.lv.length} (HSPU no está en tus objetivos). Las anillas llegan con ${C.RING_DIP_MIN} fondos en paralelas.`);
  const mk_=muGoal(goals);let ml=0;if(mk_){const [mp,md]=muNeed(mk_),nm=LADDERS[mk_].label;ml=Math.min(GY.LV[mk_],capFor(mk_,M_));
    why('Muscle-up',(pmax||0)>=mp&&M_.dip>=md?`Tienes ${pmax} dominadas y ${M_.dip} fondos: ${nm.toLowerCase()} desde el nivel ${ml+1}/4.`:`${nm}: pide ${mp} dominadas estrictas (tienes ${pmax??0}) y ${md} fondos (tienes ${M_.dip}). De momento, ${LADDERS[mk_].lv[ml].name.toLowerCase()}.`)}
  why('Progresión',LADDER_TXT);
  const pullS=pl===0?'ring rows':pl===1?'saltando + negativa':pl<3?'estrictas o con banda':'kipping';
  const t2bS=tl<=1?'knee raises':tl===2?'T2B o knee raises':'T2B';
  const duS=dl>=3?'':' (o el doble de simples)';
  /* 4. Motor */
  const row=prs.row_2k&&prs.row_2k.best;const split=row?row/4:null;
  const paceN=m=>split?`ritmo ${fmtT(split+RU.rowOff(m))}/500 m`:'ritmo 7/10',pace=paceN(4);
  why('Motor',row?`Remo 2.000 m en ${fmtT(row)} (${fmtT(split)}/500 m): intervalos de 4′ a ${fmtT(split+RU.rowOff(4))}/500 m, de 7′ a ${fmtT(split+RU.rowOff(7))}/500 m, y trabajo largo a ritmo de conversación.`:'Sin test de remo: intervalos a ritmo 7/10; el test de la semana 4 fijará tus ritmos.');
  /* 5. Sesiones */
  const out=[];let order=Math.max(0,...(D.sessions||[]).map(s=>s.order||0));const two=K.third==='none';
  const mk=(w,L,title,focus,blocks,opt)=>({id:`b3${base}-w${w+1}${L.toLowerCase()}`,block:3,order:++order,week:W0+w,label:L,optional:!!opt,title,focus,blocks});
  const cd=(t,m)=>({id:'b9',kind:'cooldown',title:'Vuelta a la calma',minutes:m||5,items:[{id:'e_cd',name:t,detail:(m||5)+'′'}]});
  const W=(id,title,format,min,items,scaled,extra)=>wodBlock(id,title,format,min,items,K,scaled,extra||{});
  for(let w=0;w<4;w++){
    if(w<3){
      const gymA=[ladderItem('g_pull','pull',pl,w,{max:M_,...pullVol(w)}),ladderItem('g_t2b','t2b',tl,w,{max:M_})];
      if(mk_)gymA.push(ladderItem('g_'+mk_,mk_,ml,w,{max:M_}));
      if(two)gymA.push(ladderItem('g_du','du',dl,w));
      const wodsA=[
        ()=>W('b4','AMRAP {M}′','AMRAP {M}′',12,[{id:'w1',name:'Dominadas',detail:'5 · '+pullS},{id:'w2',name:'Box jumps',detail:'10 · 60/50 cm'},{id:'w3',name:'Wall balls',detail:'12 · 9/6 kg'}],'ring rows y step-ups',{}),
        ()=>W('b4','EMOM {M}′','EMOM {M}′ · 4 rondas',12,[{id:'w1',name:'Min 1 · Toes-to-bar',detail:'8 · '+t2bS},{id:'w2',name:'Min 2 · Wall balls',detail:'12 · 9/6 kg'},{id:'w3',name:'Min 3 · Remo',detail:'12/10 cal'}],'knee raises y wall ball de 6 kg',{resultType:'none'}),
        ()=>W('b4','Cindy','AMRAP 20′',20,[{id:'w1',name:'Dominadas',detail:'5 · '+pullS},{id:'w2',name:'Flexiones',detail:'10'},{id:'w3',name:'Sentadillas al aire',detail:'15'}],'ring rows y flexiones en cajón',{benchmark:'cindy',notes:'Benchmark de gimnásticos: anota rondas + reps.'})];
      out.push(mk(w,'A','Dominadas y sentadilla','Gimnásticos · pierna',[
        {id:'b1',kind:'warmup',title:'Calentamiento',minutes:8,format:'2 rondas',items:[{id:'e1',name:'Remo',detail:'250 m'},{id:'e2',name:'Scap pull-ups',detail:'8'},{id:'e3',name:'Kip swings',detail:'8'},{id:'e4',name:'Hollow hold',detail:'20″'},{id:'e5',name:'Sentadilla goblet',detail:'8'}]},
        {id:'b2',kind:'skill',title:'Gimnásticos',minutes:gymA.length>2&&w<2?15:12,format:'En fresco · calidad antes que cantidad',notes:'Para cada serie antes de que se rompa la técnica. Si un nivel te sale limpio dos sesiones seguidas, la app te sube al siguiente.',items:gymA},
        {id:'b3',kind:'strength',title:'Fuerza · mantenimiento',minutes:w===2?10:12,items:[strM('back_squat',w)]},
        wodsA[w](),cd('Hombros, dorsal y cadera')]));
      const pushI=ladderItem('g_push',push,ph,w,{max:M_});
      const B_=[{id:'b1',kind:'warmup',title:'Calentamiento',minutes:8,items:[{id:'e1',name:'Bici',detail:'2′'},{id:'e2',name:'Progresión de snatch',detail:'overhead squat, snatch balance, hang muscle snatch · 3 de cada'},{id:'e3',name:'Band pull-aparts',detail:'10'}]},
        {id:'b2',kind:'skill',title:'Halterofilia',minutes:wl==='strength'&&!pcL.pain?17:14,format:wl==='tech'?'Técnica':wl==='strength'?'Fuerza para el clean':'Potencia',items:wlItems(w)},
        {id:'b3',kind:'strength',title:'Fuerza · mantenimiento',minutes:10,items:[strM('strict_press',w)]}];
      if(!two){B_.push({id:'b4',kind:'skill',title:'Empuje gimnástico',minutes:7,items:[pushI]});B_.push(W('b5','AMRAP {M}′','AMRAP {M}′',8,[{id:'w1',name:'Power cleans',detail:L2('5 · 50/35 kg','5 · 35/25 kg',K)},{id:'w2',name:'Flexiones',detail:'8'},{id:'w3',name:'Abmat sit-ups',detail:'10'}],'power clean a 35 kg',{}))}
      else B_.push(W('b5','Intervalos','3 × 4′ remo · 1′ descanso',14,[{id:'w1',name:'Remo',detail:'4′ · '+pace}],'bici si el remo está ocupado',{resultType:'none'}));
      B_.push(cd('Muñecas, hombros y dorsal'));
      out.push(mk(w,'B','Halterofilia y empuje','Halterofilia · empuje',B_));
      if(!two){const C_=[{id:'b1',kind:'warmup',title:'Calentamiento',minutes:7,items:[{id:'e1',name:'Remo',detail:'500 m progresivo'},{id:'e2',name:'Comba simple',detail:'1′'},{id:'e3',name:'Good mornings con barra vacía',detail:'10'}]},
          {id:'b2',kind:'skill',title:'Double unders',minutes:7,items:[ladderItem('g_du','du',dl,w)]}];
        if(w!==1)C_.push({id:'b3',kind:'strength',title:'Fuerza · mantenimiento',minutes:10,items:[strM('deadlift',w)]});
        else C_.push({id:'b3',kind:'accessory',title:'Core',minutes:6,format:'3 rondas',items:[{id:'a1',name:'Hollow hold',detail:'30″'},{id:'a2',name:'Plancha lateral',detail:'30″ por lado'},{id:'a3',name:'Superman',detail:'10'}]});
        const aero=[
          W('b4','Intervalos','4 × 4′ · 1′ descanso',19,[{id:'w1',name:'Remo',detail:'4′ · '+pace},{id:'w2',name:'Descanso',detail:'1′'}],'bici o carrera',{resultType:'none',notes:'Mismo ritmo en los 4 intervalos.'}),
          W('b4','Motor largo','24′ a ritmo de conversación',24,[{id:'w1',name:'Remo',detail:'500 m'},{id:'w2',name:'Kettlebell swings',detail:'15 · 24/16 kg'},{id:'w3',name:'Carrera',detail:'400 m'},{id:'w4',name:'Double unders',detail:'30'+duS}],'kettlebell de 16 kg',{resultType:'rounds',notes:'Debes poder hablar en frases cortas todo el rato.'}),
          W('b4','Intervalos','3 × 7′ · 2′ descanso',23,[{id:'w1',name:'Remo',detail:'500 m · '+paceN(7)},{id:'w2',name:'Burpees',detail:'10'},{id:'w3',name:'Double unders',detail:'40'+duS}],'bici y simples',{resultType:'reps'})][w];
        C_.push(aero,cd('Isquios y espalda baja'));
        out.push(mk(w,'C','Motor y comba','Aeróbico · comba',C_,K.third!=='required'))}
    }else{
      out.push(mk(w,'A','Test de dominadas y motor suave','Descarga · test',[
        {id:'b1',kind:'warmup',title:'Calentamiento',minutes:8,items:[{id:'e1',name:'Remo',detail:'250 m'},{id:'e2',name:'Scap pull-ups',detail:'8'},{id:'e3',name:'Flexiones',detail:'8'},{id:'e4',name:'Sentadillas al aire',detail:'10'}]},
        {id:'b2',kind:'skill',title:'Test de dominadas',minutes:5,notes:'Una serie, solo estrictas, sin balanceo.',items:[{id:'t1',name:'Dominadas estrictas máx.',detail:'1 serie',track:'value',ref:'max_strict_pullups'},...(two?[{id:'t3',name:'Double unders seguidos máx.',detail:'mejor de 3 intentos',track:'value',ref:'max_du'}]:[])]},
W('b3','Motor suave','{M}′ a ritmo de conversación',15,[{id:'w1',name:'Bici',detail:'2′'},{id:'w2',name:'Sentadillas al aire',detail:'10'},{id:'w3',name:'Plancha',detail:'30″'}],'',{resultType:'none'}),cd('Hombros y dorsal')]));
      const Bt=[{id:'b1',kind:'warmup',title:'Calentamiento',minutes:8,items:[{id:'e1',name:'Bici',detail:'2′'},{id:'e2',name:'Kip swings',detail:'8'},{id:'e3',name:'Band pull-aparts',detail:'10'}]},
        {id:'b2',kind:'skill',title:'Test de toes-to-bar y empuje',minutes:7,items:[{id:'t2',name:'Toes-to-bar seguidos máx.',detail:'1 serie',track:'value',ref:'max_t2b'},{id:'t4',name:hsGoal?'HSPU estrictos máx.':'Fondos estrictos máx.',detail:hsGoal?'1 serie, sin kipping':'1 serie en paralelas',track:'value',ref:hsGoal?'max_hspu':'max_dips'}]},
        {id:'b3',kind:'skill',title:'Halterofilia ligera',minutes:8,items:wlItems(3)},
        {id:'b4',kind:'strength',title:'Fuerza · descarga',minutes:8,items:[strM('strict_press',3)]}];
      if(two)Bt.push(W('b5','Remo 2.000 m','Por tiempo',12,[{id:'w1',name:'Remo',detail:'2.000 m'}],'',{resultType:'time',benchmark:'row_2k',notes:'Re-test: compara con el bloque 1.'}));
      Bt.push(cd('Muñecas y hombros'));
      out.push(mk(w,'B','Tests: toes-to-bar y técnica','Descarga · test',Bt));
      if(!two)out.push(mk(w,'C','Tests: comba y remo 2.000 m','Descarga · test',[
        {id:'b1',kind:'warmup',title:'Calentamiento',minutes:8,items:[{id:'e1',name:'Remo progresivo',detail:'500 m'},{id:'e2',name:'Comba simple',detail:'1′'}]},
        {id:'b2',kind:'skill',title:'Test de double unders',minutes:5,items:[{id:'t3',name:'Double unders seguidos máx.',detail:'mejor de 3 intentos',track:'value',ref:'max_du'}]},
        W('b3','Remo 2.000 m','Por tiempo',12,[{id:'w1',name:'Remo',detail:'2.000 m'}],'',{resultType:'time',benchmark:'row_2k',notes:'Re-test: compara con el bloque 1. Sal controlado y aprieta los últimos 500 m.'}),
        cd('Remo muy suave + isquios',8)],K.third!=='required'))}
  }
  finishBlock(out,A,K,why);
  return{analysis:A,decisions:R,sessions:out,firstWeek:W0,meta:{blockName:'Bloque 3 · Gimnásticos y motor',
    blockGoal:`Cuatro semanas para subir de nivel en dominadas, toes-to-bar, comba${hsGoal?' y HSPU':''}${mk_?' y muscle-up':''} y ganar motor aeróbico, manteniendo la fuerza. La semana ${W0+2} hace Cindy y la ${W0+3} descarga con tests de dominadas, toes-to-bar, double unders y remo 2.000 m.`,
    coachNotes:'Los gimnásticos van en fresco al principio. Cada habilidad sube de nivel sola con 2 sesiones limpias seguidas; «Técnica» la mantiene y «Molestia» la baja.'}}}

const EXPLAIN={
 2:['<b>Cargas:</b> parte de tu 1RM de referencia en cada básico (el mejor dato de tus 2 últimos bloques; si no hay, del perfil) y usa ondas de 5, 4 y 3 repeticiones al 72, 78 y 84%, con una semana 4 de descarga al 65%.','<b>Ajuste por levantamiento:</b> +1 por cada «Fácil», −1 por cada «Muy duro» o serie sin completar y −2 por cada «Molestia». Con +2 o más sube 5 puntos, con +1 sube 2,5, con −1 baja 5 y con −2 o menos baja 10. Los kilos no suben más de un 7,5% de un bloque a otro, y cada número de repeticiones tiene su % máximo.','<b>Molestias:</b> cambia el ejercicio por una variante más segura que va por RPE, y en los WODs sustituye los movimientos que cargan esa zona. Por una lesión del perfil sin molestia reciente solo anota la alternativa.','<b>Técnica:</b> no sube la carga y añade un ejercicio de técnica en el calentamiento.','<b>Volumen:</b> con RPE medio de 8,5 o más, o con cansancio marcado 3 veces, quita una serie. Con RPE de 6,5 o menos, o con «Me sentí fuerte» 3 veces, añade una (nunca dos). El cansancio siempre gana.','<b>Frecuencia:</b> con menos del 70% de las sesiones obligatorias, o con 3 clases del box o más por semana, deja 2 sesiones. Si haces el 75% de las C con RPE de 7,5 o menos, la C pasa a ser fija y sigue fija mientras lo mantengas. Con 2 clases del box o más, el acondicionamiento de la C va a ritmo de conversación.','<b>WODs:</b> cada movimiento se escala por su cuenta. La barra no pasa del 50–65% del 1RM que la limita, y los gimnásticos van según tu nivel. «Me sobró» 2 veces o más (y en el 30% de los WODs) alarga un 15% los AMRAP y EMOM y da un 15% más de trabajo en los WODs por tiempo, con el mismo cap; «No terminé» hace lo contrario. Si dices cómo escalaste (peso, repeticiones o movimiento), solo cambia eso. Los benchmarks nunca se alargan ni se recortan.','<b>55 minutos:</b> cuento calentamiento, series de aproximación, descansos según el %, y 1′ por cambio de bloque. Si no cabe, recorto en este orden: vuelta a la calma, calentamiento, accesorios, skills secundarios, WOD y 1 serie del levantamiento secundario. Nunca el principal, los tests ni los benchmarks.','<b>Unilateral y core:</b> 6′ a la semana en la sesión con más margen.'],
 3:['<b>Fuerza de mantenimiento:</b> compara tu 1RM antes y después del bloque 2. Si subió un 5% o más, 3 × 3 al 82%. Entre 2,5 y 5%, 4 × 3 al 80%. Si no subió pero completaste las series con su peso, 4 × 3 al 80% (o 3 × 3 al 82% si marcaste «Fácil» 2 veces). Si te resultó muy duro, 3 × 3 al 80%. Si dejaste repeticiones, 3 × 3 al 78%. Si bajó, 3 × 3 al 75% (fatiga).','<b>Halterofilia:</b> si tu power clean es menos del 60% de tu sentadilla, o marcaste «Técnica», hace complejos ligeros. Si es más del 70%, hace clean pulls al 90–100% y front squat. Si está en medio, power clean pesado. El hang power snatch va 2 veces por semana en EMOM.','<b>Dominadas:</b> el volumen semanal es 3 veces tu máximo, en series del 55% del máximo, y sube un 10% cada semana. Todo se redondea al entero más cercano, entre 3 y 8 series; en descarga, la mitad de series. Kipping solo con 5 estrictas o más, chest-to-bar con 8 y butterfly con 8 estrictas y kipping dominado.','<b>Toes-to-bar, double unders y empuje:</b> el nivel de partida sale de tus tests o tu perfil. Toes-to-bar: sueltos con 1, series con 3 y series largas con 10 seguidos. Fondos: cajón o banda, paralelas, negativas en anillas (3 fondos) y anillas (5). HSPU kipping con 5 estrictos. Muscle-up en anillas con 10 dominadas y 5 fondos; en barra, con 8 y 5.','<b>Progresión sesión a sesión:</b> '+LADDER_TXT,'<b>Motor:</b> los ritmos salen de tu remo de 2.000 m (ritmo por 500 m + 8–10″). Los intervalos progresan de 4 × 4′ a 3 × 7′ y hay un día de trabajo largo a ritmo de conversación.','<b>Semana 4:</b> descarga y tests de dominadas, toes-to-bar, double unders, remo 2.000 m y Cindy.','<b>Igual que en el bloque 2:</b> las reglas de cansancio, frecuencia, clases del box, molestias y WODs escalados.']};
const BUILDERS={2:build,3:build3};
const NAMES={2:'Bloque 2 · Fuerza base',3:'Bloque 3 · Gimnásticos y motor'};
window.HGEN={build,build3,BUILDERS,NAMES,EXPLAIN,LADDERS,resolve,analyze,decide,version:6,rules:C,reference:RU.reference,
  _:{RU,load,finishBlock,wodBlock,r25,kgs,clamp,num,avg,extraSets,ladderItem,capFor,gym,muGoal,muNeed,LADDER_TXT,BAR,PULL_LV,IDX,fmtT,L2,rangeKg,PROFILE_LIFT,PROFILE_PULL,ZONE_LIFTS}};
})();
