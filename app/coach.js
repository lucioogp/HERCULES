/* HERCULES · Autorregulación: ajuste del día, sin box, vuelta tras un parón, recálculo de un bloque empezado,
   bloque 1 según experiencia y contexto de las clases del box. Todo determinista y reversible:
   una sesión ajustada guarda su versión original en `orig` y se puede deshacer. */
(function(){
'use strict';
const G=window.HGEN,RU=window.HRULES;if(!G||!RU)return;
const C=RU.C,kgs=G._.kgs,ZL=G._.ZONE_LIFTS,copy=o=>JSON.parse(JSON.stringify(o)),half=x=>Math.round(x*2)/2;
const blk=RU.blk;

/* ---------- piezas ---------- */
const setTxt=(it,rest)=>`${it.sets} × ${it.reps}${it.pct?` al ${kgs(it.pct)}%`:it.rpe?` a RPE ${it.rpe}`:''}${it.kg?` · ≈ ${kgs(it.kg)} kg`:''}${rest?' · '+rest:''}`;
/* baja carga y series de un ejercicio con series. Queda como «descarga»: no sube ni baja tu 1RM de referencia */
function lighten(it,cut,less,note){if(it.track!=='sets')return it;const o={...it};
  if(RU.isTest(it)||it.guided){for(const k of ['test','guided','pct','pctBase','e1','kg'])delete o[k];Object.assign(o,{name:it.name.replace(/ · test.*$/,''),sets:3,reps:3,rpe:'6-7',deload:true});o.detail=setTxt(o,note);return o}
  o.sets=Math.max(Math.min(2,it.sets||2),(it.sets||3)-less);
  if(it.pct){o.pct=half(it.pct*(1-cut));if(it.e1&&it.kg)o.kg=Math.max(RU.bar(),RU.round(it.e1*o.pct/100,it.ref));o.rpe='6'}
  else if(it.rpe)o.rpe='6';
  o.deload=true;o.detail=setTxt(o,note);return o}
const syncFmt=b=>{const it=b.items.find(i=>i.track==='sets');if(it&&b.format)b.format=/EMOM/.test(it.detail)?b.format:it.detail.split(' · ')[0];if(it&&/test|single/i.test(b.title))b.title='Fuerza ligera'};
const dropTests=b=>{const n=b.items.length;b.items=b.items.filter(i=>i.track!=='value');return n-b.items.length};
function easyWod(b,f,why){const was=b.benchmark;b.minutes=Math.max(C.TIME.wod,Math.round(b.minutes*f));
  for(const k of ['benchmark','is_fixed_benchmark'])delete b[k];Object.assign(b,{title:was?'Motor suave':b.title.replace(/^(AMRAP|EMOM|For time|Intervalos).*$/i,'Motor suave'),format:`${b.minutes}′ a ritmo de conversación`,resultType:'none',notes:why+(was?' El benchmark queda pendiente para otro día.':'')});
  b.items=b.items.map(i=>({...i,name:i.name.replace(/^min\S*\s+\S+\s*·\s*/i,''),detail:was&&!/^\d/.test(i.detail||'')?'8 · ligero, sin prisa':RU.scaleReps(i.detail||'',.7)}))}

/* ---------- sin box: todo a peso corporal o con mochila ---------- */
const TR_REF={back_squat:['Split squat con mochila','db_lunge','4 × 12 por pierna · 60″ descanso'],front_squat:['Sentadilla con mochila y pausa','goblet_squat','4 × 15 · 2″ abajo'],
  strict_press:['Pike push-ups','pushup','4 × 8–12'],push_press:['Pike push-ups con pies elevados','pushup','4 × 6–10'],deadlift:['Peso muerto a una pierna con mochila','good_morning','4 × 10 por pierna'],
  power_clean:['Saltos verticales','box_jump','5 × 5 · máxima altura'],clean_jerk:['Burpee con salto alto','burpee','5 × 5 · explosivo'],hang_power_snatch:['Saltos de longitud','box_jump','5 × 4 · baja controlado'],snatch:['Saltos de longitud','box_jump','5 × 4']};
const TR_LAD={pull:['Remo invertido bajo una mesa','ring_row','4 × 8'],t2b:['V-ups','situp','4 × 12'],du:['Comba o saltos en el sitio','single_under','6 × 40″'],hspu:['Pike push-ups','pushup','4 × 8'],dip:['Fondos en silla o banco','pushup','4 × 10'],mu:['Flexiones con manos juntas','pushup','4 × 10'],bmu:['Flexiones con manos juntas','pushup','4 × 10']};
const TR_WOD=[[/remo|bici/i,'Carrera','run','400 m'],[/wall ball|thruster|sentadilla frontal|goblet/i,'Sentadillas al aire','air_squat'],[/kettlebell|peso muerto/i,'Puente de glúteo a una pierna','glute_bridge'],[/clean|snatch|jerk/i,'Burpees','burpee'],
  [/push press|hspu/i,'Flexiones','pushup'],[/dominada|ring row/i,'Flexiones','pushup'],[/toes|knee raise/i,'Abmat sit-ups','situp'],[/box jump/i,'Saltos a un banco','box_jump'],[/double under|comba/i,'Pogo jumps','pogo']];
const TR_FILL=[['Zancadas','lunge','16'],['Hollow hold','hollow','30″'],['Sentadillas al aire','air_squat','20'],['Superman','superman','15']];
function noBox(s){for(const b of s.blocks){
    if(b.kind==='warmup'){Object.assign(b,{format:'2 rondas',items:[{id:'e1',name:'Carrera suave',move:'run',detail:'2′'},{id:'e2',name:'Sentadillas al aire',detail:'10'},{id:'e3',name:'Inchworms',detail:'5'}]});continue}
    if(b.kind==='cooldown')continue;
    if(b.kind==='wod'){const was=b.benchmark,used=new Set();for(const k of ['benchmark','is_fixed_benchmark'])delete b[k];if(was){const time=b.resultType==='time';Object.assign(b,{title:'WOD sin box',format:time?`5 rondas · cap ${b.minutes}′`:`AMRAP ${b.minutes}′`})}
      b.items=b.items.map(i=>{const pre=(/^min\S*\s+\S+\s*·\s*/i.exec(i.name)||[''])[0],n=i.name.slice(pre.length),t=TR_WOD.find(([re])=>re.test(n));let o=[n,null,i.detail];
        if(t){const r=/^(\d+)(?= |$|\/)/.exec(i.detail||'');o=[t[1],t[2],t[3]||(r&&!/ m\b| cal/.test(i.detail)?String(Math.min(30,+r[1])):'12')]}
        if(used.has(o[0])){const f=TR_FILL.find(x=>!used.has(x[0]));if(f)o=f}used.add(o[0]);const{moves,move,...rest}=i;return{...rest,name:pre+o[0],detail:o[2],...(o[1]?{move:o[1]}:move?{move}:{})}});
      b.notes='Versión sin box.'+(was?' El benchmark queda pendiente para cuando vuelvas.':'');continue}
    b.items=b.items.map(i=>{const t=i.ladder?TR_LAD[i.ladder]:TR_REF[i.ref||i.base]||(/remo con/i.test(i.name)?['Remo invertido bajo una mesa','ring_row','3 × 10']:/thruster/i.test(i.name)?['Sentadillas al aire','air_squat','3 × 10']:/farmer/i.test(i.name)?['Bird dogs','bird_dog','3 × 10']:/unilateral|core/i.test(b.title)?null:/dominada|ring row|kip/i.test(i.name)?TR_LAD.pull:/toes|knee raise/i.test(i.name)?TR_LAD.t2b:/under|comba/i.test(i.name)?TR_LAD.du:/fondos/i.test(i.name)?TR_LAD.dip:i.track==='sets'?TR_REF.deadlift:/box jump|kettlebell|squat snatch|overhead|clean|jerk|snatch/i.test(i.name)?['Plancha lateral','side_plank','3 × 30″ por lado']:null);
      return t?{id:i.id,name:t[0],move:t[1],detail:t[2]}:{...i,name:i.name.replace(/con mancuernas?/,'con mochila')}});
    b.items=b.items.filter((i,k)=>b.items.findIndex(x=>x.name===i.name)===k);delete b.format;b.notes='';if(/test|clean|snatch|jerk|máxim/i.test(b.title))b.title='Fuerza sin material'}}

/* ---------- ajuste del día ---------- */
const MODES={fatiga:'Hoy vas cansado',tiempo:'Hoy tienes poco tiempo',molestia:'Hoy te molesta algo',viaje:'Sin box',vuelta:'Vuelta progresiva'};
const original=s=>{if(!s.orig)return copy(s);const{orig,day,...r}=copy(s);return{...r,...orig}};
/* o: {mode, zones, minutes, cut, less, date} → sesión nueva. Se parte siempre de la original, nunca de otro ajuste */
function adjust(session,o){const base=original(session),s=copy(base),m=o.mode,day={mode:m,...(o.zones&&o.zones.length?{zones:o.zones}:{}),...(o.date?{date:o.date}:{})};let txt='';
  if(m==='fatiga'||m==='vuelta'){const cut=o.cut??C.DAY_CUT,less=o.less??1;let tests=0;const what=m==='fatiga'?'día cansado':'vuelta';
    for(const b of s.blocks){if(b.kind==='warmup'||b.kind==='cooldown')continue;
      if(b.kind==='wod'){if(m==='fatiga'||RU.isFixed(b)){if(b.benchmark)tests++;easyWod(b,m==='fatiga'?.75:.85,m==='fatiga'?'Ritmo suave: debes poder hablar.':'Vuelve a ritmo controlado.')}else b.notes=((b.notes||'')+' Vuelta progresiva: ritmo 6-7/10, sin apurar.').trim();continue}
      tests+=b.items.filter(i=>RU.isTest(i)).length+dropTests(b);const had=b.items.some(i=>RU.isTest(i)||i.guided);b.items=b.items.map(i=>lighten(i,cut,less,what));syncFmt(b);if(had)b.notes='Sin buscar máximos hoy.';
      const t=Math.ceil(RU.blockTime(b,new Set()));if(t&&b.items.some(i=>i.track==='sets'))b.minutes=Math.min(b.minutes,t+2)}
    s.blocks=s.blocks.filter(b=>b.items.length);
    if(m==='fatiga')s.blocks=s.blocks.filter(b=>b.kind!=='accessory');
    txt=`Fuerza un ${kgs(cut*100)}% más ligera${less?' y con 1 serie menos':''}${m==='fatiga'?', y WOD a ritmo suave':''}.`+(tests?' Los tests quedan pendientes: hazlos un día que estés fresco.':'')}
  else if(m==='tiempo'){const lim=o.minutes||C.DAY_MIN,isL=b=>b.items.some(i=>i.track==='sets');
    /* se prueba quitando cada vez un poco más: accesorios y skills, segundo levantamiento, WOD que no sea benchmark; el calentamiento no baja de 6′ */
    const core=base.blocks.filter(b=>b.kind!=='accessory'&&!(b.kind==='skill'&&!b.items.some(i=>i.track)&&base.blocks.some(isL))),lifts=core.filter(isL),wod=core.find(b=>b.kind==='wod');
    const drops=[[]];for(let i=lifts.length-1;i>=1;i--)drops.push(lifts.slice(i));if(wod&&lifts.length&&!RU.isFixed(wod))drops.push([...lifts.slice(1),wod]);if(wod&&RU.isFixed(wod))drops.push(lifts);
    let best=null,gone=[];for(const d of drops){const t={blocks:copy(core.filter(b=>!d.includes(b)))};RU.fitTime([t],null,lim);const at=k=>(t.blocks.find(b=>b.kind===k)||{minutes:9}).minutes;best=t;gone=d;if(t.budget.total<=lim&&at('warmup')>=6&&at('cooldown')>=2)break}
    s.blocks=best.blocks;const tests=gone.some(b=>b.items.some(RU.isTest));
    const k=[s.blocks.some(isL)&&(s.blocks.filter(isL).length>1?'los levantamientos':'el levantamiento principal'),s.blocks.some(RU.isFixed)?'el benchmark':s.blocks.some(b=>b.kind==='wod')&&'el WOD',!s.blocks.some(isL)&&s.blocks.some(b=>b.kind==='skill')&&'los tests'].filter(Boolean);
    txt=`Versión de ${RU.sessionTime(s)}′${k.length?': conserva '+k.join(' y '):''}.`+(tests?' El otro test queda pendiente.':'')}
  else if(m==='molestia'){const Z=o.zones||[],A={pain:Object.fromEntries(Z.map(z=>[z,1])),painMild:{},painMoves:{},profInj:[],lifts:{}};
    for(const b of s.blocks){if(b.kind==='warmup'||b.kind==='cooldown'||b.kind==='wod')continue;
      b.items=b.items.map(i=>{const ref=i.ref&&i.track==='sets'?i.ref:null;if(!ref||!Z.some(z=>(ZL[z]||[]).includes(ref)))return i;const v=RU.safeFor(ref,Z),n=Math.min(i.sets||3,4),r=Math.max(i.reps||5,5);
        return{id:i.id,base:ref,pz:Z,name:v.name,move:v.move,detail:`${n} × ${r} a RPE 6 · ${v.note}`,track:'sets',sets:n,reps:r,rpe:'6'}});
      if(b.items.some(i=>i.base)){const v=b.items.find(i=>i.base);b.format=v.detail.split(' · ')[0];b.notes='';if(/test|single/i.test(b.title))b.title='Fuerza adaptada'}}
    RU.adaptWods([s],A,{lifts:{}},()=>{},true);
    for(const b of s.blocks)if(b.kind!=='wod')b.items=b.items.map(i=>i.from&&/^\d+″/.test(i.detail)?{...i,detail:'4 × '+i.detail}:i);
    txt=`Cambio lo que carga ${Z.join(', ').toLowerCase()}. Si duele al calentar, para.`}
  else if(m==='viaje'){noBox(s);txt='Todo a peso corporal o con mochila. No cambia tus cargas ni tus niveles.'}
  const mode=MODES[m];s.budget={total:RU.sessionTime(s)};s.day={...day,text:txt};s.title=base.title;
  s.orig={blocks:base.blocks,title:base.title,...(base.budget?{budget:base.budget}:{})};s.day.label=mode;return s}

/* ---------- vuelta tras un parón ---------- */
/* días desde el último registro (sesión o clase). Las clases del box bajan un escalón la rampa */
function gap(D){const t=D.today,logs=Object.values(D.logs||{}).filter(l=>l.status==='done'&&l.date&&l.date<=t).map(l=>l.date).sort();if(!logs.length)return null;const last=logs[logs.length-1],d=RU.daysBetween(last,t);
  let i=C.REENTRY.findIndex(([n])=>d>=n);if(i<0)return null;const cl=(D.classes||[]).filter(c=>c.date>last&&c.date<=t).length;if(cl>=2)i++;
  const r=C.REENTRY[i];return r?{days:d,last,cut:r[1],less:r[2],n:r[3],classes:cl}:null}
function reentry(D){const g=gap(D);if(!g)return null;const next=(D.sessions||[]).filter(s=>!D.logs[s.id]&&!s.optional).sort((a,b)=>a.order-b.order).slice(0,g.n);
  /* la rampa se va cerrando: la última sesión recorta la mitad que la primera */
  return{...g,sessions:next.map((s,i)=>adjust(s,{mode:'vuelta',cut:g.cut*(next.length>1?1-.5*i/(next.length-1):1),less:i<next.length-1||next.length===1?g.less:0,date:D.today}))}}

/* ---------- recalcular lo que queda de un bloque empezado ---------- */
/* Las sesiones con registro no se tocan. Las demás se sustituyen por las que calcularía hoy el algoritmo, con las señales de este bloque */
function recalc(D,n){const mine=D.sessions.filter(s=>blk(s)===n).sort((a,b)=>a.order-b.order),pend=mine.filter(s=>!(D.logs||{})[s.id]);if(!pend.length||!G.BUILDERS[n])return null;
  const g=G.BUILDERS[n]({...D,sessions:D.sessions.filter(s=>blk(s)<n),mid:mine}),from=Math.min(...pend.map(s=>s.week)),key=s=>s.week+s.label,old=new Map(mine.map(s=>[key(s),s])),keep=new Set(),out=[];
  for(const s of g.sessions){const o=old.get(key(s));if(o){keep.add(o.id);if((D.logs||{})[o.id])continue;out.push({...s,id:o.id,order:o.order,block:n});continue}
    if(s.week<from||mine.some(x=>x.week===s.week&&(D.logs||{})[x.id]&&x.order>=s.order))continue;
    const prev=mine.filter(x=>x.week<s.week||x.week===s.week&&x.label<s.label).pop();out.push({...s,block:n,order:(prev?prev.order:s.order)+.5})}
  /* la escalera de cada skill sigue contando desde el inicio del bloque */
  const h0=Math.min(...mine.map(s=>s.order));for(const s of out)for(const b of s.blocks)for(const i of b.items)if(i.ladder)i.hfrom=h0;
  const strip=s=>JSON.stringify([s.title,s.optional,s.blocks.map(b=>[b.title,b.format,b.minutes,b.notes||'',b.items.map(i=>[i.name,i.detail])])]);
  return{...g,sessions:out,remove:pend.filter(s=>!keep.has(s.id)).map(s=>s.id),changed:out.filter(s=>{const o=old.get(key(s));return!o||strip(o)!==strip(s)}).length}}

/* ---------- bloque 1 según experiencia ---------- */
/* seed: sesiones originales. Nunca o menos de 6 meses: sin Fran ni 3RM; nunca: además menos series, menos % y RPE 7 */
function block1(seed,profile){RU.setup(profile);const lv=RU.level(profile),out=seed.map(copy);if(lv>1)return out.map(s=>({...s,block:1}));const zero=lv===0;
  for(const s of out){s.block=1;s.starter=true;for(const b of s.blocks){
      if(b.benchmark==='fran'){for(const k of ['benchmark','is_fixed_benchmark'])delete b[k];Object.assign(b,{title:'Intro a Fran',minutes:8,format:'3 rondas suaves · cap 8′',resultType:'none',notes:'Aprende los movimientos sin prisa. Fran llega en el bloque 4.'});
        b.items=[{...b.items[0],detail:'8 · barra vacía o PVC'},{...b.items[1],name:'Ring rows',detail:'8'}];continue}
      if(b.kind==='wod'){if(zero&&!b.benchmark){const f=.8,o=b.minutes;if(new RegExp('^(AMRAP )?'+o+'′|AMRAP '+o+'′').test(b.format)){b.minutes=Math.round(o*f);for(const k of ['title','format'])b[k]=b[k].replace(o+'′',b.minutes+'′')}else if(b.resultType==='time')b.items=b.items.map(i=>({...i,detail:RU.scaleReps(i.detail,f)}))}
        if(zero)b.items=b.items.map(i=>/power clean/i.test(i.name)?{...i,name:i.name.replace(/power cleans?/i,'Peso muerto con kettlebell'),detail:(/^\d+/.exec(i.detail)||['8'])[0]+' · 20/16 kg'}:/box jump/i.test(i.name)?{...i,name:'Step-ups al cajón',move:'lunge',detail:'10 · 50/40 cm'}:i);continue}
      for(const i of b.items){if(i.track!=='sets')continue;
        if(/subir hasta/i.test(i.detail)){Object.assign(i,{detail:'5 × 5 subiendo hasta RPE 8, sin fallar',sets:5,reps:5,rpe:'8',guided:true});b.title='Series de medida';b.format='5 × 5 subiendo';b.notes='Aún no toca un máximo: con una serie de 5 a RPE 8 se estima tu 1RM igual de bien.'}
        else if(zero&&i.pct){const re=new RegExp('^'+i.sets+' × (\\d+) al '+i.pct+'%');i.pct=Math.max(60,i.pct-7.5);i.sets=Math.max(3,i.sets-1);i.rpe='6-7';i.detail=i.detail.replace(re,(m,r)=>`${i.sets} × ${r} al ${kgs(i.pct)}%`);if(b.format)b.format=b.format.replace(re,(m,r)=>`${i.sets} × ${r} al ${kgs(i.pct)}%`);if(b.notes)b.notes=b.notes.replace('las 5 series','todas las series')}
        else if(zero){i.rpe='7';i.detail=i.detail.replace(/RPE 8/,'RPE 7');if(b.notes)b.notes=b.notes.replace(/RPE 8/g,'RPE 7')}}}
    s.title=s.title.replace('pesada','técnica').replace(/^Re-test: /,'Medida: ')}
  RU.personalize(out,{ws:{},level:lv,rx:(profile||{}).rxCategory==='Femeninas'?1:0,lifts:{}});return out}
/* datos iniciales con tu fecha de inicio, tu perfil y las 4 semanas puente */
function seed(docs,o){const d=copy(docs),p=o.profile||{},ses=Object.keys(d).filter(k=>/^sessions\//.test(k));const out=block1(ses.map(k=>d[k]),p);out.forEach((s,i)=>d[ses[i]]=s);
  d['meta/plan'].startDate=d['meta/roadmap'].startDate=o.start;d['meta/plan'].breaks=copy(C.BREAKS);
  if(Object.keys(p).length)d['meta/profile']={id:'profile',...p};return d}
/* mover el calendario n semanas: las semanas puente que vienen absorben el retraso y lo de después no se mueve */
function shift(meta,n,block){const br=copy(meta.breaks||[]).sort((a,b)=>a.after-b.after);let left=n;for(const b of br)if(b.after>=block&&left>0){const x=Math.min(left,b.weeks);b.weeks-=x;left-=x}
  return{startDate:RU.addDays(meta.startDate,7*n),...(br.length?{breaks:br}:{}),absorbed:n-left}}

/* ---------- clases del box: patrón principal ---------- */
const PATS=['Pierna','Empuje','Tirón','Metabólico'];
/* solo el patrón principal de cada levantamiento */
const PAT={back_squat:['Pierna'],front_squat:['Pierna'],deadlift:['Tirón'],strict_press:['Empuje'],push_press:['Empuje'],bench_press:['Empuje'],power_clean:['Tirón'],clean_jerk:['Tirón'],hang_power_snatch:['Tirón'],snatch:['Tirón']};
function patterns(s){const P=new Set();for(const b of s.blocks){if(b.kind==='strength'||b.kind==='skill')for(const i of b.items){for(const p of PAT[i.ref||i.base]||[])P.add(p);if(['pull','mu','bmu','t2b'].includes(i.ladder))P.add('Tirón');if(['hspu','dip'].includes(i.ladder))P.add('Empuje')}
    if(b.kind==='wod'&&b.minutes>=15&&!/conversación|cómodo|suave/i.test(b.format||''))P.add('Metabólico')}return[...P]}
/* solape con una clase de hoy o de ayer; propone la sesión pendiente de la misma semana que menos coincida */
function overlap(D,s){if(!s||(D.logs||{})[s.id])return null;const from=RU.addDays(D.today,-1),recent=(D.classes||[]).filter(c=>c.date>=from&&c.date<=D.today&&(c.pat||[]).length);if(!recent.length)return null;
  const did=[...new Set(recent.flatMap(c=>c.pat))],hit=x=>patterns(x).filter(p=>did.includes(p)),h=hit(s);if(!h.length)return null;
  const alt=(D.sessions||[]).filter(x=>x.week===s.week&&x.id!==s.id&&!(D.logs||{})[x.id]&&(!x.optional||s.optional)).map(x=>({x,n:hit(x).length})).sort((a,b)=>a.n-b.n||a.x.order-b.x.order)[0];
  return{hit:h,when:recent.some(c=>c.date===D.today)?'hoy':'ayer',swap:alt&&alt.n<h.length?alt.x:null}}

window.HCOACH={adjust,original,MODES,gap,reentry,recalc,block1,seed,shift,patterns,overlap,PATS};
})();
