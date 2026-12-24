/* ---------- multiplayer: host runs the battle, clients render it ---------- */
let NETAPI=null,hostPeer=null,lastLobby=0,order0=[],code='',phase='wait',lobbyPl=[];
function netReady(){const ok=NET.ready();$('bHost').disabled=!ok;$('bJoin').disabled=!ok;$('cd').maxLength=NET.codeLen;$('cd').placeholder='رمز الغرفة ('+NET.codeLen+' أحرف)';
 $('rnote').textContent=ok?'أنشئ غرفة وأرسل رمزها لأصدقائك، أو أدخل رمز غرفة صديقك.':(typeof roomTried!=='undefined'&&!roomTried)?'جارٍ تجهيز اللعب الجماعي…':NET.unavailable;rejoinBtn()}
const mkCode=()=>{const ch='abcdefghjkmnpqrstuvwxyz23456789';let c='';for(let i=0;i<NET.codeLen;i++)c+=ch[Math.floor(Math.random()*ch.length)];return c};
function busy(on){$('bHost').disabled=on;$('bJoin').disabled=on;if(on)$('rnote').textContent='جارٍ الاتصال…'}
function rejoinBtn(){const l=store.get('fx-last',null),b=$('bRejoin');if(l&&Date.now()-l.at<30*60e3&&l.code&&l.code.length===NET.codeLen&&NET.ready()){b.hidden=false;b.textContent='العودة للغرفة '+l.code.toUpperCase();b.onclick=()=>joinRoom(l.code)}else b.hidden=true}
$('bHost').onclick=async()=>{busy(true);let c,ok=false,err;
 for(let i=0;i<3&&!ok;i++){c=mkCode();try{NETAPI=await NET.open(true,c);ok=true}catch(e){err=e;if(!NET.retryHost(e))break}}
 busy(false);netReady();if(!ok){toast('تعذّر إنشاء الغرفة، حاول مجددًا');return}
 if(NETAPI.code)c=NETAPI.code;code=c;$('lcode').textContent=c.toUpperCase();$('lshare').textContent=NET.share;mode='host';phase='wait';order0=[];S=null;me=-1;
 NETAPI.setInfo(myInfo());NETAPI.onPeers(hostPeers);NETAPI.on('mv',onMove);NETAPI.on('pw',onPower);NETAPI.on('ch',onChat);
 $('hostOpts').hidden=false;$('bStart').hidden=false;$('lwait').textContent='';
 hostRoster();show('pLobby');demoBg()};
$('bJoin').onclick=()=>{const c=$('cd').value.toLowerCase().replace(/[^a-z0-9]/g,'');if(c.length!==NET.codeLen){toast('الرمز '+NET.codeLen+' أحرف');return}joinRoom(c)};
async function joinRoom(c){busy(true);try{NETAPI=await NET.open(false,c)}catch(e){busy(false);netReady();show('pMulti');toast(NET.failText(e));return}
 busy(false);netReady();code=c;store.set('fx-last',{code:c,at:Date.now()});$('lcode').textContent=c.toUpperCase();$('lshare').textContent='';
 mode='client';hostPeer=null;V=null;curSeed=0;me=-1;lastLobby=performance.now();
 NETAPI.onLost=()=>{if(NETAPI){toast('انقطع الاتصال بالمضيف');leaveRoom(true)}};
 NETAPI.setInfo(myInfo());
 $('hostOpts').hidden=true;$('bStart').hidden=true;$('lwait').textContent='جارٍ الاتصال بالمضيف…';$('plist').textContent='';
 NETAPI.on('lobby',onLobby);NETAPI.on('st',onState);NETAPI.on('chs',m=>{if(m.peer===hostPeer&&m.data)showBubble(m.data.s|0,m.data.i|0)});show('pLobby')}
function demoBg(){if(!S){const m=mode;mode='demo';demo();mode=m;me=-1;S.players.forEach(p=>p.bot=true);ui()}}
function leaveRoom(lost){const r=NETAPI;NETAPI=null;hostPeer=null;V=null;try{r?.leave()}catch(e){}if(!lost)store.set('fx-last',null);demo();show('pMain');rejoinBtn()}

