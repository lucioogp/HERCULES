/* Simula un año completo para 3 perfiles y compara dos versiones del motor.
   node plan/sim-year.js [carpeta app de la versión anterior]   (p. ej. git worktree add /tmp/antes <commit> → /tmp/antes/app) */
const fs=require('fs'),path=require('path'),vm=require('vm');
const P=require(__dirname+'/bloque-1.json'),START='2027-01-04';
function engine(dir){const w={};const c=vm.createContext({window:w,console});for(const f of ['rules.js','gen.js','gen-year.js']){const p=path.join(dir,f);if(fs.existsSync(p))vm.runInContext(fs.readFileSync(p,'utf8'),c)}return w.HGEN}
const day=(w,d)=>{const x=new Date(START+'T12:00:00');x.setDate(x.getDate()+(w-1)*7+(d||0));return x.toISOString().slice(0,10)};
const r25=x=>Math.round(x/2.5)*2.5,ep=(k,r)=>r<=1?k:k*(1+Math.min(r,10)/30);
const NAME={back_squat:'Sentadilla',strict_press:'Press',deadlift:'Peso muerto',power_clean:'Power clean',clean_jerk:'Clean & jerk',hang_power_snatch:'Hang p. snatch'};
/* e: 1RM real inicial; grow(b,ref): cuánto mejora en el bloque b; pull: dominadas estrictas */
const PROFILES=[
 {name:'Principiante, 2 días',days:'2',classes:0,e:{back_squat:55,front_squat:46,strict_press:27.5,push_press:36,deadlift:75,power_clean:32.5,hang_power_snatch:24,clean_jerk:31},grow:b=>b<=4?.05:.025,pull:b=>Math.floor(b/3),rpe:b=>7,wod:b=>b%3===0?['cap']:[],scaled:true},
 {name:'Intermedio, 2–3 días y 2 clases del box',days:'2-3',classes:2,e:{back_squat:100,front_squat:85,strict_press:50,push_press:66,deadlift:130,power_clean:72.5,hang_power_snatch:52,clean_jerk:69},grow:()=>.012,pull:b=>5+Math.floor(b/3),rpe:()=>7,wod:b=>b%2?['sobra']:[]},
 {name:'Avanzado, 3 días, molestias y estancamiento',days:'3',classes:0,e:{back_squat:150,front_squat:127.5,strict_press:75,push_press:97.5,deadlift:190,power_clean:107.5,hang_power_snatch:77.5,clean_jerk:102.5},grow:b=>b===5||b===10?-.06:0,pull:()=>13,rpe:b=>b===5?9:7.5,wod:b=>b===6?['sobra']:[],pain:{3:'Hombro',4:'Hombro',7:'Espalda baja'}}];
