/* Utilidades de prueba: simula los registros de un atleta y genera los bloques con el motor de app/ */
const assert=require('assert');global.window={};
for(const f of ['rules','gen','gen-year','coach'])require(__dirname+'/../app/'+f+'.js');
const G=window.HGEN,R=window.HRULES,C=R.C,P=require(__dirname+'/bloque-1.json'),START='2027-01-04';
const day=w=>{const d=new Date(START+'T12:00:00');d.setDate(d.getDate()+(w-1)*7+2);return d.toISOString().slice(0,10)};
const mark=v=>({best:v,unit:'kg',history:[{value:v,date:'2027-01-06'}]});
const LIFTS=()=>({back_squat:mark(100),strict_press:mark(50),deadlift:mark(130),power_clean:mark(65)});
/* o: {to,days,prs,skills,inj,classes,skip(s),item(it,n,s),ses(s,n),wod(b,n),after(n,prs)} */
function run(o){const prs=o.prs||LIFTS(),logs={},gens={};let ses=P.sessions.map(s=>({...s,block:1}));
  for(let n=2;n<=o.to;n++){
    for(const s of ses){if(logs[s.id]||o.skip&&o.skip(s))continue;const l=logs[s.id]={status:'done',date:day(s.week),rpe:7,items:{},wods:{},...(o.ses?o.ses(s,s.block):{})};
      for(const b of s.blocks){for(const it of b.items){const x=(o.item&&o.item(it,s.block,s))||{};
          if(it.track==='sets'){const kg=x.kg||it.kg||R.isTest(it)&&prs[it.ref]&&Math.round(prs[it.ref].best/(it.reps>1?1+it.reps/30:1)/2.5)*2.5||Math.max(20,Math.round((prs[it.ref]?prs[it.ref].best:40)*(it.pct||70)/100/2.5)*2.5);
            l.items[it.id]={sets:x.none?[]:Array.from({length:it.sets||1},()=>({kg,reps:x.reps||it.reps})),fb:x.fb||[],zones:x.zones||[],...(x.pain?{pain:x.pain}:{})}}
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
const T=(n,f)=>{try{f();console.log('✓',n)}catch(e){console.log('✗',n,'\n  ',String(e.stack).split('\n').filter(l=>/Assert|assert|-test|==|Error|app\//.test(l)).slice(0,5).join('\n   '));process.exitCode=1}};
const end=n=>console.log(process.exitCode?n+': HAY FALLOS':n+': todo correcto');
module.exports={H:window.HCOACH,end,assert,G,R,C,P,START,day,mark,LIFTS,run,its,of,dec,cs,T};
