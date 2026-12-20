/* HERCULES · Generador del Bloque 2 ("Fuerza base") a partir de los registros del Bloque 1.
   Es determinista: con los mismos datos da siempre el mismo bloque. Devuelve sesiones listas
   para guardar y un informe con cada decisión y su motivo. */
(function(){
'use strict';
const r25=x=>Math.round(x/2.5)*2.5;
const kgs=x=>String(Math.round(x*10)/10).replace('.',',');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const num=v=>{if(v==null||v==='')return null;const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:null};
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;

/* Rangos del perfil ("80–90", "Solo barra (20)", "Más de 190") → 1RM estimado */
function rangeKg(s){if(!s||s==='Sin probar')return null;if(/barra/.test(s))return 20;const m=s.match(/(\d+)\D+(\d+)/);if(m)return(+m[1]+ +m[2])/2;const o=s.match(/(\d+)/);return o?+o[1]:null}
const PROFILE_LIFT={back_squat:'back_squat',front_squat:'front_squat',deadlift:'deadlift',strict_press:'press',bench_press:'bench',power_clean:'clean',snatch:'snatch'};
const PROFILE_PULL={'Aún no / con banda':0,'1–3':2,'4–7':5,'8–12':10,'13 o más':14};

/* Zona de molestia → levantamientos que carga */
const ZONE_LIFTS={'Rodilla':['back_squat','front_squat'],'Espalda baja':['deadlift','back_squat'],'Hombro':['strict_press','push_press'],'Codo':['strict_press'],'Muñeca':['power_clean','strict_press'],'Cadera':['back_squat','deadlift'],'Tobillo':['back_squat'],'Cuello':[]};
/* Variante si hay molestia: más estable, rango controlado y por RPE */
const SAFE={back_squat:{name:'Box squat',move:'back_squat',note:'a un cajón a la altura de la rodilla, controlado'},
  deadlift:{name:'Peso muerto rumano',move:'deadlift',note:'rango corto, espalda neutra'},
  strict_press:{name:'Press de hombro con mancuernas',move:'strict_press',note:'sentado, rango sin dolor'},
  power_clean:{name:'Hang power clean',move:'hang_power_clean',note:'desde encima de la rodilla, ligero'}};

/* ---------------- 1. ANÁLISIS ---------------- */
function analyze(D){
  const ses=D.sessions||[],logs=D.logs||{},prs=D.prs||{},prof=D.profile||{};
  const lastWeek=Math.max(0,...ses.map(s=>s.week||0));
  const block=ses.filter(s=>s.week>lastWeek-4);
  const req=block.filter(s=>!s.optional),opt=block.filter(s=>s.optional);
  const st=id=>logs[id]?.status;
  const today=D.today||new Date().toISOString().slice(0,10);
  const weekEnd=w=>{if(!D.startDate)return null;const d=new Date(D.startDate+'T12:00:00');d.setDate(d.getDate()+w*7-1);return d.toISOString().slice(0,10)};
  const due=s=>['done','skipped'].includes(st(s.id))||(weekEnd(s.week)&&weekEnd(s.week)<today);
  const reqDue=req.filter(due);
  const doneReq=req.filter(s=>st(s.id)==='done').length,doneOpt=opt.filter(s=>st(s.id)==='done').length;
  const done=block.filter(s=>st(s.id)==='done');
  const A={lastWeek,block,doneCount:done.length,total:block.length,reqTotal:req.length,doneReq,optTotal:opt.length,doneOpt,
    adherence:reqDue.length?doneReq/reqDue.length:1,reqDue:reqDue.length,lifts:{},rpe:[],rpeLate:[],flags:{},wods:{n:0,scaled:0,easy:0,capped:0},fbItems:{},pain:{},techn:{},bench:{}};
  for(const s of done){const l=logs[s.id];const r=num(l.rpe);if(r){A.rpe.push(r);if(s.week>=lastWeek-1)A.rpeLate.push(r)}
    for(const f of l.tags||[])A.flags[f]=(A.flags[f]||0)+1;
    for(const z of l.painZones||[])A.pain[z]=(A.pain[z]||0)+1;
    for(const b of s.blocks||[]){
      for(const it of b.items||[]){const x=(l.items||{})[it.id];if(!x)continue;const fb=x.fb||[];
        const key=it.ref||it.move||it.name;
        if(fb.length){const o=A.fbItems[key]=A.fbItems[key]||{name:it.name,facil:0,duro:0,molestia:0,tecnica:0};for(const k of fb)if(k in o)o[k]++}
        for(const z of x.zones||[])A.pain[z]=(A.pain[z]||0)+1;
        if(it.ref&&it.track==='sets'){const L=A.lifts[it.ref]=A.lifts[it.ref]||{exp:0,presc:0,doneReps:0,top:0,facil:0,duro:0,molestia:0,tecnica:0,missed:0};
          L.exp++;const sets=(x.sets||[]).filter(q=>num(q.kg)&&num(q.reps));const want=(it.sets||sets.length)*(it.reps||0);
          const got=sets.reduce((a,q)=>a+num(q.reps),0);L.presc+=want;L.doneReps+=Math.min(got,want||got);
          if(want&&got<want*0.9)L.missed++;for(const q of sets)L.top=Math.max(L.top,num(q.kg));
          for(const k of fb)if(k in L)L[k]++}}
      if(b.kind==='wod'){const w=(l.wods||{})[b.id];if(w&&(w.result||w.scaled||(w.tags||[]).length)){A.wods.n++;if(w.scaled)A.wods.scaled++;
        const tg=w.tags||[];if(tg.includes('sobra'))A.wods.easy++;if(tg.includes('cap'))A.wods.capped++}}}}
  /* benchmarks: primera vs última */
  for(const [id,p] of Object.entries(prs)){const h=(p.history||[]).filter(x=>!x.scaled);if(h.length)A.bench[id]={first:h[0].value,last:h[h.length-1].value,best:p.best,unit:p.unit,n:h.length}}
  A.rpeAvg=avg(A.rpe);A.rpeLateAvg=avg(A.rpeLate);
  /* clases del box por semana (últimas 4) */
  const now=D.today?new Date(D.today+'T12:00:00'):new Date();const from=new Date(now);from.setDate(from.getDate()-28);const f=from.toISOString().slice(0,10);
  A.classesPerWeek=Math.round((D.classes||[]).filter(c=>c.date>=f&&c.date<=now.toISOString().slice(0,10)).length/4*10)/10;
  A.profInj=Array.isArray(prof.injuries)?prof.injuries:[];
  A.profile=prof;A.prs=prs;
  return A}

/* ---------------- 2. DECISIONES ---------------- */
function decide(A){
  const prof=A.profile,R=[],why=(area,text)=>R.push({area,text});
  /* 2.1 días por semana */
  let days=String(prof.daysPerWeek||'2-3');
  let third='optional';
  if(A.doneCount===0){why('Frecuencia','Aún no hay sesiones registradas del bloque 1: mantengo A, B y C (la C opcional).')}
  else if(A.adherence<0.7){third='none';why('Frecuencia',`Completaste ${A.doneReq} de ${A.reqDue} sesiones obligatorias que ya tocaban. Bajo a 2 sesiones por semana para que el bloque sea realista.`)}
  else if(A.classesPerWeek>=3){third='none';why('Frecuencia',`Vas a ${kgs(A.classesPerWeek)} clases del box por semana: con 2 sesiones HERCULES tienes carga suficiente.`)}
  else if(days==='3'||(A.optTotal&&A.doneOpt/A.optTotal>=0.75&&(A.rpeAvg||7)<=7.5)){third='required';why('Frecuencia',`Hiciste ${A.doneOpt} de ${A.optTotal} sesiones C con buen esfuerzo: la C pasa a ser fija.`)}
  else why('Frecuencia','Mantengo 2 sesiones fijas y la C opcional.');
  if(days==='2'){third='none'}

  /* 2.2 volumen global por fatiga */
  let vol=0;const fat=(A.flags.sueno||0)+(A.flags.energia||0);
  const rl=A.rpeLateAvg??A.rpeAvg;
  if(rl!=null&&rl>=8.5){vol=-1;why('Volumen',`RPE medio de las últimas sesiones ${kgs(rl)}: quito 1 serie a los básicos.`)}
  else if(fat>=3){vol=-1;why('Volumen',`Marcaste poco sueño o poca energía ${fat} veces: quito 1 serie a los básicos.`)}
  else if((A.flags.fuerte||0)>=3&&rl!=null&&rl<=7.5){vol=1;why('Volumen',`Marcaste «me sentí fuerte» ${A.flags.fuerte} veces con RPE ${kgs(rl)}: añado 1 serie a los básicos.`)}
  else if(rl!=null&&rl<=6.5&&A.doneCount>=4){vol=1;why('Volumen',`RPE medio ${kgs(rl)}: te sobra margen, añado 1 serie a los básicos.`)}
  else why('Volumen',rl!=null?`RPE medio ${kgs(rl)}: volumen estándar.`:'Sin RPE registrado: volumen estándar.');

  /* 2.3 cada levantamiento */
  const lifts={};
  for(const ref of ['back_squat','strict_press','deadlift','power_clean']){
    const L=A.lifts[ref]||{exp:0,facil:0,duro:0,molestia:0,tecnica:0,missed:0,top:0};
    const p=A.prs[ref];let e1=p&&p.best&&(p.unit||'kg')==='kg'?p.best:null,src=e1?'tus series registradas':null;
    if(!e1){const pr=rangeKg((prof.lifts||{})[PROFILE_LIFT[ref]]);if(pr){e1=pr;src='el rango que pusiste en el perfil'}}
    let score=L.facil-L.duro-2*L.molestia-L.missed;
    let adj=score>=2?5:score===1?2.5:score===-1?-5:score<=-2?-10:0;
    const zones=Object.keys(A.pain).filter(z=>(ZONE_LIFTS[z]||[]).includes(ref));
    const pain=L.molestia>0||zones.length>0;
    const care=A.profInj.filter(z=>(ZONE_LIFTS[z]||[]).includes(ref));
    const clipped=care.length&&adj>0;if(clipped)adj=0;
    const tech=L.tecnica>=1;
    if(tech&&adj>0)adj=0;
    const parts=[];
    if(L.facil)parts.push(`${L.facil}× fácil`);if(L.duro)parts.push(`${L.duro}× muy duro`);if(L.missed)parts.push(`${L.missed}× sin completar las reps`);if(L.molestia)parts.push(`${L.molestia}× molestia`);if(L.tecnica)parts.push(`${L.tecnica}× técnica`);
    lifts[ref]={e1,src,adj,pain,zones,tech,score,care};
    const nm={back_squat:'Sentadilla trasera',strict_press:'Press estricto',deadlift:'Peso muerto',power_clean:'Power clean'}[ref];
    let t=e1?`1RM estimado ${kgs(e1)} kg (de ${src}).`:'Sin datos de carga: irá por RPE.';
    t+=parts.length?` Feedback: ${parts.join(', ')}.`:L.exp?' Sin feedback: fue bien.':'';
    if(!pain)t+=adj?` Ajuste de intensidad ${adj>0?'+':''}${kgs(adj)} puntos.`:' Intensidad estándar.';
    if(clipped&&!pain)t+=` Por tu perfil (${care.join(', ')}) no subo la intensidad.`;
    if(pain)t+=` Molestia${zones.length?' ('+zones.join(', ')+')':''}: cambio a ${SAFE[ref].name.toLowerCase()} por RPE.`;
    if(tech)t+=' Añado un ejercicio de técnica antes.';
    why(nm,t)}

  /* 2.4 gimnásticos */
  const sk=prof.skills||{};
  let pull=A.bench.max_strict_pullups?.best;if(pull==null&&sk.pullup in PROFILE_PULL)pull=PROFILE_PULL[sk.pullup];
  const pullFb=A.fbItems.max_strict_pullups||{};
  why('Dominadas',pull==null?'Sin dato de dominadas: empiezo por negativas y ring rows.':`Tu máximo es ${pull} estrictas: ${pull<1?'negativas y ring rows':pull<4?'EMOM de singles estrictos':pull<8?'series estrictas al 50% del máximo':'series estrictas + kipping'}.`);
  const duFb=Object.values(A.fbItems).find(o=>/double/i.test(o.name))||{};
  const duLvl=sk.du?['No (solo comba simple)','Sueltos','Series de 10–30','Series de más de 30'].indexOf(sk.du):(A.bench.max_du?.best>=30?3:A.bench.max_du?.best>=10?2:1);
  const du=duFb.duro||duFb.tecnica?Math.min(duLvl,1):duLvl;
  why('Double unders',du<=1?'Aún no salen en serie: práctica técnica de 6′.':du===2?'Salen series cortas: intervalos de 30″.':'Ya los dominas: van dentro de los WODs.');
  const t2bLvl=sk.t2b?['No (hago knee raises)','Parciales','1–5 seguidos','6–15 seguidos','Más de 15'].indexOf(sk.t2b):1;
  why('Toes-to-bar',t2bLvl<=1?'Escalado con knee raises y kip swings.':'Series de toes-to-bar.');

  /* 2.5 WODs */
  const sr=A.wods.n?A.wods.scaled/A.wods.n:null;
  let wodMode=sr==null?'rx':sr>=0.5?'scaled':'rx';
  let wodMin=0;
  if(A.wods.easy>=2&&wodMode==='rx'){wodMin=2;why('WODs',`Marcaste «me sobró» ${A.wods.easy} veces: alargo los WODs 2 minutos.`)}
  else if(A.wods.capped>=2){wodMin=-2;wodMode='scaled';why('WODs',`No terminaste ${A.wods.capped} WODs: los acorto 2 minutos y uso la versión escalada.`)}
  else why('WODs',sr==null?'Sin resultados aún: Rx como referencia, escala si lo necesitas.':`Hiciste ${A.wods.scaled} de ${A.wods.n} WODs escalados: ${wodMode==='scaled'?'te marco la versión escalada':'te marco Rx'}.`);
  if(A.classesPerWeek>=2){why('Clases del box',`${kgs(A.classesPerWeek)} clases por semana: la sesión C será aeróbica suave para no repetir intensidad.`)}
  const b=A.bench.calibracion_1;if(b&&b.n>1)why('Motor',b.last>b.first?'Mejoraste la Calibración 1: el motor responde, subo un poco la duración.':'La Calibración 1 no mejoró: más trabajo aeróbico en la C.');
  const easyAero=A.classesPerWeek>=2||(b&&b.n>1&&b.last<=b.first);
  return{R,third,vol,lifts,pull,du,t2bLvl,wodMode,wodMin,easyAero,rx:prof.rxCategory==='Femeninas'?1:0}}

/* ---------------- 3. CONSTRUCCIÓN ---------------- */
const WAVE=[{s:5,r:5,p:72},{s:5,r:4,p:78},{s:5,r:3,p:84},{s:3,r:3,p:65}];  /* % del 1RM estimado */
const PC=[{s:6,r:3,p:62},{s:6,r:2,p:70},{s:5,r:2,p:76},{s:4,r:2,p:60}];
function strengthItem(ref,w,K,week){const L=K.lifts[ref];const W=(ref==='power_clean'?PC:WAVE)[w];
  const sets=clamp(W.s+(w<3?K.vol:0),2,7);
  if(L.pain){const v=SAFE[ref];return{id:'e_'+ref,name:v.name,move:v.move,detail:`${sets} × ${W.r+3} a RPE ${w<3?'6-7':'6'} · ${v.note}`,track:'sets',sets,reps:W.r+3,ref,rpe:w<3?'6-7':'6'}}
  const pct=Math.round(clamp(W.p+(w<3?K.lifts[ref].adj:0),50,92));
  const kg=L.e1?r25(L.e1*pct/100):null;
  return{id:'e_'+ref,name:{back_squat:'Sentadilla trasera',strict_press:'Press estricto',deadlift:'Peso muerto',power_clean:'Power clean'}[ref],
    detail:`${sets} × ${W.r} al ${kgs(pct)}%`+(kg?` · ≈ ${kgs(Math.max(20,kg))} kg`:''),track:'sets',sets,reps:W.r,ref,pct,rpe:String(w===3?6:w===2?8:7)}}
function techItem(ref){return{back_squat:{id:'e_t',name:'Sentadilla con pausa',move:'back_squat',detail:'3 × 3 · 2″ abajo, barra vacía o ligera'},
  deadlift:{id:'e_t',name:'Peso muerto con barra vacía',detail:'2 × 5 · tempo 3″ al bajar'},
  strict_press:{id:'e_t',name:'Pass-through con PVC',detail:'2 × 10'},
  power_clean:{id:'e_t',name:'Hang muscle clean',detail:'3 × 3 · barra vacía'}}[ref]}
function pullItems(K,w){const m=K.pull;
  if(w===3)return[{id:'e_pt',name:'Dominadas estrictas máx.',detail:'1 serie · re-test',track:'value',ref:'max_strict_pullups'}];
  if(m==null||m<1)return[{id:'e_p1',name:'Dominadas negativas',move:'strict_pullup',detail:`${[4,4,5][w]} × ${[3,4,4][w]} · baja en 5″`},{id:'e_p2',name:'Ring rows',detail:`3 × ${[8,10,12][w]}`}];
  if(m<4)return[{id:'e_p1',name:'Dominadas estrictas',detail:`EMOM ${[8,8,10][w]}′ × ${[1,2,2][w]}`},{id:'e_p2',name:'Dominadas negativas',move:'strict_pullup',detail:'2 × 2 · baja en 5″'}];
  const r=Math.max(2,Math.round(m*0.5));
  if(m<8)return[{id:'e_p1',name:'Dominadas estrictas',detail:`${[5,5,6][w]} × ${r+[0,1,1][w]} · 90″ descanso`}];
  return[{id:'e_p1',name:'Dominadas estrictas',detail:`4 × ${Math.round(m*0.6)+[0,1,1][w]}`},{id:'e_p2',name:'Kipping pull-ups',detail:'3 × 5 · técnica'}]}
function duItem(K,w){if(K.du<=1)return{id:'e_du',name:'Double unders',detail:'6′ de práctica · intenta series de 5'};
  if(K.du===2)return{id:'e_du',name:'Double unders',detail:`${[6,7,8][w]||5} × 30″ trabajo / 30″ descanso`};return null}
function wodBlock(id,title,format,minutes,items,K,scaled,extra){
  const mode=K.wodMode==='scaled';
  return{id,kind:'wod',title:title.replace('{M}',minutes+K.wodMin),minutes:minutes+K.wodMin,format:format.replace('{M}',minutes+K.wodMin),resultType:extra.resultType||'rounds',...(extra.benchmark?{benchmark:extra.benchmark}:{}),
    notes:(extra.notes?extra.notes+' ':'')+(mode?'Tu versión: escalada · '+scaled:'Tu versión: Rx. Si en la primera ronda no mantienes el ritmo, escala: '+scaled),items}}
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
      title:dl?'Descarga: sentadilla y re-test de dominadas':'Sentadilla y dominadas',focus:dl?'Descarga · test':'Pierna · tirón',blocks:[
      {id:'b1',kind:'warmup',title:'Calentamiento',minutes:10,format:'2 rondas',items:[{id:'e1',name:'Remo',detail:'250 m'},{id:'e2',name:'Sentadillas al aire',detail:'10'},{id:'e3',name:'Scap pull-ups',detail:'8'},{id:'e4',name:'Cossack squats',detail:'8'},...(K.lifts.back_squat.tech?[techItem('back_squat')]:[])]},
      {id:'b2',kind:'strength',title:'Fuerza',minutes:16,format:sq.detail.split(' · ')[0],items:[sq]},
      {id:'b3',kind:'skill',title:dl?'Re-test de dominadas':'Dominadas',minutes:8,items:pullItems(K,w)},
      dl?wodBlock('b4','Fran','21-15-9 por tiempo · cap 10′',10,[{id:'e_w1',name:'Thrusters',detail:'Rx 43/30 kg'},{id:'e_w2',name:'Dominadas',detail:'kipping o escaladas'}],{...K,wodMin:0},L2('30 kg y ring rows','20 kg y ring rows',K),{resultType:'time',benchmark:'fran',notes:'Re-test del bloque 1: compara tu tiempo.'})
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
          {...K,wodMin:dl?0:K.wodMin},L2('kettlebell de 16 kg','kettlebell de 12 kg',K),{resultType:aero?'rounds':'reps'}),
        {id:'b5',kind:'cooldown',title:'Vuelta a la calma',minutes:5,items:[{id:'e9',name:'Isquios y espalda baja',detail:'5′'}]}]})}
  }
  /* límite de 55′ por sesión */
  for(const s of out){let t=s.blocks.reduce((a,b)=>a+(+b.minutes||0),0);const wod=s.blocks.find(b=>b.kind==='wod');if(t>55&&wod){wod.minutes-=t-55}}
  const goal=`Cuatro semanas para subir la fuerza en sentadilla, press y peso muerto con ondas de 5, 4 y 3 repeticiones, y afinar el power clean. La semana ${W0+3} descarga y repite Fran y el test de dominadas.`;
  return{analysis:A,decisions:K.R,sessions:out,meta:{blockName:'Bloque 2 · Fuerza base',blockGoal:goal,
    coachNotes:'Las cargas salen de tu 1RM estimado del bloque 1. Si una serie sale fácil o muy dura, márcalo: el bloque 3 se ajusta con eso.'},firstWeek:W0}}

window.HGEN={build,analyze,decide,version:1};
})();
