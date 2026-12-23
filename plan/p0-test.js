/* Reglas de seguridad y coherencia del generador (fase P0). node plan/p0-test.js */
const assert=require('assert');global.window={};
for(const f of ['rules','gen','gen-year'])require(__dirname+'/../app/'+f+'.js');
const G=window.HGEN,R=window.HRULES,C=R.C,P=require(__dirname+'/bloque-1.json'),START='2027-01-04';
const day=w=>{const d=new Date(START+'T12:00:00');d.setDate(d.getDate()+(w-1)*7+2);return d.toISOString().slice(0,10)};
const mark=v=>({best:v,unit:'kg',history:[{value:v,date:'2027-01-06'}]});
const LIFTS=()=>({back_squat:mark(100),strict_press:mark(50),deadlift:mark(130),power_clean:mark(65)});
/* o: {to,days,prs,skills,inj,classes,skip(s),item(it,n,s),ses(s,n),wod(b,n),after(n,prs)} */
function run(o){const prs=o.prs||LIFTS(),logs={},gens={};let ses=P.sessions.map(s=>({...s,block:1}));
  for(let n=2;n<=o.to;n++){
    for(const s of ses){if(logs[s.id]||o.skip&&o.skip(s))continue;const l=logs[s.id]={status:'done',date:day(s.week),rpe:7,items:{},wods:{},...(o.ses?o.ses(s,s.block):{})};
      for(const b of s.blocks){for(const it of b.items){const x=(o.item&&o.item(it,s.block,s))||{};
          if(it.track==='sets'){const kg=x.kg||it.kg||it.test&&prs[it.ref]&&Math.round(prs[it.ref].best/(it.reps>1?1+it.reps/30:1)/2.5)*2.5||Math.max(20,Math.round((prs[it.ref]?prs[it.ref].best:40)*(it.pct||70)/100/2.5)*2.5);
            l.items[it.id]={sets:x.none?[]:Array.from({length:it.sets||1},()=>({kg,reps:x.reps||it.reps})),fb:x.fb||[],zones:x.zones||[]}}
          else if(x.fb)l.items[it.id]={fb:x.fb,zones:x.zones||[]}}
        if(b.kind==='wod'&&o.wod)l.wods[b.id]=o.wod(b,s.block)||{}}}
    if(o.after)o.after(n-1,prs);
    const g=gens[n]=G.BUILDERS[n]({sessions:ses,logs,prs,profile:{daysPerWeek:o.days||'3',goals:[],skills:o.skills||{},injuries:o.inj||[]},classes:o.classes?Array.from({length:o.classes*4},(_,i)=>({date:day(n*4-7+i%4)})):[],today:day(n*4-3),startDate:START});
    for(const s of g.sessions)s.block=n;ses=[...ses,...g.sessions]}
  return Object.assign(gens[o.to],{gens,ses,logs,prs})}
const its=g=>g.sessions.flatMap(s=>s.blocks.flatMap(b=>b.items.map(i=>({...i,b,s,w:s.week-g.firstWeek}))));
const of=(g,ref)=>its(g).filter(i=>i.ref===ref&&i.track==='sets');
const dec=(g,a)=>(g.decisions.find(d=>d.area===a)||{}).text||'';
const cs=g=>g.sessions.filter(s=>s.label==='C');
const T=(n,f)=>{try{f();console.log('✓',n)}catch(e){console.log('✗',n);throw e}};

T('1a · la referencia baja con un test peor y el histórico no cambia',()=>{
  /* bloque 4: el test de 3RM sale al 85% de lo esperado */
  const bad=(it,n)=>n===4&&it.ref==='back_squat'?(it.test?{kg:77.5,reps:3}:null):null;
  const g=run({to:5,item:bad}),x=g.analysis.refs.back_squat;
  assert.equal(x.pr_historico,100);assert.equal(x.kind,'test');assert(x.change<0);assert(/^Bajó/.test(dec(g,'Sentadilla trasera')));
  assert.equal(of(g,'back_squat')[0].pct,77.5);
  /* si el dato malo se repite, la marca antigua sale de la ventana */
  const y=run({to:6,item:(it,n)=>it.ref==='back_squat'&&n>=4?{kg:77.5,reps:3}:null}).analysis.refs.back_squat;
  assert(y.e1rm_referencia<100&&y.pr_historico===100)});
T('1a · cumplir series submáximas no cuenta como bajar',()=>{for(const n of [3,4,5,6,8,9,10])for(const ref of ['back_squat','strict_press']){
  const x=run({to:n}).analysis.refs[ref];assert.equal(x.e1rm_referencia,x.pr_historico,ref+n);assert(!(x.change<0))}});
