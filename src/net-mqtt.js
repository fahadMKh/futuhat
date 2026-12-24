/* ---------- network adapter: MQTT relay over secure WebSocket ----------
   Every player keeps one ordinary connection to a public relay (no WebRTC, no direct
   device-to-device link), so it works on any Wi-Fi, mobile data or strict network.
   The first letter of the room code says which relay the room lives on. */
const BROKERS={h:'wss://broker.hivemq.com:8884/mqtt',e:'wss://broker.emqx.io:8084/mqtt',m:'wss://test.mosquitto.org:8081/mqtt'};
const NET={codeLen:5,share:'أرسل رابط اللعبة والرمز لأصدقائك ليدخلوه من «لعب جماعي».',
 ready(){return!!window.mqtt},
 unavailable:'تعذّر تحميل مكتبة اللعب الجماعي — تحقق من الاتصال بالإنترنت. اللعب الفردي متاح.',
 brokers:BROKERS,
 connect(url,id,will){return new Promise((res,rej)=>{let done=false;
  const cl=window.mqtt.connect(url,{clientId:'fx'+id,clean:true,connectTimeout:7000,reconnectPeriod:2000,keepalive:20,will});
  const fail=e=>{if(done)return;done=true;try{cl.end(true)}catch(_){}rej(e||{type:'network'})};
  cl.once('connect',()=>{if(done)return;done=true;res(cl)});cl.once('error',fail);setTimeout(()=>fail({type:'timeout'}),8000)})},
 open(isHost,c){return new Promise(async(res,rej)=>{
  if(!window.mqtt){rej({type:'nolib'});return}
  const id=Math.random().toString(36).slice(2,10),subs={},peerSubs=[],info=new Map(),seen=new Map();
  const letters=isHost?Object.keys(NET.brokers):[c[0]];let cl=null,code=c,base='';
  for(const L of letters){if(!NET.brokers[L])continue;const cc=isHost?L+c.slice(1):c,b='futuhat/v3/'+cc+'/';
   try{cl=await NET.connect(NET.brokers[L],id,{topic:b+(isHost?'c':'h'),payload:JSON.stringify({from:id,t:isHost?'gone':'bye'}),qos:0,retain:false});code=cc;base=b;break}catch(e){cl=null}}
  if(!cl){rej({type:'network'});return}
  const pub=(to,o)=>{try{cl.publish(base+to,JSON.stringify(o),{qos:0})}catch(e){}};
  const fire=(t,m)=>(subs[t]||[]).forEach(f=>{try{f(m)}catch(e){console.error(e)}});
  const notify=c=>peerSubs.forEach(f=>{try{f(c)}catch(e){console.error(e)}});
  let host=null,mine={},hb=null,done=false,lost=false;
  const api={id,code,
   emit(topic,data){pub(isHost?'c':'h',{from:id,topic,data})},
   on(t,f){(subs[t]=subs[t]||[]).push(f)},
   onPeers(f){peerSubs.push(f)},
   peers(){return[...info.keys()].map(k=>({peer:k,info:info.get(k)}))},
   setInfo(i){mine=i||{};if(!isHost&&host)pub('h',{from:id,t:'hi',info:mine})},
   leave(){done=true;clearInterval(hb);pub(isHost?'c':'h',{from:id,t:isHost?'gone':'bye'});setTimeout(()=>{try{cl.end()}catch(e){}},150)},
   onLost:null};
  cl.on('message',(topic,buf)=>{let d;try{d=JSON.parse(String(buf))}catch(e){return}if(!d||typeof d!=='object'||d.from===id)return;if(d.to&&d.to!==id)return;
   if(isHost){const f=String(d.from||'');if(!f)return;
    if(d.t==='find'){pub('c',{from:id,t:'here',to:f});return}
    if(d.t==='hi'){seen.set(f,Date.now());const isNew=!info.has(f),ni=d.info&&typeof d.info==='object'?d.info:{},same=!isNew&&JSON.stringify(info.get(f))===JSON.stringify(ni);info.set(f,ni);if(!same)notify(isNew?{joined:[f],left:[]}:{joined:[],left:[],updated:[f]});return}
    if(d.t==='bye'){seen.delete(f);if(info.delete(f))notify({joined:[],left:[f]});return}
    if(info.has(f))seen.set(f,Date.now());
    if(typeof d.topic==='string')fire(d.topic,{peer:f,data:d.data});return}
   if(!host){if(d.t==='here'||d.topic==='lobby'){host=d.from;pub('h',{from:id,t:'hi',info:mine});if(!done){done=true;res(api)}}else return}
   if(d.from!==host)return;
   if(d.t==='gone'){if(!lost&&api.onLost){lost=true;api.onLost()}return}
   if(typeof d.topic==='string')fire(d.topic,{peer:d.from,data:d.data})});
  cl.on('connect',()=>{cl.subscribe(base+(isHost?'h':'c'),{qos:0});if(!isHost&&host)pub('h',{from:id,t:'hi',info:mine})});
  cl.subscribe(base+(isHost?'h':'c'),{qos:0},err=>{
   if(isHost){done=true;res(api);
    hb=setInterval(()=>{const now=Date.now();for(const [f,t] of seen)if(now-t>12000){seen.delete(f);if(info.delete(f))notify({joined:[],left:[f]})}},3000)}
   else{let tries=0;const ask=()=>{if(done)return;if(++tries>8){done=true;try{cl.end(true)}catch(e){}rej({type:'peer-unavailable'});return}pub('h',{from:id,t:'find'});setTimeout(ask,1000)};ask();
    hb=setInterval(()=>{if(host)pub('h',{from:id,t:'hi',info:mine})},4000)}});
 })},
 failText(e){return e?.type==='peer-unavailable'?'لا توجد غرفة بهذا الرمز — تأكد منه وأن المضيف ما زال في الغرفة':e?.type==='network'?'تعذّر الوصول لخادم اللعب الجماعي — تحقق من الإنترنت وحاول مجددًا':'تعذّر الاتصال بالغرفة، حاول مجددًا'},
 retryHost(){return false}};
function netBoot(){if(document.readyState==='complete')netReady();else addEventListener('load',netReady)}