function year(G,p){
  const T={...p.e},prs={},logs={},rows=[];let ses=P.sessions.map(s=>({...s,block:1}));
  const add=(ref,v,unit,s)=>{const q=prs[ref]=prs[ref]||{best:v,unit,history:[]};q.history.push({value:v,date:day(s.week,2),source:`sesión ${s.label} S${s.week}`});q.best=Math.max(...q.history.map(h=>h.value))};
  let prev={};
  for(let n=1;n<=12;n++){let R={n,name:n===1?'Base':''};
    if(n>1){const g=G.BUILDERS[n]({sessions:ses,logs,prs,profile:{daysPerWeek:p.days,goals:[],skills:{}},classes:Array.from({length:p.classes*4},(_,i)=>({date:day(n*4-7+i%4,1+(i%3))})),today:day(n*4-3),startDate:START});
      for(const s of g.sessions)s.block=n;ses=[...ses,...g.sessions];
      const it=g.sessions.flatMap(s=>s.blocks.flatMap(b=>b.items.map(i=>({...i,b,s})))),C=g.sessions.filter(s=>s.label==='C');
      const kg=i=>i.kg||(prs[i.ref]&&prs[i.ref].best?Math.max(20,r25(prs[i.ref].best*i.pct/100)):null);
      R.top={};for(const ref of Object.keys(NAME)){const a=it.filter(i=>i.ref===ref&&i.pct);R.top[ref]=a.length?Math.max(...a.map(i=>kg(i)||0)):null}
      R.reps=it.filter(i=>i.ref&&i.pct).reduce((a,i)=>a+i.sets*i.reps,0);
      R.c=!C.length?'sin C':C.filter(s=>!s.optional).length>C.length/2?'fija':'opcional';
      const min=g.sessions.map(s=>s.blocks.reduce((a,b)=>a+(+b.minutes||0),0));R.min=Math.round(min.reduce((a,b)=>a+b)/min.length);R.max=Math.max(...min);
      const FIX={fran:10,calibracion_1:12,row_2k:12,cindy:20,grace:8,helen:15,karen:15,run_1k:8};
      R.bench=it.map(i=>i.b).filter((b,i,a)=>a.indexOf(b)===i&&b.benchmark&&b.minutes!==FIX[b.benchmark]).length;
      R.lim=(g.decisions.find(d=>d.area==='Límites de carga')||{}).text||'';
      R.sub=it.filter(i=>i.from&&i.b.kind==='wod').length;R.name=g.meta.blockName.replace(/^Bloque \d+ · /,'')}
    /* entrenar: la carga que enseña la app; las repeticiones salen del 1RM real de ese momento */
    let fails=0,over=0;const real=ref=>T[ref]||null;
    for(const s of ses.filter(s=>s.block===n)){const l=logs[s.id]={status:'done',date:day(s.week,2),rpe:p.rpe(n),items:{},wods:{}};const zone=p.pain&&p.pain[n];
      for(const b of s.blocks){for(const i of b.items){
          if(i.track==='value'&&i.ref==='max_strict_pullups'){add(i.ref,p.pull(n),'reps',s);continue}
          if(i.track!=='sets')continue;const t=real(i.ref);if(i.ref&&!t)continue;
          let kg,reps=i.reps,fb=[];const test=/subir hasta/i.test(i.detail||'');
          if(!i.ref){kg=20}else if(test){kg=r25(t/(1+(i.reps>1?i.reps:0)/30)-.6)}
          else if(!i.pct){kg=Math.max(20,r25(t*.9/(1+i.reps/30)))}
          else{const w=prs[i.ref]&&prs[i.ref].best;kg=i.kg||(w?Math.max(20,r25(w*i.pct/100)):Math.max(20,r25(t*i.pct/100)));
            const cap=kg>=t?(kg>t?0:1):(t/kg-1)*30;const rir=cap-i.reps;if(rir<-.5){reps=Math.max(1,Math.floor(cap));fails++;fb=['duro']}else if(rir<.5)fb=['duro'];if(kg>t*.97)over++}
          if(zone&&s.label===(zone==='Hombro'?'B':'C')&&(i.ref||i.base))fb=['molestia'];
          l.items[i.id]={sets:Array.from({length:i.sets},()=>({kg,reps})),fb,zones:fb[0]==='molestia'?[zone]:[]};
          if(i.ref&&reps)add(i.ref,Math.round(ep(kg,reps)*2)/2,'kg',s)}
        if(b.kind==='wod')l.wods[b.id]={result:'5+3',scaled:!!p.scaled,tags:p.wod(n)}}}
    R.fails=fails;rows.push(R);for(const k in T)T[k]*=1+p.grow(n+1,k)}
  return{rows,real:T}}
const A=process.argv[2]?engine(process.argv[2]):null,B=engine(path.join(__dirname,'../app'));
const f=v=>v==null?'–':String(v).replace('.',','),cmp=(a,b)=>a===undefined?f(b):f(a)===f(b)?f(b):`${f(a)} → ${f(b)}`;
for(const p of PROFILES){const b=year(B,p),a=A&&year(A,p);console.log(`\n### ${p.name}\n`);
  console.log('| Bloque | '+['Sentadilla','Press','Peso muerto','Power clean','C&J'].map(x=>x+' (kg máx.)').join(' | ')+' | Reps con % | Sesión C | Min. medios (máx.) | Series falladas* | Benchmarks alterados | WOD adaptados |');console.log('|'+'---|'.repeat(12));
  b.rows.slice(1).forEach((r,i)=>{const q=a?a.rows[i+1]:{top:{}};const g=k=>cmp(a?q.top[k]:undefined,r.top[k]);
    console.log(`| ${r.n} · ${a&&q.name!==r.name?q.name+' → ':''}${r.name} | ${['back_squat','strict_press','deadlift','power_clean','clean_jerk'].map(g).join(' | ')} | ${cmp(q.reps,r.reps)} | ${cmp(q.c,r.c)} | ${cmp(a?q.min+' ('+q.max+')':undefined,r.min+' ('+r.max+')')} | ${cmp(q.fails,r.fails)} | ${cmp(q.bench,r.bench)} | ${r.sub} |`)});
  const L=b.rows.filter(r=>r.lim);if(L.length)console.log('\n'+L.map(r=>`- B${r.n}: ${r.lim}`).join('\n'))}
