global.window={};require(__dirname+'/../app/rules.js');require(__dirname+'/../app/gen.js');const G=window.HGEN;
const P=require(__dirname+'/bloque-1.json');
function sim(kind){const logs={},prs={};const ses=P.sessions;
 const S=(id,o)=>logs[id]={id,status:'done',date:'2027-01-0'+(1),items:{},wods:{},...o};
 for(const s of ses){if(kind==='lazy'&&(s.optional||s.week>2))continue;if(s.optional&&kind!=='strong')continue;
  const l=S(s.id,{rpe:kind==='tired'?9:kind==='strong'?6:7,tags:kind==='tired'?['sueno']:[]});
  for(const b of s.blocks){for(const it of b.items){if(it.track==='sets'){const kg={back_squat:80,strict_press:40,deadlift:100,power_clean:50,push_press:50,hang_power_snatch:30}[it.ref]||40;
    l.items[it.id]={sets:Array.from({length:it.sets},()=>({kg,reps:kind==='tired'&&it.ref==='back_squat'?3:it.reps,done:true})),fb:kind==='strong'?['facil']:kind==='pain'&&it.ref==='back_squat'?['molestia']:kind==='tired'?['duro']:[] ,zones:kind==='pain'&&it.ref==='back_squat'?['Rodilla']:[]}}}
   if(b.kind==='wod')l.wods[b.id]={result:'5+3',scaled:kind==='tired'||kind==='lazy',tags:kind==='strong'?['sobra']:kind==='tired'?['cap']:[]}}}
 prs.back_squat={best:93,unit:'kg',history:[]};prs.strict_press={best:47,unit:'kg',history:[]};prs.deadlift={best:116,unit:'kg',history:[]};prs.power_clean={best:55,unit:'kg',history:[]};
 prs.max_strict_pullups={best:kind==='strong'?9:kind==='pain'?0:5,unit:'reps',history:[{value:4},{value:5}]};
 return{sessions:ses,logs,prs,profile:{daysPerWeek:'2-3',rxCategory:'Masculinas',skills:{du:kind==='strong'?'Series de 10–30':'Sueltos',t2b:'1–5 seguidos'}},classes:[],today:'2027-01-31',startDate:'2027-01-04'}}
for(const k of ['empty','normal','strong','tired','pain','lazy']){const D=k==='empty'?{sessions:P.sessions,logs:{},prs:{},profile:{},classes:[]}:sim(k);
 const g=G.build(D);console.log('\n=== '+k+' · '+g.sessions.length+' sesiones');for(const d of g.decisions)console.log(' -',d.area+':',d.text);
 const w1=g.sessions.filter(s=>s.week===5);for(const s of w1){const mins=s.blocks.reduce((a,b)=>a+b.minutes,0);console.log('  ',s.label,s.title,mins+'′','|',s.blocks.filter(b=>['strength','skill'].includes(b.kind)).flatMap(b=>b.items).map(i=>i.name+' '+i.detail).join(' ; '))}
 for(const s of g.sessions){const m=s.blocks.reduce((a,b)=>a+b.minutes,0);if(m>55)console.log('OVER',s.id,m)}}
