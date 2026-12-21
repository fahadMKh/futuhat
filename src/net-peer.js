/* ---------- network adapter: PeerJS (direct browser-to-browser, any host) ---------- */
const NET={codeLen:5,share:'أرسل رابط اللعبة والرمز لأصدقائك ليدخلوه من «لعب جماعي».',
 ready(){return!!window.Peer},
 unavailable:'تعذّر تحميل مكتبة اللعب الجماعي — تحقق من الاتصال. اللعب الفردي متاح.',
 open(isHost,c){return new Promise((res,rej)=>{
  if(!window.Peer){rej({type:'nolib'});return}
  const PFX='futuhat-v2-',P=new Peer(isHost?PFX+c:undefined,{debug:0});
  const subs={},peerSubs=[],conns=new Map(),info=new Map();let done=false,mine={};
  const fire=(t,m)=>(subs[t]||[]).forEach(f=>{try{f(m)}catch(e){console.error(e)}});
  const notify=c=>peerSubs.forEach(f=>{try{f(c)}catch(e){console.error(e)}});
  const api={id:null,
   emit(topic,data){for(const x of conns.values())if(x.open)try{x.send({topic,data})}catch(e){}},
   on(topic,f){(subs[topic]=subs[topic]||[]).push(f)},
   onPeers(f){peerSubs.push(f)},
   peers(){return[...info.keys()].map(k=>({peer:k,info:info.get(k)}))},
   setInfo(i){mine=i||{};if(!isHost)for(const x of conns.values())if(x.open)x.send({t:'hi',info:mine})},
   leave(){done=true;try{P.destroy()}catch(e){}},
   onLost:null};
  const wire=x=>{
   x.on('open',()=>{conns.set(x.peer,x);if(!isHost){x.send({t:'hi',info:mine});if(!done){done=true;res(api)}}});
   x.on('data',d=>{if(!d||typeof d!=='object')return;
    if(d.t==='hi'){if(!isHost)return;const isNew=!info.has(x.peer);info.set(x.peer,d.info&&typeof d.info==='object'?d.info:{});notify(isNew?{joined:[x.peer],left:[]}:{joined:[],left:[],updated:[x.peer]});return}
    if(typeof d.topic==='string')fire(d.topic,{peer:x.peer,data:d.data})});
   x.on('close',()=>{conns.delete(x.peer);if(info.delete(x.peer))notify({joined:[],left:[x.peer]});if(!isHost&&api.onLost)api.onLost()});
   x.on('error',()=>{})};
  P.on('open',id=>{api.id=id;if(isHost){done=true;res(api)}else wire(P.connect(PFX+c,{serialization:'json'}))});
  P.on('connection',x=>{if(!isHost||conns.size>=7){x.on('open',()=>x.close());return}wire(x)});
  P.on('disconnected',()=>{try{P.reconnect()}catch(e){}});
  P.on('error',e=>{if(!done){done=true;try{P.destroy()}catch(_){}rej(e)}});
  setTimeout(()=>{if(!done){done=true;try{P.destroy()}catch(_){}rej({type:'timeout'})}},15000);
 })},
 failText(e){return e?.type==='peer-unavailable'?'لا توجد غرفة بهذا الرمز':'تعذّر الاتصال بالغرفة، حاول مجددًا'},
 retryHost(e){return e?.type==='unavailable-id'}};
function netBoot(){if(document.readyState==='complete')netReady();else addEventListener('load',netReady)}