T('1a · 2 días y marcas sin historial: no falla',()=>{const g=run({to:4,prs:{back_squat:{best:90,unit:'kg',history:[]}}});assert(of(g,'back_squat')[0].kg)});

T('1b · «2-3» días con toda la adherencia: la C sigue fija todo el año',()=>{const g=run({to:11,days:'2-3'});
  for(let n=2;n<=11;n++)if(n!==8)assert(cs(g.gens[n]).length&&cs(g.gens[n]).every(s=>!s.optional),'B'+n)});
T('1b · C fija que no se cumple, o con RPE alto, vuelve a opcional',()=>{
  const a=run({to:3,days:'2-3',skip:s=>s.block===2&&s.label==='C'&&s.week>6});assert(cs(a).every(s=>s.optional));
  const b=run({to:3,days:'2-3',ses:(s,n)=>n===2&&s.label==='C'?{rpe:8}:{}});assert(cs(b).every(s=>s.optional))});
T('1c · con 2 clases del box, la C es suave en todos los bloques y los tests no cambian',()=>{const g=run({to:11,classes:2});
  for(let n=2;n<=11;n++)for(const s of cs(g.gens[n]))for(const b of s.blocks)if(b.kind==='wod')assert(R.isFixed(b)||/conversación/.test(b.format),`B${n} ${b.title} ${b.format}`);
  assert(its(g.gens[4]).some(i=>i.b.benchmark==='row_2k'));assert(!cs(run({to:5,classes:3})).length)});
T('1d · clean pulls solo si limita la fuerza, también con 2 días',()=>{const strong={...LIFTS(),power_clean:mark(75)};
  const has=o=>its(run({to:6,...o})).filter(i=>i.id==='e_cp');
  assert(!has({}).length);assert(has({prs:{...strong}}).every(i=>i.s.label==='C')&&has({prs:{...strong}}).length===3);
  const two=has({prs:{...strong},days:'2'});assert(two.length===3&&two.every(i=>i.s.label==='A'));
  assert.equal(of(run({to:6}),'deadlift').length,3)});
T('1e · los benchmarks no se alargan, acortan ni recortan',()=>{
  const MIN={fran:10,calibracion_1:12,row_2k:12,cindy:20,grace:8,helen:15,karen:15,run_1k:8};
  for(const days of ['2','3'])for(const tag of ['sobra','cap']){const g=run({to:12,days,wod:()=>({result:'5+3',tags:[tag]})});const seen=new Set();
    for(let n=2;n<=12;n++)for(const s of g.gens[n].sessions)for(const b of s.blocks)if(b.benchmark){seen.add(b.benchmark);assert(b.is_fixed_benchmark);assert.equal(b.minutes,MIN[b.benchmark],b.benchmark)}
    assert.equal(seen.size,8)}
  const g=run({to:4,wod:()=>({result:'5',tags:['sobra']})});assert.equal(g.sessions[0].blocks.find(b=>b.id==='b4').minutes,14)});
T('1f · snatch: 10 series solo en EMOM hasta el 75%',()=>{const w3=o=>of(run({to:6,...o}),'hang_power_snatch').find(i=>i.w===2);
  assert.equal(w3({}).sets,10);
  const up=run({to:6,prs:{...LIFTS(),power_clean:mark(75)},item:(it,n)=>n===3&&it.ref==='hang_power_snatch'?{fb:['facil']}:null});
  const x=of(up,'hang_power_snatch').find(i=>i.w===2);assert(x.pct>75);assert.equal(x.sets,8);
  for(let n=2;n<=12;n++)for(const i of its(run({to:n})))if(i.ref&&i.sets)assert(i.sets<=(i.pct<=75&&i.reps<=2?10:8))});

T('2 · bloque 3: no completar nunca da más volumen que completar',()=>{
  const r=f=>{const i=of(run({to:3,item:(it,n,s)=>n===2&&it.ref==='back_squat'?f(it,s):null}),'back_squat')[0];return[i.sets,i.pct]};
  assert.deepEqual(r(()=>null),[4,80]);
  assert.deepEqual(r((it,s)=>s.week===5?{reps:4}:null),[3,78]);assert.deepEqual(r(()=>({reps:1})),[3,75]);assert.deepEqual(r(()=>({fb:['duro']})),[3,80])});

T('3 · 2 «Fácil» y +5% o más de 1RM: sin puntos extra y +7,5% como máximo',()=>{
  const base=run({to:4}),up=run({to:5,item:(it,n)=>n===4&&it.ref==='back_squat'?(it.test?{kg:105,reps:3}:{fb:['facil']}):null,after:(n,prs)=>{if(n===4){prs.back_squat.best=115.5;prs.back_squat.history.push({value:115.5,date:day(16)})}}});
  const a=of(up,'back_squat')[0],b=of(run({to:5}),'back_squat')[0];
  assert(up.analysis.refs.back_squat.change>=5);assert(a.kg>b.kg&&a.kg<=b.kg*(1+C.MAX_JUMP)+.01,`${b.kg} → ${a.kg}`);
  assert(/Subida limitada/.test(dec(up,'Límites de carga')));
  const only=run({to:5,after:(n,prs)=>{if(n===4){prs.back_squat.best=106;prs.back_squat.history.push({value:106,date:day(16)})}}});assert.equal(of(only,'back_squat')[0].pct,80);assert(base)});