/* host */
function hostRoster(){if(!NETAPI)return[];const ps=NETAPI.peers();
 for(const p of ps)if(!order0.includes(p.peer))order0.push(p.peer);order0=order0.filter(id=>ps.some(p=>p.peer===id));
 lobbyPl=[{...myInfo(),name:nameOr(),peer:NETAPI.id||'host',bot:false},...order0.slice(0,5).map(id=>{const p=ps.find(q=>q.peer===id),i=p?.info||{};return{name:clean(i.name)||'لاعب',peer:id,tok:String(i.tok||''),col:Number.isInteger(i.col)?i.col:null,shape:SHAPES.includes(i.shape)?i.shape:'circle',bot:false}})];
 const hb=$('hb'),maxB=Math.max(0,6-lobbyPl.length);[...hb.options].forEach(o=>o.disabled=+o.value>maxB);if(+hb.value>maxB)hb.value=String(maxB);
 const T=+$('hTeams').value,n=lobbyPl.length+ +hb.value;$('bStart').disabled=n<2||(T&&n<T);
 renderList(previewPl());return lobbyPl}
function previewPl(){const n=+$('hb').value,d=+$('hDiff').value,T=+$('hTeams').value;return assignCols(teamUp([...lobbyPl.map(p=>({...p})),...Array.from({length:n},()=>({name:'بوت',bot:true,diff:d,shape:'circle',col:null}))],T))}
for(const id of['hb','hDiff','hTeams','hMap'])$(id).onchange=()=>{hostRoster();emitLobby()};
function hostPeers(c){if(phase==='wait'){hostRoster();emitLobby();return}if(!S)return;
 for(const id of c.left||[]){const i=S.players.findIndex(p=>p.peer===id&&!p.bot);if(i>=0){Object.assign(S.players[i],{bot:true,away:true,diff:1});toast(clean(S.players[i].name)+' انقطع — بوت يكمل عنه حتى يعود')}}
 for(const id of [...(c.joined||[]),...(c.updated||[])]){const p=NETAPI.peers().find(q=>q.peer===id),tok=String(p?.info?.tok||'');if(!tok)continue;
  const i=S.players.findIndex(q=>q.tok===tok&&q.peer!==id&&q.peer!==(NETAPI.id||'host')&&(q.away||!q.bot));if(i>=0){Object.assign(S.players[i],{bot:false,away:false,peer:id});toast(clean(S.players[i].name)+' عاد للمعركة')}}
 emitLobby()}
function hostStart(){if(!NETAPI)return;hostRoster();const pl=previewPl();
 const cfg={map:$('hMap').value,seed:rand(),types:true,powers:true,teams:+$('hTeams').value,players:pl};
 phase='play';me=0;newGame(cfg);me=S.players.findIndex(p=>p.peer===(NETAPI.id||'host'));legend();emitLobby();show(null)}
$('bStart').onclick=hostStart;
function emitLobby(){if(!NETAPI||mode!=='host')return;const pl=(phase==='play'&&S?S.players:previewPl()).map(p=>[clean(p.name),p.bot?1:0,p.peer||'',p.team|0,p.col|0,p.shape||'circle',p.diff|0]);
 const c=phase==='play'&&S?S.cfg:{map:$('hMap').value,teams:+$('hTeams').value,types:true,powers:true};
 NETAPI.emit('lobby',{ph:phase,seed:phase==='play'?curSeed:0,cfg:{map:c.map,teams:c.teams|0,types:!!c.types,powers:!!c.powers},pl,opt:{b:+$('hb').value,d:+$('hDiff').value}})}
setInterval(()=>{if(mode==='host'&&NETAPI){if(phase==='wait')hostRoster();emitLobby()}},1200);
function emitState(){if(!NETAPI||!S)return;const a=[],T=S.time;for(const x of S.arm.slice(0,110))a.push(x.f,x.t,x.o,x.n,Math.round(x.p*1000),x.sp>1?1:0);
 NETAPI.emit('st',{r:S.regs.flatMap(r=>[r.o,Math.floor(r.t),(r.fz>T?1:0)|(r.sh>T?2:0)]),a,e:S.players.map(p=>Math.floor(p.en)),b:S.players.map(p=>p.bst>T?Math.ceil((p.bst-T)*10):0),tm:Math.round(T*10),w:S.win})}
const slotOf=peer=>S?S.players.findIndex(p=>p.peer&&p.peer===peer&&!p.bot):-1;
function onMove(m){if(!S||phase!=='play'||S.win!==-1)return;const slot=slotOf(m.peer);if(slot<0)return;
 const d=m.data||{},n=S.regs.length,ok=x=>Number.isInteger(x)&&x>=0&&x<n,r=[1,.5,.25].includes(d.r)?d.r:1;if(!Array.isArray(d.f)||d.f.length>n||!ok(d.t))return;
 for(const f of d.f)if(ok(f))send(slot,f,d.t,r)}
