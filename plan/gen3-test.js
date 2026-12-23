global.window={};require(__dirname+'/../app/rules.js');require(__dirname+'/../app/gen.js');const G=window.HGEN;
const P=require(__dirname+'/bloque-1.json');
function scen(kind){
 const prs={back_squat:{best:100,unit:'kg',history:[{value:92,date:'2027-01-10'},{value:100,date:'2027-02-20'}]},
  strict_press:{best:48,unit:'kg',history:[{value:47,date:'2027-01-10'},{value:48,date:'2027-02-20'}]},
  deadlift:{best:kind==='down'?110:125,unit:'kg',history:[{value:116,date:'2027-01-10'},{value:kind==='down'?110:125,date:'2027-02-20'}]},
  power_clean:{best:kind==='tech'?52:72,unit:'kg',history:[{value:55,date:'2027-01-10'}]},
  max_strict_pullups:{best:kind==='weak'?2:kind==='strong'?9:6,unit:'reps',history:[{value:4,date:'2027-01-20'},{value:kind==='weak'?2:kind==='strong'?9:6,date:'2027-02-25'}]},
  row_2k:{best:465,unit:'time',history:[{value:465,date:'2027-01-30'}]}};
 const profile={daysPerWeek:kind==='two'?'2':'2-3',rxCategory:'Masculinas',goals:kind==='strong'?['Muscle-up','Handstand push-ups']:['Ganar fuerza'],skills:{t2b:'1–5 seguidos',du:'Sueltos',kip:kind==='strong'?'Kipping':'No',dip:'Con banda',hspu:'Solo pino en pared',muring:'No'}};
 const b2=G.build({sessions:P.sessions,logs:{},prs,profile,classes:[],today:'2027-01-31',startDate:'2027-01-04'}).sessions;
 const sessions=[...P.sessions,...b2];const logs={};
 for(const s of sessions){logs[s.id]={id:s.id,status:'done',date:'2027-02-01',rpe:7,items:{},wods:{}};
   for(const b of s.blocks)for(const it of b.items){if(it.track==='sets')logs[s.id].items[it.id]={sets:Array.from({length:it.sets},()=>({kg:60,reps:it.reps})),fb:kind==='tech'&&it.ref==='power_clean'?['tecnica']:[]}}}
 return{sessions,logs,prs,profile,classes:[],today:'2027-02-28',startDate:'2027-01-04'}}
for(const k of ['normal','weak','strong','tech','down','two']){const g=G.build3(scen(k));
 console.log('\n=== '+k+' · '+g.sessions.length+' sesiones · semana '+g.firstWeek);for(const d of g.decisions)console.log(' -',d.area+':',d.text);
 for(const s of g.sessions.filter(s=>s.week===g.firstWeek||(k==='normal'&&s.week===g.firstWeek+3))){const m=s.blocks.reduce((a,b)=>a+b.minutes,0);console.log('  ',s.week,s.label,s.title,m+'′');for(const b of s.blocks)if(b.kind!=='warmup'&&b.kind!=='cooldown')console.log('      ',b.kind,b.minutes,'|',b.items.map(i=>i.name+' ['+i.detail+']').join(' ; '))}
 for(const s of g.sessions){const m=s.blocks.reduce((a,b)=>a+b.minutes,0);if(m>55)console.log('OVER',s.id,m)}}
// resolve
const it={id:'x',ladder:'t2b',lvl:1,cap:4,w:0};
for(const h of [[],[[],[]],[[],['facil']],[['facil']],[[],['tecnica'],[]],[['molestia']]])console.log('resolve',JSON.stringify(h),'->',G.resolve(it,h).name,G.resolve(it,h).detail);