T('3 · nunca más de +7,5% de carga equivalente entre bloques, con todo «Fácil»',()=>{const g=run({to:12,item:()=>({fb:['facil']})});const last={};
  for(let n=2;n<=12;n++){const now={};for(const i of its(g.gens[n]))if(i.e1&&!i.deload)now[i.ref]=Math.max(now[i.ref]||0,i.e1*i.pct/i.pctBase);
    for(const k in now){if(last[k])assert(now[k]<=last[k]*(1+C.MAX_JUMP)+.7,`B${n} ${k}`);last[k]=now[k]}}});

T('4 · topes por repeticiones y suelo',()=>{
  const p=(base,adj,reps)=>R.prescribe({base,adj,reps,e1:100}).pct;
  assert.equal(p(92,10,1),97);assert.equal(p(88,10,2),93);assert.equal(p(84,10,3),90);assert.equal(p(82,10,4),86);assert.equal(p(80,10,5),83);
  assert.equal(p(80,-30,4),65);assert.equal(p(65,-17.5,2),55);assert.equal(p(50,-10,5),50);
  for(const fb of ['facil','duro','tecnica']){const g=run({to:12,item:()=>({fb:[fb]})});for(let n=2;n<=12;n++)for(const i of its(g.gens[n]))if(i.ref&&i.pct&&!i.deload){
    assert(i.pct<=R.pctMax(i.reps));assert(i.pct>=Math.min(i.pctBase,Math.max(55,i.pctBase-15))-.5||fb==='facil',`B${n} ${i.name} ${i.pct}/${i.pctBase}`)}}});

const flags=(tags,rpe)=>run({to:2,ses:()=>({tags,rpe})}).decisions.find(d=>d.area==='Volumen').text;
T('5 · dos señales positivas suman 1 serie y el cansancio gana',()=>{
  assert(/no 2/.test(flags(['fuerte'],6)));assert.equal(of(run({to:2,ses:()=>({tags:['fuerte'],rpe:6})}),'back_squat')[0].sets,6);
  assert(/quito 1/.test(flags(['fuerte','sueno'],6)));assert(/quito 1/.test(flags(['fuerte'],9)))});
T('5 · «Me sobró» y «No terminé» a la vez: la duración no cambia',()=>{let k=0;const g=run({to:2,wod:()=>({result:'5',tags:[k++%2?'sobra':'cap']})});
  assert(/se anulan/.test(dec(g,'WODs')));assert.equal(g.sessions[0].blocks.find(b=>b.id==='b4').minutes,12)});

T('6 · kipping: el mismo mínimo en todos los bloques',()=>{
  const g=(m,to)=>run({to,prs:{...LIFTS(),max_strict_pullups:{best:m,unit:'reps',history:[{value:m,date:'2027-01-06'}]}},skills:{kip:'Butterfly'}});
  const kip=x=>its(x).some(i=>/kipping|chest-to-bar|butterfly/i.test(i.name+' '+i.detail));
  for(const to of [2,3,4,5]){assert(!kip(g(C.KIP_MIN-1,to)),'B'+to);assert(!its(g(C.C2B_MIN-1,to)).some(i=>/chest-to-bar|butterfly|C2B/i.test(i.name+i.detail)))}
  assert(kip(g(C.KIP_MIN,2)));assert.equal(G._.capFor('mu',C.MU_MIN-1),0);assert.equal(G._.capFor('mu',C.MU_MIN),3);assert(G._.capFor('pull',null)<2)});

T('7 · bloque 9, semana 3: singles al 92% y vuelta al 80%, con kilos',()=>{const g=run({to:9});for(const ref of ['back_squat','strict_press','deadlift']){
  const [a,b]=of(g,ref).filter(i=>i.w===2);assert.deepEqual([a.sets,a.reps,a.pct],[3,1,92]);assert.deepEqual([b.sets,b.reps,b.pct],[1,3,80]);assert(a.kg&&b.kg&&a.kg>b.kg);assert(/92%.*80%/.test(a.b.format+b.b.items.map(i=>i.detail).join()))}});