function onPower(m){if(!S||phase!=='play')return;const slot=slotOf(m.peer),d=m.data||{};if(slot<0||!COST[d.k])return;if(d.k!=='bst'&&!(Number.isInteger(d.t)&&d.t>=0&&d.t<S.regs.length))return;usePower(slot,d.k,d.t)}
function onChat(m){if(!S)return;const slot=slotOf(m.peer),i=m.data?.i;if(slot<0||!Number.isInteger(i))return;say(slot,i)}

/* client */
function renderList(pl){const L=$('plist');L.textContent='';const T=pl.some(p=>p.team);pl.forEach((p,i)=>{const li=document.createElement('li'),b=document.createElement('b'),em=document.createElement('em');b.style.background=PAL[p.col]||PAL[i];
 li.append(b,(p.bot?'بوت '+['سهل','متوسط','صعب'][p.diff|0]:clean(p.name)||'لاعب')+(NETAPI&&p.peer===NETAPI.id?' (أنت)':'')+(i===0&&!p.bot?' · المضيف':''));em.textContent=T||+$('hTeams').value?'فريق '+((p.team|0)+1):'';li.append(em);L.append(li)})}
function onLobby(m){if(hostPeer&&m.peer!==hostPeer)return;const d=m.data;if(!d||!Array.isArray(d.pl)||!d.cfg)return;hostPeer=m.peer;lastLobby=performance.now();
 const pl=d.pl.slice(0,6).map(x=>({name:clean(x[0]),bot:!!x[1],peer:String(x[2]||''),team:x[3]|0,col:Math.min(PAL.length-1,Math.max(0,x[4]|0)),shape:SHAPES.includes(x[5])?x[5]:'circle',diff:x[6]|0,en:0,bst:0}));
 const cfg={map:MAPN[d.cfg.map]?d.cfg.map:'island',teams:d.cfg.teams|0,types:!!d.cfg.types,powers:!!d.cfg.powers};
 if(d.ph==='wait'){V=null;curSeed=0;renderList(pl);$('lwait').textContent='الخريطة: '+MAPN[cfg.map]+' · النمط: '+['الكل ضد الكل','','فريقان','ثلاثة فرق'][cfg.teams]+' — بانتظار المضيف ليبدأ…';if($('ov').hidden||$('pLobby').hidden)show('pLobby');return}
 if(d.ph==='play'&&Number.isInteger(d.seed)&&(d.seed!==curSeed||!V)){curSeed=d.seed;map=makeMap(cfg.map,d.seed,cfg.types);view=null;starts(pl.length);
  V={cfg,players:pl,regs:map.regs.map(g=>({o:-1,t:0,k:g.k,fz:0,sh:0})),arm:[],win:-1,got:false,time:0};
  me=pl.findIndex(p=>p.peer===NETAPI.id&&!p.bot);resetRound();legend();if(me<0)toast('المعركة بدأت قبل دخولك — أنت مشاهد');show(null)}
 else if(V){const was=me;V.players=pl.map((p,i)=>({...p,en:V.players[i]?.en||0,bst:V.players[i]?.bst||0}));me=pl.findIndex(p=>p.peer===NETAPI.id&&!p.bot);if(was!==me)legend()}}
function onState(m){if(m.peer!==hostPeer||!V)return;const d=m.data;if(!d||!Array.isArray(d.r)||!Array.isArray(d.a))return;lastLobby=Math.max(lastLobby,performance.now()-6000);
 const n=map.regs.length;V.time=(d.tm|0)/10;const T=V.time;
 for(let i=0;i<n;i++){const f=d.r[3*i+2]|0;V.regs[i]={o:d.r[3*i]|0,t:d.r[3*i+1]|0,k:map.regs[i].k,fz:f&1?T+.6:0,sh:f&2?T+.6:0}}
 const now=performance.now(),arm=[];for(let i=0;i+5<d.a.length;i+=6){const f=d.a[i]|0,t=d.a[i+1]|0;if(f<0||f>=n||t<0||t>=n)continue;arm.push({f,t,o:d.a[i+2]|0,n:d.a[i+3]|0,p0:(d.a[i+4]|0)/1000,rt:now,sp:d.a[i+5]?1.7:1})}
 V.arm=arm;if(Array.isArray(d.e))V.players.forEach((p,i)=>{p.en=d.e[i]|0;p.bst=(d.b?.[i]|0)?T+(d.b[i]|0)/10:0});V.got=true;if(Number.isInteger(d.w))V.win=d.w}
