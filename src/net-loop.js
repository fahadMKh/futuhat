/* test-only adapter: two tabs in one browser via BroadcastChannel, same semantics as PeerJS (client<->host only) */
const NET={codeLen:5,share:'(اختبار)',ready(){return true},unavailable:'',
 open(isHost,c){return new Promise(res=>{const bc=new BroadcastChannel('fx-'+c),id=(isHost?'H':'C')+Math.random().toString(36).slice(2,7);
  const subs={},peerSubs=[],info=new Map();let mine={},host=null;
  const api={id,emit(topic,data){bc.postMessage({from:id,to:isHost?'*':host,topic,data})},on(t,f){(subs[t]=subs[t]||[]).push(f)},onPeers(f){peerSubs.push(f)},
   peers(){return[...info.keys()].map(k=>({peer:k,info:info.get(k)}))},setInfo(i){mine=i;if(!isHost&&host)bc.postMessage({from:id,to:host,t:'hi',info:mine})},leave(){bc.postMessage({from:id,t:'bye'});bc.close()},onLost:null};
  bc.onmessage=e=>{const d=e.data;if(d.to&&d.to!=='*'&&d.to!==id)return;
   if(isHost){if(d.t==='find'){bc.postMessage({from:id,to:d.from,t:'here'});return}if(d.t==='hi'){const n=!info.has(d.from);info.set(d.from,d.info||{});peerSubs.forEach(f=>f(n?{joined:[d.from],left:[]}:{joined:[],left:[],updated:[d.from]}));return}
    if(d.t==='bye'){if(info.delete(d.from))peerSubs.forEach(f=>f({joined:[],left:[d.from]}));return}}
   else{if(d.t==='here'&&!host){host=d.from;bc.postMessage({from:id,to:host,t:'hi',info:mine});res(api);return}if(d.from!==host)return}
   if(d.topic)(subs[d.topic]||[]).forEach(f=>f({peer:d.from,data:d.data}))};
  if(isHost)res(api);else bc.postMessage({from:id,t:'find'})})},
 failText(){return'x'},retryHost(){return false}};
function netBoot(){netReady()}
addEventListener('beforeunload',()=>{});
window.__fx={get R(){return cur()},get map(){return map},get me(){return me},view:()=>getView(),dpr:()=>dpr,get mode(){return mode},cheat(){S.regs.forEach(r=>{r.o=me;r.t=10});S.arm=[]},slow(){S.time+=500}};