T('8 · clean & jerk antes del test del bloque 10 y test guiado sin 1RM previo',()=>{for(const days of ['2','3']){const g=run({to:10,days});
    for(let w=0;w<3;w++)assert(of(g,'clean_jerk').some(i=>i.w===w),'semana '+w);assert(!/guiado/.test(of(g,'clean_jerk').find(i=>i.w===3).name));
    assert(of(g.gens[6],'clean_jerk').concat(of(g.gens[6],'hang_power_snatch')).filter(i=>i.w===3).every(i=>/guiado/.test(i.name)&&/RPE 8/.test(i.detail)))}
  const e=run({to:6,prs:{},item:it=>it.ref?{none:1}:null});assert(of(e,'clean_jerk').every(i=>!i.kg&&/RPE|guiado/.test(i.detail+i.name)))});

const Z=['Hombro','Codo','Muñeca','Espalda baja','Cadera','Rodilla','Tobillo'];
const BAD={Hombro:/thruster|dominada|toes|burpee|flexion|push press|snatch|wall ball|clean|jerk/i,Codo:/thruster|dominada|toes|burpee|flexion|push press|snatch|clean|jerk/i,'Muñeca':/thruster|burpee|flexion|push press|snatch|kettlebell|clean|jerk|double/i,'Espalda baja':/remo|kettlebell|clean|snatch|toes|sit-up|thruster|burpee|jerk/i,Cadera:/box jump|zancada|wall ball|carrera|thruster|sentadilla|air squat|kettlebell/i,Rodilla:/box jump|zancada|wall ball|carrera|thruster|sentadilla|air squat|burpee/i,Tobillo:/box jump|zancada|wall ball|carrera|thruster|double|sentadilla|air squat/i};
T('9 · racha de molestia: los WODs no cargan la zona y el benchmark adaptado no cuenta como marca',()=>{for(const z of Z)for(const days of ['2','3']){
    const g=run({to:12,days,item:(it,n,s)=>s.label==='A'&&it.track==='sets'?{fb:['molestia'],zones:[z]}:null});
    for(let n=2;n<=12;n++)for(const s of g.gens[n].sessions)for(const b of s.blocks)if(b.kind==='wod'){for(const i of b.items)assert(!BAD[z].test(i.name),`${z} B${n} ${i.name}`);
      assert(b.items.every(i=>i.name&&!/undefined|NaN|null/.test(i.name+i.detail)));if(b.items.some(i=>i.from))assert(b.adapted&&/Adaptado/.test(b.notes))}
    assert(dec(g.gens[3],'WODs y molestias'))}});
T('9 · molestia en un movimiento del WOD, y lesión del perfil como sugerencia',()=>{
  const g=run({to:3,item:(it,n)=>n===2&&/Wall balls/.test(it.name)?{fb:['molestia']}:null});assert(!its(g).some(i=>i.b.kind==='wod'&&/wall ball/i.test(i.name)));
  const p=run({to:4,inj:['Rodilla']});assert(its(p).some(i=>/wall ball/i.test(i.name)));assert(p.sessions.some(s=>s.blocks.some(b=>/si molesta cambia/.test(b.notes||'')&&!b.adapted)));
  assert(!run({to:4}).decisions.some(d=>/WODs y/.test(d.area)))});

T('determinismo y 55′ como máximo',()=>{const clean=g=>JSON.stringify({d:g.decisions,s:g.sessions.map(({id,...s})=>s)});
  for(const o of [{},{days:'2',classes:2},{item:()=>({fb:['molestia'],zones:['Hombro']})},{wod:()=>({result:'5',tags:['sobra']})},{ses:()=>({rpe:6,tags:['fuerte']}),wod:()=>({result:'5',tags:['sobra']}),days:'2',prs:null}]){
    const a=run({to:12,...o,prs:LIFTS()}),b=run({to:12,...o,prs:LIFTS()});for(let n=2;n<=12;n++){assert.equal(clean(a.gens[n]),clean(b.gens[n]));
      for(const s of a.gens[n].sessions){const t=s.blocks.reduce((x,y)=>x+y.minutes,0);assert(t<=55,`B${n} ${s.label} ${t}`);const ids=s.blocks.map(x=>x.id),ii=s.blocks.flatMap(x=>x.items.map(i=>i.id));
        assert.equal(new Set(ids).size,ids.length);assert.equal(new Set(ii).size,ii.length,`ids B${n} ${s.label} ${ii}`)}}}});
T('usuario sin ningún dato: todo el año se genera',()=>{let ses=P.sessions.map(s=>({...s,block:1}));for(let n=2;n<=12;n++){const g=G.BUILDERS[n]({sessions:ses,logs:{},prs:{},profile:{},classes:[],today:'2027-01-05',startDate:START});
  for(const i of its(g))assert(!/undefined|NaN|null/.test(i.name+i.detail));for(const s of g.sessions)s.block=n;ses=[...ses,...g.sessions]}});
console.log('p0-test: todo correcto');
