/* HERCULES · Almacenamiento de la web app independiente.
   Tus datos viven en Supabase (tabla public.docs, una fila por documento, protegida por usuario)
   y en una copia local en el dispositivo, para que la app abra al instante y funcione sin conexión.
   Ofrece la misma interfaz que usaba la versión de Claude: db.doc(path).set/delete y
   db.collection(col).onSnapshot(cb). */
(function(){
'use strict';
const CFG=window.HERCULES_CONFIG||{};
const configured=!!(CFG.supabaseUrl&&CFG.supabaseAnonKey&&!/TU_|xxxx/i.test(CFG.supabaseUrl+CFG.supabaseAnonKey));
let sb=null;
function client(){if(!sb&&configured&&window.supabase)sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});return sb}

const LS={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const col=p=>p.split('/')[0];

function makeDB(uid){
  const KC='hx:cache:'+uid,KQ='hx:queue:'+uid;
  let cache=LS.get(KC,{}),queue=LS.get(KQ,[]);
  const subs={};let fromCache=true;
  const persist=()=>{LS.set(KC,cache);LS.set(KQ,queue)};
  const snap=c=>({docs:Object.keys(cache).filter(p=>col(p)===c).map(p=>({id:p.slice(c.length+1),data:()=>cache[p]})),metadata:{fromCache}});
  const emit=c=>{for(const f of subs[c]||[])try{f.cb(snap(c))}catch(e){console.error(e)}};
  const emitAll=()=>Object.keys(subs).forEach(emit);
  const status={online:navigator.onLine,pending:()=>queue.length,lastSync:LS.get('hx:last:'+uid,null)};
  let flushing=null;
  async function flush(){if(flushing)return flushing;
    flushing=(async()=>{await null;const c=client();while(queue.length&&c){const op=queue[0];
        try{let r;if(op.op==='set')r=await c.from('docs').upsert({user_id:uid,path:op.path,data:op.data,updated_at:new Date().toISOString()},{onConflict:'user_id,path'});
          else r=await c.from('docs').delete().eq('user_id',uid).eq('path',op.path);
          if(r.error)throw r.error;queue.shift();persist()}
        catch(e){status.online=false;status.err=e.message||String(e);break}}
      if(!queue.length){status.online=true;status.err=null}window.dispatchEvent(new Event('hx-sync'))})().finally(()=>{flushing=null});
    return flushing}
  async function pull(){const c=client();if(!c)return;
    await flush();if(queue.length)return;
    const all=[];let from=0;
    for(;;){const {data,error}=await c.from('docs').select('path,data').eq('user_id',uid).range(from,from+999);if(error)throw error;all.push(...data);if(data.length<1000)break;from+=1000}
    const next={};for(const r of all)next[r.path]=r.data;
    for(const q of queue){if(q.op==='set')next[q.path]=q.data;else delete next[q.path]}
    cache=next;fromCache=false;status.online=true;status.lastSync=Date.now();LS.set('hx:last:'+uid,status.lastSync);persist();emitAll();window.dispatchEvent(new Event('hx-sync'))}
  const db={
    doc(path){return{
      set(data){cache[path]=JSON.parse(JSON.stringify(data));queue=queue.filter(q=>q.path!==path);queue.push({op:'set',path,data:cache[path]});persist();emit(col(path));flush();return Promise.resolve()},
      delete(){delete cache[path];queue=queue.filter(q=>q.path!==path);queue.push({op:'del',path});persist();emit(col(path));flush();return Promise.resolve()}}},
    collection(c){return{onSnapshot(cb,err){(subs[c]=subs[c]||[]).push({cb,err});setTimeout(()=>cb(snap(c)),0);return()=>{subs[c]=subs[c].filter(x=>x.cb!==cb)}}}},
    /* utilidades de la versión independiente */
    status,pull,flush,
    isEmpty(){return!Object.keys(cache).some(p=>col(p)==='sessions')},
    dump(){return JSON.parse(JSON.stringify(cache))},
    async importAll(docs){for(const [p,d] of Object.entries(docs)){cache[p]=d;queue=queue.filter(q=>q.path!==p);queue.push({op:'set',path:p,data:d})}persist();emitAll();await flush();return!queue.length}};
  addEventListener('online',()=>{status.online=true;pull().catch(()=>{})});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull().catch(()=>{})});
  return db}

window.HSTORE={
  configured,
  async session(){const c=client();if(!c)return null;const {data}=await c.auth.getSession();return data.session||null},
  async signIn(email,password){const c=client();const {data,error}=await c.auth.signInWithPassword({email,password});if(error)throw error;return data.session},
  async signUp(email,password){const c=client();const {data,error}=await c.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;return data.session},
  async signOut(){const c=client();if(c)await c.auth.signOut()},
  open(session){return makeDB(session.user.id)},
  email(session){return session&&session.user&&session.user.email}
};

/* convierte una copia exportada (de la versión de Claude o de esta) en documentos */
window.HSTORE.fromExport=function(x){if(!x||typeof x!=='object')throw new Error('El archivo no es una copia de HERCULES');
  if(x.docs&&typeof x.docs==='object')return x.docs;
  const out={};const put=(p,d)=>{if(d&&typeof d==='object')out[p]={...d}};
  put('meta/profile',x.profile&&{...x.profile,id:'profile'});put('meta/plan',x.plan&&{...x.plan,id:'plan'});put('meta/roadmap',x.roadmap&&{...x.roadmap,id:'roadmap'});
  for(const s of x.sessions||[])if(s&&s.id)put('sessions/'+s.id,s);
  for(const l of Object.values(x.logs||{}))if(l&&l.id)put('logs/'+l.id,l);
  for(const p of Object.values(x.prs||{}))if(p&&p.id)put('prs/'+p.id,p);
  for(const c of x.classes||[])if(c&&c.id)put('classes/'+c.id,c);
  if(!Object.keys(out).some(p=>p.startsWith('sessions/')))throw new Error('La copia no tiene sesiones');
  return out};
})();
