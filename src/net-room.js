/* ---------- network adapter: Claude artifact room ---------- */
let ROOM=null,roomTried=false;
const NET={codeLen:4,share:'شارك هذه الصفحة مع أصدقائك بصلاحية «مساهم»، وأرسل لهم الرمز.',
 ready(){return!!ROOM},
 unavailable:'اللعب الجماعي يعمل عند فتح الصفحة من claude.ai وأنت مسجّل الدخول. اللعب الفردي متاح دائمًا.',
 async open(isHost,c){
  if(!ROOM)throw{type:'nolib'};
  const nr=await ROOM.join('fx-'+c);
  const peerSubs=[],me=()=>nr.peers().find(p=>p.sameTab);
  const api={id:null,
   emit(topic,data){nr.emit(topic,data).catch(e=>{if(e?.code==='not_permitted')toast('صلاحيتك على الصفحة «مشاهد» فقط — اطلب صلاحية «مساهم»')})},
   on(topic,f){nr.on(topic,m=>{if(!m.sameTab)f({peer:m.peer,data:m.data})},()=>{})},
   onPeers(f){peerSubs.push(f)},
   peers(){return nr.peers().filter(p=>!p.sameTab&&p.kind==='viewer').map(p=>({peer:p.peer,info:p.presence?.info||{}}))},
   setInfo(i){nr.presence({info:i||{}}).catch(()=>{})},
   leave(){nr.leave().catch(()=>{})},
   onLost:null};
  nr.onPeers(ch=>{const m=me();if(m)api.id=m.peer;const f=a=>a.filter(p=>!p.sameTab&&p.kind==='viewer').map(p=>p.peer);
   const c={joined:f(ch.joined),left:f(ch.left),updated:f(ch.updated)};if(c.joined.length||c.left.length||c.updated.length)peerSubs.forEach(g=>{try{g(c)}catch(e){console.error(e)}})},()=>{});
  for(let i=0;i<40&&!api.id;i++){const m=me();if(m){api.id=m.peer;break}await new Promise(r=>setTimeout(r,100))}
  return api},
 failText(){return'تعذّر دخول الغرفة، حاول مجددًا'},
 retryHost(){return false}};
function netBoot(){(async()=>{try{ROOM=await window.claude?.use?.('room')}catch(e){ROOM=null}roomTried=true;netReady()})()}
