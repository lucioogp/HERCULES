/* HERCULES · Constantes y reglas comunes del generador (seguridad de cargas, 1RM de referencia y molestias en los WODs).
   Todo es determinista. Para afinar el algoritmo, cambia los valores de C: el resto del código los lee de aquí. */
(function(){
'use strict';
const C={
  /* 1RM de referencia */
  REF_WINDOW_BLOCKS:2,          /* ventana del 1RM de referencia: mejor dato de los 2 últimos bloques con registros (8 semanas) */
  TREND_DOWN_ADJ:-2.5,          /* «Bajó»: puntos de % que se restan. Subir no suma puntos: el nuevo 1RM ya está en los kilos */
  TREND_NOISE:2.5,              /* una bajada menor de este % es redondeo de discos, no una bajada */
  /* límites de carga */
  MAX_JUMP:0.075,               /* subida máxima de los kilos de un bloque a otro, a igualdad de % base */
  PCT_MAX:{1:97,2:93,3:90,4:86,5:83,6:80}, /* % máximo según las repeticiones por serie (más de 6: como 6) */
  PCT_FLOOR:55,PCT_MAX_DROP:15, /* las bajadas acumuladas no pasan del 55% ni de 15 puntos bajo el % base */
  /* series */
  VOL_MAX_ADD:1,                /* dos señales positivas a la vez suman 1 serie, no 2 */
  SETS_MAX:8,EMOM_SETS_MAX:10,EMOM_MAX_PCT:75,EMOM_MAX_REPS:2, /* excepción: EMOM técnico de 1–2 reps hasta el 75% */
  /* sesión C */
  C_ADHERENCE:0.75,C_RPE:7.5,EASY_CLASSES:2,DROP_CLASSES:3,
  /* gimnásticos: dominadas estrictas mínimas */
  KIP_MIN:5,C2B_MIN:8,BUTTERFLY_MIN:8,MU_MIN:10,
  /* bloque 3: series, reps y % según cómo fue el bloque 2 */
  B3:{up5:[3,3,82],up2:[4,3,80],easy:[3,3,82],met:[4,3,80],hard:[3,3,80],missed:[3,3,78],down:[3,3,75],none:[3,3,80]},
  SESSION_MAX:55,
  /* estimación del 1RM: solo series de 1 a 6 reps; con RPE conocido, reps efectivas = reps + (10 − RPE), con tope */
  E1_MAX_REPS:6,RIR_MAX:4,
  /* sin marca propia: 1RM a partir de otro levantamiento, del más parecido al menos */
  INFER:{front_squat:[['back_squat',.85]],push_press:[['strict_press',1.3]],power_clean:[['front_squat',.75],['back_squat',.6]],clean_jerk:[['power_clean',.95],['back_squat',.57]],hang_power_snatch:[['power_clean',.72],['back_squat',.42]],snatch:[['power_clean',.8],['back_squat',.48]]},
  /* señales: proporción de sesiones (o WODs) registradas, con un mínimo de muestra y de veces */
  FATIGUE_SHARE:.25,STRONG_SHARE:.3,WOD_SHARE:.3,MIN_SAMPLE:4,MIN_COUNT:2,LATE_SAMPLE:3,
  /* caducidad del feedback de levantamientos intermitentes, según los bloques que llevan sin entrenarse */
  AUX_DECAY:[1,1,.5,0],
  BIG_DROP_SESSIONS:2,          /* bajar 10 puntos exige señales malas en 2 sesiones; con una sola se bajan 5 */
  /* series y % por levantamiento respecto a la sentadilla (bloques 2, 5 y fuerza máxima) */
  SCHEME:{strict_press:{pct:-2,sets:{}},deadlift:{pct:0,sets:{5:3,4:3,3:2,2:2},noExtra:true}},
  /* molestia leve y vuelta al ejercicio original: primera semana con menos carga */
  RETURN_CUT:.10,
  /* remo: segundos por 500 m que se suman al ritmo de 2.000 m, según los minutos del esfuerzo */
  ROW_PACE:[[3,3],[4,5],[6,7],[8,9],[20,14],[99,20]],
  /* orden de los bloques 9 a 11; el 12 son siempre los tests finales, con su semana de taper */
  FINAL_ORDER:['metcon','fuerza','potencia']
};
const r25=x=>Math.round(x/2.5)*2.5,half=x=>Math.round(x*2)/2,halfDown=x=>Math.floor(x*2+1e-9)/2;
const num=v=>{if(v==null||v==='')return null;const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:null};
const pctMax=reps=>C.PCT_MAX[Math.max(1,Math.min(6,reps||1))];
const isFixed=b=>!!(b&&(b.is_fixed_benchmark||b.benchmark));

/* ---------- 1RM: pr_historico (máximo absoluto, no cambia) y e1rm_referencia (móvil) ---------- */
const epley=(kg,reps)=>reps<=1?kg:kg*(1+Math.min(reps,10)/30);
/* una sesión está valorada si tiene RPE, algún aviso o feedback; si no, es «sin dato», no «fue bien» */
const rated=l=>!!(l&&(l.rpe||l.ok||(l.tags||[]).length||Object.values(l.items||{}).some(x=>(x.fb||[]).length||x.rpe)));
/* series que cuentan: en una sesión sin valorar, solo las marcadas como hechas (el resto son los valores que rellena la app) */
const setsOf=(x,l)=>(x&&x.sets||[]).filter(q=>num(q.kg)&&num(q.reps)&&(rated(l)||q.done)).map(q=>({kg:num(q.kg),reps:num(q.reps)}));
const mid=s=>{const a=String(s||'').replace(/,/g,'.').match(/\d+(?:\.\d+)?/g);return a?a.reduce((x,y)=>x+ +y,0)/a.length:null};
/* repeticiones en reserva: RPE anotado; si no, el RPE objetivo de las series «hasta RPE X». Un «Muy duro» las deja en 0 */
function rirOf(it,x,l){let r=num(x.rpe);if(r==null){if(it.pct||it.test||!rated(l)||l.noRir||(x.fb||[]).includes('duro'))return 0;const m=/RPE\s*([\d,.]+(?:\s*-\s*[\d,.]+)?)/i.exec(it.detail||'');if(!m)return 0;r=mid(m[1])}
  return Math.max(0,Math.min(C.RIR_MAX,10-r))}
/* mejor 1RM estimado de un ejercicio, sin redondear. Con «Técnica» o «Molestia» no cuenta */
function bestSet(it,x,l){const fb=x&&x.fb||[];if(fb.includes('tecnica')||fb.includes('molestia'))return null;
  const S=setsOf(x,l),top=Math.max(0,...S.map(q=>q.kg)),rir=rirOf(it,x,l);let b=null;
  for(const q of S){if(q.reps>C.E1_MAX_REPS)continue;const v=epley(q.kg,q.reps+(q.kg===top?rir:0));if(!b||v>b.v)b={v,kg:q.kg,reps:q.reps}}return b}
const blk=s=>s.block||(+(/^b(\d+)/.exec(String(s.id))||[])[1])||Math.ceil((s.week||1)/4);
const isTest=it=>!!it.test||(!it.guided&&!it.pct&&/subir hasta/i.test(it.detail||'')); /* un test guiado para en RPE 8: no mide el máximo */
/* bloque al que pertenece una marca del historial: por la semana de su sesión o, si se añadió a mano, por su fecha */
function markBlock(h,D){const m=/ S(\d+)$/.exec(h.source||'');if(m)return Math.ceil(+m[1]/4);
  if(!D.startDate||!h.date)return null;
  return Math.max(1,Math.ceil((Math.floor((new Date(h.date+'T12:00:00')-new Date(D.startDate+'T12:00:00'))/864e5)+1)/28))}
/* Lee bloque a bloque lo que dicen los registros sobre el 1RM de un levantamiento:
   - test: intento máximo; mide de verdad, hacia arriba o hacia abajo
   - ok: completaste las series más pesadas con su peso; confirma la referencia, aunque Epley dé menos por ser submáximas
   - bajo: no completaste ninguna de las series más pesadas; vale lo que diga tu mejor serie
   - suelto: series por RPE, de descarga o con molestia; pueden subir la referencia, nunca bajarla */
function reference(D,ref){
  const p=(D.prs||{})[ref];if(!p||!p.best||(p.unit||'kg')!=='kg')return null;
  const best=p.best,ses=D.sessions||[],last=Math.max(1,...ses.map(blk));
  const E={},hard={},items={},put=(b,v)=>{if(v)E[b]=Math.max(E[b]||0,Math.min(v,best))};
  for(const h of p.history||[]){if(h.scaled||!h.value)continue;const b=markBlock(h,D);const n=b==null?last:Math.min(b,last);put(n,h.value);if(!/^sesión /.test(h.source||''))hard[n]=Math.max(hard[n]||0,h.value)}
  for(const s of ses){const l=(D.logs||{})[s.id];if(!l||l.status!=='done')continue;
    for(const bl of s.blocks||[])for(const it of bl.items||[]){if(it.ref!==ref||it.track!=='sets')continue;
      const x=(l.items||{})[it.id];if(!x)continue;const sets=setsOf(x,l);if(!sets.length)continue;const bs=bestSet(it,x,l),tm=(l.tags||[]).includes('tiempo');
      const b=blk(s);(items[b]=items[b]||[]).push({it,sets,v:bs?bs.v:0,plain:bs?epley(bs.kg,bs.reps):0,pain:tm||(x.fb||[]).includes('molestia')});
      if(bs)put(b,bs.v)}}
  const seen=[];let ref_=null,prev=null,lastRow=null;
  for(const b of Object.keys(E).map(Number).sort((a,c)=>a-c)){const I=(items[b]||[]).filter(i=>!i.pain);let kind='suelto',v=E[b],full=false;
    const tv=Math.max(0,...I.filter(i=>isTest(i.it)).map(i=>i.v));
    /* en un bloque con test manda el test, no las estimaciones por RPE; las marcas añadidas a mano también son medidas */
    if(tv){kind='test';v=Math.min(Math.max(tv,hard[b]||0,...I.map(i=>i.plain)),best)}
    else{const work=I.filter(i=>i.it.pct&&!i.it.deload&&i.it.rpe!=='6');
      if(work.length&&ref_){const top=Math.max(...work.map(i=>i.it.pct));
        const hard=work.filter(i=>i.it.pct===top);full=hard.some(i=>!i.it.pctBase||i.it.pct>=i.it.pctBase+C.TREND_DOWN_ADJ);
        const done=hard.some(({it,sets})=>{const kg=it.kg||r25((it.e1||ref_)*it.pct/100);return sets.some(q=>q.kg>=kg-2.5&&q.reps>=it.reps)});
        kind=done?'ok':'bajo'}}
    /* completar a la intensidad normal confirma la referencia; a una intensidad rebajada solo confirma el último dato */
    if(ref_&&(kind==='ok'||kind==='suelto'))v=Math.max(v,kind==='ok'&&full?ref_:lastRow.v);
    prev=ref_;seen.push(v);ref_=Math.max(...seen.slice(-C.REF_WINDOW_BLOCKS));lastRow={b,v,kind,before:prev}}
  if(ref_==null)return{pr_historico:best,e1rm_referencia:best,kind:null,before:null,change:null};
  const cur=lastRow.b===last;
  let change=cur&&lastRow.before?(lastRow.v-lastRow.before)/lastRow.before*100:null;
  if(change!=null&&change<0&&(lastRow.kind==='ok'||lastRow.kind==='suelto'||change>-C.TREND_NOISE))change=0;
  return{pr_historico:best,e1rm_referencia:ref_,kind:cur?lastRow.kind:null,before:cur?lastRow.before:null,now:lastRow.v,change}}
/* kilos por punto de % base del último bloque que entrenó el levantamiento (1RM equivalente con sus ajustes) */
function prevLoad(D,ref){let b=0,v=null;for(const s of D.sessions||[])for(const bl of s.blocks||[])for(const it of bl.items||[]){
    if(it.ref!==ref||!it.pctBase||!it.e1||it.deload)continue;const n=blk(s);if(n<b)continue;const x=it.e1*it.pct/it.pctBase;if(n>b){b=n;v=x}else v=Math.max(v,x)}
  return v}

/* 1RM inferido de otro levantamiento cuando no hay marca ni dato en el perfil */
function infer(ref,get){for(const [r,k] of C.INFER[ref]||[]){const v=get(r);if(v)return{v:v*k,from:r}}return null}
function scheme(ref,s,p){const q=C.SCHEME[ref];return q?{s:q.sets[s]||s,p:p+q.pct}:{s,p}}
const rowOff=min=>C.ROW_PACE.find(([m])=>min<=m)[1];
/* ---------- variantes con molestia: la primera que no carga ninguna de las zonas que duelen ---------- */
const V=(name,move,note,z)=>({name,move,note,z});
const HIP=V('Hip thrust','glute_bridge','controlado, sin arquear la espalda',['Cadera']),RACK=V('Peso muerto desde bloques o trap bar','deadlift','desde la rodilla, espalda neutra',['Espalda baja']),
  SPLIT=V('Split squat con mancuernas','db_lunge','torso erguido, rango sin dolor',['Rodilla','Tobillo']),PULL=V('Clean pull ligero','deadlift','sin recibir la barra, codos estirados',['Espalda baja','Cadera']),
  DBC=V('Power clean con mancuernas desde cajón','hang_power_clean','ligero, desde encima de la rodilla',['Hombro','Codo','Muñeca']),SWING=V('Kettlebell swings rusos','kb_swing_ru','ligero, hasta el pecho, espalda neutra',['Espalda baja','Cadera','Muñeca']),
  JUMP=V('Box jumps','box_jump','potencia sin agarre, baja andando',['Rodilla','Tobillo','Cadera']),BRIDGE=V('Puente de glúteo','glute_bridge','sin peso o ligero, sin dolor',[]);
const SAFE={
  back_squat:[V('Box squat','back_squat','a un cajón a la altura de la rodilla, controlado',['Espalda baja','Cadera']),SPLIT,BRIDGE],
  front_squat:[V('Sentadilla goblet a cajón','goblet_squat','cajón a la altura de la rodilla, controlado',['Espalda baja','Cadera']),SPLIT,BRIDGE],
  deadlift:[RACK,HIP,BRIDGE],
  strict_press:[V('Press de hombro con mancuernas','strict_press','sentado, agarre neutro, rango sin dolor',[])],
  push_press:[V('Push press con mancuernas','push_press','agarre neutro, rango sin dolor',[])],
  power_clean:[V('Hang power clean','hang_power_clean','desde encima de la rodilla, ligero',['Hombro','Codo','Muñeca','Espalda baja','Cadera']),PULL,DBC,BRIDGE],
  clean_jerk:[V('Hang power clean','hang_power_clean','ligero, sin jerk',['Hombro','Codo','Muñeca','Espalda baja','Cadera']),PULL,DBC,BRIDGE],
  hang_power_snatch:[SWING,JUMP,HIP,BRIDGE]};
const safeFor=(ref,zones)=>{const L=SAFE[ref];return L.find(v=>!v.z.some(z=>(zones||[]).includes(z)))||L[L.length-1]};
/* primera semana al volver del ejercicio adaptado, o tras una molestia leve: menos carga */
function easeReturn(sessions,K){const w0=Math.min(...sessions.map(s=>s.week)),out=new Set();
  for(const s of sessions)if(s.week===w0)for(const b of s.blocks)for(const it of b.items){const L=K.lifts[it.ref];if(!L||!(L.ramp||L.leve)||!it.pct||it.deload)continue;
    const p=half(it.pct*(1-C.RETURN_CUT)),kg=it.kg?Math.max(20,r25(it.e1*p/100)):null,f=x=>String(x).replace('.',',');
    const old=f(it.pct)+'%',nw=f(p)+'%';it.detail=it.detail.replace(old,nw)+' · semana suave';if(kg)it.detail=it.detail.replace(/≈ [\d,]+ kg/,'≈ '+f(kg)+' kg');
    if(b.format)b.format=b.format.replace(old,nw);it.pct=p;if(kg)it.kg=kg;out.add(it.ref)}
  return out}

/* ---------- % y kilos de una serie: ajuste, tope por repeticiones, suelo y subida máxima ---------- */
function prescribe({base,adj,reps,e1,prev,deload}){
  const lim=[];let p=base;
  if(!deload){p=base+(adj||0);
    const hi=Math.max(1,pctMax(reps)),lo=Math.min(base,Math.max(C.PCT_FLOOR,base-C.PCT_MAX_DROP));
    if(p>hi){p=hi;lim.push('tope')}if(p<lo){p=lo;lim.push('suelo')}}
  p=half(p);let kg=null;
  if(e1){let jump=null;
    if(!deload&&prev){const m=prev*(1+C.MAX_JUMP)*base/e1;if(p>m+0.25){p=halfDown(m);lim.push('subida')}jump=m}
    kg=r25(e1*p/100);
    if(lim.includes('subida')&&kg>e1*jump/100)kg=Math.max(kg-2.5,r25(prev*base/100));
    kg=Math.max(20,kg)}
  return{pct:p,pctBase:base,kg,lim}}

/* ---------- WODs con molestias ---------- */
/* n: movimiento · z: zonas que carga · l: levantamientos a los que se parece · s: sustitutos por orden de parecido */
const MOVES=[
 {n:'Wall balls',re:/wall ball/i,z:['Rodilla','Hombro','Cadera','Tobillo','Cuello'],l:['back_squat','front_squat','push_press'],s:['goblet','kbs','press_db','bridge']},
 {n:'Thrusters',re:/thruster/i,z:['Rodilla','Hombro','Codo','Muñeca','Cadera','Tobillo','Espalda baja','Cuello'],l:['back_squat','front_squat','strict_press','push_press'],s:['goblet','press_db','kbs','bridge']},
 {n:'Sentadilla frontal',re:/sentadilla frontal|front squat/i,z:['Rodilla','Muñeca','Codo','Cadera','Tobillo','Espalda baja'],l:['back_squat','front_squat'],s:['goblet','bridge']},
 {n:'Sentadillas al aire',re:/sentadillas? al aire|air squat/i,z:['Rodilla','Cadera','Tobillo'],l:['back_squat'],s:['bridge','hollow']},
 {n:'Zancadas',re:/zancada/i,z:['Rodilla','Cadera','Tobillo'],l:['back_squat','front_squat'],s:['bridge','kbs','hollow']},
 {n:'Box jumps',re:/box jump/i,z:['Rodilla','Cadera','Tobillo'],l:[],s:['kbs','bridge','hollow']},
 {n:'Carrera',re:/carrera/i,z:['Rodilla','Cadera','Tobillo'],l:[],s:['row','bike'],cardio:true},
 {n:'Double unders',re:/double under|comba/i,z:['Tobillo','Rodilla','Muñeca'],l:[],s:['hollow','situp','bike']},
 {n:'Burpees',re:/burpee/i,z:['Hombro','Codo','Muñeca','Rodilla','Espalda baja','Cuello'],l:['strict_press'],s:['airsq','bridge','bike']},
 {n:'Flexiones',re:/flexion/i,z:['Hombro','Codo','Muñeca'],l:['strict_press'],s:['hollow','airsq','bridge']},
 {n:'Dominadas',re:/dominada/i,z:['Hombro','Codo','Cuello'],l:[],s:['hollow','airsq','bridge']},
 {n:'Ring rows',re:/ring row/i,z:['Hombro','Codo'],l:[],s:['hollow','airsq','bridge']},
 {n:'Toes-to-bar',re:/toes-to-bar|knee raise/i,z:['Hombro','Codo','Espalda baja','Cuello'],l:[],s:['hollow','bridge']},
 {n:'Kettlebell swings',re:/kettlebell swing/i,z:['Espalda baja','Cadera','Muñeca'],l:['deadlift','power_clean'],s:['goblet','airsq','bridge','hollow']},
 {n:'Snatch con mancuerna',re:/snatch alterno/i,z:['Hombro','Codo','Muñeca','Espalda baja'],l:['hang_power_snatch'],s:['kbs','goblet','bridge']},
 {n:'Snatch',re:/snatch/i,z:['Hombro','Codo','Muñeca','Espalda baja','Cadera'],l:['hang_power_snatch','power_clean'],s:['kbs','goblet','airsq','bridge']},
 {n:'Clean & jerk',re:/clean & jerk/i,z:['Hombro','Codo','Muñeca','Espalda baja','Cadera','Cuello'],l:['power_clean','clean_jerk','push_press'],s:['kbs','goblet','airsq','bridge']},
 {n:'Power cleans',re:/power clean/i,z:['Hombro','Codo','Muñeca','Espalda baja','Cadera'],l:['power_clean','clean_jerk'],s:['kbs','goblet','airsq','bridge']},
 {n:'Push press o jerk',re:/push (press|jerk)/i,z:['Hombro','Codo','Muñeca','Espalda baja','Cuello'],l:['strict_press','push_press','clean_jerk'],s:['press_db','goblet','airsq','bridge']},
 {n:'Overhead squat',re:/overhead squat/i,z:['Hombro','Codo','Muñeca','Rodilla','Cadera','Tobillo','Espalda baja'],l:['back_squat','hang_power_snatch'],s:['goblet','airsq','bridge']},
 {n:'Remo',re:/remo/i,z:['Espalda baja'],l:['deadlift'],s:['bike'],cardio:true},
 {n:'Plancha',re:/plancha/i,z:['Hombro','Codo'],l:[],s:['bridge','hollow']},
 {n:'Abmat sit-ups',re:/sit-up/i,z:['Espalda baja','Cuello','Cadera'],l:[],s:['plank','bridge']}];
const SUBS={
 goblet:{n:'Sentadilla goblet',m:'goblet_squat',z:['Rodilla','Cadera','Tobillo'],l:['back_squat','front_squat'],t:'ligera'},
 kbs:{n:'Kettlebell swings rusos',m:'kb_swing_ru',z:['Espalda baja','Cadera','Muñeca'],l:['deadlift','power_clean'],t:'ligera, hasta el pecho'},
 press_db:{n:'Press con mancuernas',m:'strict_press',z:['Hombro','Codo'],l:['strict_press','push_press'],t:'ligero, agarre neutro'},
 airsq:{n:'Sentadillas al aire',m:'air_squat',z:['Rodilla','Cadera','Tobillo'],l:['back_squat','front_squat']},
 bridge:{n:'Puente de glúteo',m:'glute_bridge',z:[],l:[],t:'sin peso'},
 hollow:{n:'Hollow hold',m:'hollow',z:['Espalda baja','Cuello'],l:[],time:true},
 plank:{n:'Plancha',m:'side_plank',z:['Hombro','Codo','Espalda baja'],l:[],time:true},
 situp:{n:'Abmat sit-ups',m:'situp',z:['Espalda baja','Cuello','Cadera'],l:[]},
 row:{n:'Remo',m:'row',z:['Espalda baja'],l:['deadlift']},
 bike:{n:'Bici',m:'bike',z:[],l:[]}};
const minPrefix=n=>(/^min(?:uto)?s?\s*(?:\d+|impares|pares)\s*·\s*/i.exec(n)||[''])[0];
/* solo se miran los movimientos de los WODs y tres accesorios de carga libre que no pasan por el 1RM */
const EXTRA_IDS=['e_bj','e_kb','e_ohs'];
const find=name=>MOVES.find(m=>m.re.test(name));
function amount(it,sub){const d=it.detail||'',reps=(/^(\d+(?:-\d+)+|\d+)(?=\s*(?:·|\(|por|$|or|o\s))/.exec(d)||[])[1];
  const met=/([\d.]+)\s*m(?![\wíáéóú])/.exec(d),cal=/^[\d/]+\s*cal/.exec(d),min=/^\d+′/.exec(d);
  if(sub===SUBS.row||sub===SUBS.bike){
    if(min)return min[0]+' · ritmo parecido';if(cal)return cal[0];
    if(met){const m=+met[1].replace('.',''),from=find(it.name),k=sub===SUBS.row?1.25:from&&from.n==='Remo'?2:2.5,x=Math.round(m*k/50)*50;return(x>=1000?String(x).replace(/(\d)(\d{3})$/,'$1.$2'):x)+' m'}
    const n=reps&&!/-/.test(reps)?Math.max(5,Math.min(60,Math.round(+reps*.5))):null;return n?n+' cal':'10/8 cal'}
  if(sub.time)return'30″';if(/^máx/.test(d))return'máx. en el tiempo restante'+(sub.t?' · '+sub.t:'');
  const n=reps||(/^\d+ × \d+/.exec(d)||[])[0]||'mismas repeticiones';return n+(sub.t?' · '+sub.t:'')}
/* zonas y levantamientos con molestia en el bloque anterior; las lesiones del perfil van aparte */
function painState(A,lifts){const zones=Object.keys(A.pain||{}),refs=Object.keys(lifts||{}).filter(r=>lifts[r].pain&&A.lifts[r]&&A.lifts[r].molestia>0&&!lifts[r].zones.length);
  return{zones,refs,moves:Object.keys(A.painMoves||{}),prof:(A.profInj||[]).filter(z=>!zones.includes(z))}}
const hits=(m,P,zones)=>m.z.some(z=>zones.includes(z))||m.l.some(r=>P.refs.includes(r))||(!!m.n&&P.moves.includes(m.n));
function pickSub(m,P,zones,used){const ok=m.s.concat(['bridge','bike']).filter(k=>{const s=SUBS[k];return!s.z.some(z=>zones.includes(z))&&!s.l.some(r=>P.refs.includes(r))&&!P.moves.includes(s.n)&&!P.moves.includes((find(s.n)||{}).n)});
  return SUBS[ok.find(k=>!used.has(SUBS[k].n))||ok[0]||'bike']}
/* Molestia reciente: sustituye. Lesión del perfil sin molestia reciente: solo lo sugiere en las notas. */
function adaptWods(sessions,A,K,why){
  const P=painState(A,K.lifts);P.prof=[...new Set([...P.prof,...Object.keys(A.painMild||{}).filter(z=>!P.zones.includes(z))])];
  const done=new Map(),hint=new Map();
  if(!P.zones.length&&!P.refs.length&&!P.moves.length&&!P.prof.length)return sessions;
  const all=[...P.zones,...P.prof];
  for(const s of sessions)for(const b of s.blocks){const wod=b.kind==='wod';if(b.kind==='warmup'||b.kind==='cooldown')continue;
    const base=n=>n.slice(minPrefix(n).length),used=new Set(b.items.map(i=>base(i.name))),here=[],tips=[];
    b.items=b.items.map(it=>{if(!wod&&!EXTRA_IDS.includes(it.id))return it;const pre=minPrefix(it.name),name=base(it.name),m=find(name);if(!m)return it;
      if(hits(m,P,P.zones)){const v=pickSub(m,P,all,used);used.add(v.n);here.push(`${name} → ${v.n}`);done.set(m.n,v.n);
        const o={...it,name:pre+v.n,detail:amount({...it,name},v),move:v.m,from:m.n};delete o.moves;return o}
      if(m.z.some(z=>P.prof.includes(z))){const v=pickSub(m,P,all,used);tips.push(`${name} → ${v.n}`);hint.set(m.n,v.n)}
      return it});
    if(here.length){const old=(b.notes||'').replace(/\s*Tu versión:.*$/,'');b.notes=((old?old+' ':'')+`Adaptado por molestia: ${here.join(', ')}.`).trim();
      if(wod){b.adapted=true;if(isFixed(b))b.notes+=' El resultado se guarda como escalado: no compite con tus marcas Rx.'}}
    if(tips.length)b.notes=((b.notes?b.notes.replace(/([^.!?])$/,'$1.')+' ':'')+`Por tu perfil o una molestia leve (${P.prof.join(', ')}), si molesta cambia ${tips.join(', ')}.`).trim()}
  const L=m=>[...m].map(([a,b])=>`${a} → ${b}`).join(', ');
  if(done.size)why('WODs y molestias',`Cambio los movimientos que cargan ${P.zones.length?P.zones.join(', ').toLowerCase():'lo que te molestó'}: ${L(done)}. Vuelven al original cuando pase un bloque sin molestia.`);
  if(hint.size)why('WODs y perfil',`Por tu perfil o una molestia leve (${P.prof.join(', ')}) dejo los movimientos originales y anoto una alternativa en cada WOD: ${L(hint)}.`);
  return sessions}
/* 2 clases del box o más: el acondicionamiento de la C pasa a ritmo de conversación (los tests no cambian) */
function easeC(sessions,A){if(!(A.classesPerWeek>=C.EASY_CLASSES))return sessions;
  for(const s of sessions){if(s.label!=='C')continue;for(const b of s.blocks){if(b.kind!=='wod'||isFixed(b)||/conversación/.test(b.format||''))continue;
    Object.assign(b,{title:'Motor a ritmo',format:`${b.minutes}′ a ritmo de conversación`,resultType:'rounds',notes:'Aeróbico suave por tus clases del box: debes poder hablar en frases cortas.',
      items:[{id:'w1',name:'Remo',detail:'500 m'},{id:'w2',name:'Kettlebell swings',detail:'15 · 24/16 kg'},{id:'w3',name:'Zancadas goblet',detail:'10'}]})}}
  return sessions}
/* 55′ como máximo. Un benchmark no se recorta nunca: se recortan vuelta a la calma y calentamiento */
function fitTime(sessions){for(const s of sessions){let over=s.blocks.reduce((a,b)=>a+(+b.minutes||0),0)-C.SESSION_MAX;if(over<=0)continue;
    const cut=(b,min)=>{if(!b||over<=0)return;const x=Math.min(over,Math.max(0,b.minutes-min));if(!x)return;const old=b.minutes;b.minutes-=x;over-=x;
      if(b.kind==='wod')for(const k of['title','format'])if(b[k])b[k]=b[k].replace(new RegExp('(AMRAP |EMOM |cap |^)'+old+'′'),(m,p)=>p+b.minutes+'′')};
    cut(s.blocks.find(b=>b.kind==='wod'&&!isFixed(b)),6);cut(s.blocks.find(b=>b.kind==='cooldown'),3);cut(s.blocks.find(b=>b.kind==='warmup'),6)}
  return sessions}
window.HRULES={C,rated,setsOf,bestSet,epley,infer,scheme,rowOff,safeFor,easeReturn,pctMax,isFixed,reference,prevLoad,prescribe,adaptWods,easeC,fitTime,findMove:find,blk,isTest};
})();
