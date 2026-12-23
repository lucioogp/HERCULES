global.window={};require(__dirname+'/../app/rules.js');require(__dirname+'/../app/gen.js');require(__dirname+'/../app/gen-year.js');const G=window.HGEN;
const P=require(__dirname+'/bloque-1.json');
function run(kind){
 const prs={back_squat:{best:100,unit:'kg',history:[{value:92,date:'2027-01-10'},{value:100,date:'2027-02-20'}]},strict_press:{best:48,unit:'kg',history:[{value:48,date:'2027-01-10'}]},
  deadlift:{best:125,unit:'kg',history:[{value:125,date:'2027-01-10'}]},power_clean:{best:65,unit:'kg',history:[{value:65,date:'2027-01-10'}]},
  max_strict_pullups:{best:6,unit:'reps',history:[{value:6,date:'2027-01-20'}]},row_2k:{best:465,unit:'time',history:[{value:465,date:'2027-01-30'}]}};
 const profile={daysPerWeek:kind==='two'?'2':'2-3',goals:kind==='empty'?[]:['Muscle-up','Handstand push-ups'],skills:{t2b:'1–5 seguidos',du:'Sueltos'}};
 let sessions=[...P.sessions];const logs={};let err=0;
 for(let n=2;n<=12;n++){
  for(const s of sessions){if(logs[s.id])continue;logs[s.id]={id:s.id,status:'done',date:'2027-02-01',rpe:7,items:{},wods:{}};
   for(const b of s.blocks)for(const it of b.items){if(it.track==='sets')logs[s.id].items[it.id]={sets:Array.from({length:it.sets},()=>({kg:60,reps:it.reps})),fb:[]};if(it.ladder)logs[s.id].items[it.id]={fb:kind==='hard'?['duro']:[]}}}
  const g=G.BUILDERS[n]({sessions,logs,prs:kind==='empty'?{}:prs,profile,classes:[],today:'2027-12-01',startDate:'2027-01-04'});
  const req=g.sessions.filter(s=>!s.optional).length;
  console.log(`${kind} B${n} ${g.meta.blockName} · ${g.sessions.length} ses (${req} oblig) · sem ${g.firstWeek}`);
  for(const s of g.sessions){const m=s.blocks.reduce((a,b)=>a+(+b.minutes||0),0);if(m>55||m<30){console.log('  TIME',s.id,m);err++}
   const ids=new Set();for(const b of s.blocks){if(ids.has(b.id)){console.log('  DUPBLOCK',s.id,b.id);err++}ids.add(b.id);const ii=new Set();for(const it of b.items){if(!it||!it.name||it.detail==null||/undefined|NaN|null/.test(it.detail+it.name)){console.log('  BADITEM',s.id,JSON.stringify(it));err++}}
     if(b.kind==='wod'&&(b.minutes<6||/undefined|NaN/.test(b.title+b.format))){console.log('  BADWOD',s.id,b.title,b.minutes);err++}}
   const all=s.blocks.flatMap(b=>b.items.map(i=>i.id));if(new Set(all).size!==all.length){console.log('  DUPITEM',s.id,all.join(','));err++}}
  if(kind==='normal'&&[6,9,11].includes(n)){for(const d of g.decisions)console.log('   -',d.area+':',d.text);for(const s of g.sessions.filter(s=>s.week===g.firstWeek))for(const b of s.blocks)if(!['warmup','cooldown'].includes(b.kind))console.log('     ',s.label,b.title,'|',b.items.map(i=>i.name+' ['+i.detail+']').join(' ; '))}
  sessions=[...sessions,...g.sessions];
 }
 console.log(kind,'errors',err);}
for(const k of ['normal','two','empty','hard'])run(k);
