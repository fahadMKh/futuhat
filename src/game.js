/* ================= فتوحات — core ================= */
const SPEED=125,ISLAND_W=640,ISLAND_H=1150,LAND=18;
const PAL=['#2f7cf6','#e63946','#f4b400','#1fae6b','#a066f0','#ff7a1a','#17c3d6','#ff5fa8','#eef2f3','#2f3440'];
const PALN=['أزرق','أحمر','أصفر','أخضر','بنفسجي','برتقالي','سماوي','وردي','أبيض','فحمي'];
const SHAPES=['circle','square','diamond','star','shield','crown'],SHAPEN=['دائرة','مربع','معيّن','نجمة','درع','تاج'];
const TYPEN=['','قلعة','مدينة','ميناء'];
const COST={frz:50,shd:35,bst:60},DUR={frz:8,shd:6,bst:10};
const EMOTES=['هجوم!','ساعدني','ههههه','أحسنت','تحالف؟','وداعًا'];
const MAPN={island:'جزيرة عشوائية',ksa:'مناطق المملكة',gulf:'الخليج العربي',world:'العالم'};
const $=id=>document.getElementById(id);
const cv=$('cv');let ctx=cv.getContext('2d');
const clean=s=>String(s??'').replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,14);
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rand=()=>Math.floor(Math.random()*1e9);

/* ---------- maps ---------- */
function clip(poly,a,b){const dx=b.x-a.x,dy=b.y-a.y,mx=(a.x+b.x)/2,my=(a.y+b.y)/2,f=p=>(p.x-mx)*dx+(p.y-my)*dy,out=[];
 for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],fp=f(p),fq=f(q);if(fp<=0)out.push(p);if((fp<=0)!==(fq<=0)){const t=fp/(fp-fq);out.push({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t})}}return out}
function makeMap(id,seed,types){
 const r=rng(seed);let regs;
 if(id==='island'||!MAPS[id]){
  const W=ISLAND_W,H=ISLAND_H,pts=[];let n=0;
  while(pts.length<60&&n++<6000){const p={x:15+r()*(W-30),y:15+r()*(H-30)};if(pts.every(q=>(q.x-p.x)**2+(q.y-p.y)**2>98*98))pts.push(p)}
  const ph=[0,0,0,0].map(()=>r()*6.28);
  for(const p of pts){const nx=(p.x-W/2)/(W*.47),ny=(p.y-H/2)/(H*.47);p.m=Math.hypot(nx,ny)+.2*Math.sin(nx*3+ph[0])*Math.cos(ny*2.6+ph[1])+.13*Math.sin(ny*4.2+ph[2]+nx*2)}
  const land=[...pts].sort((a,b)=>a.m-b.m).slice(0,LAND);
  regs=land.map(a=>{let poly=[{x:0,y:0},{x:W,y:0},{x:W,y:H},{x:0,y:H}];for(const b of pts)if(b!==a)poly=clip(poly,a,b);
   let cx=0,cy=0,ar=0;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],c=p.x*q.y-q.x*p.y;ar+=c;cx+=(p.x+q.x)*c;cy+=(p.y+q.y)*c}
   return{polys:[poly.map(p=>[p.x,p.y])],ax:cx/(3*ar),ay:cy/(3*ar),name:''}});
 }else regs=MAPS[id].regs.map(g=>({polys:g.p,ax:g.l[0],ay:g.l[1],name:g.n}));
 for(const g of regs){g.x=g.ax;g.y=g.ay;const path=new Path2D();for(const ring of g.polys){ring.forEach((p,i)=>i?path.lineTo(p[0],p[1]):path.moveTo(p[0],p[1]));path.closePath()}g.path=path;g.shade=r()}
 if(id!=='island'){const md=78;for(let it=0;it<160;it++){for(let i=0;i<regs.length;i++)for(let j=i+1;j<regs.length;j++){const a=regs[i],b=regs[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;if(d<md){const k=(md-d)/2/d;a.x-=dx*k;a.y-=dy*k;b.x+=dx*k;b.y+=dy*k}}
  for(const g of regs){g.x+=(g.ax-g.x)*.04;g.y+=(g.ay-g.y)*.04}}}
 const tr=rng(seed^0x77);for(const g of regs){const v=tr();g.k=!types?0:v<.14?1:v<.28?2:v<.38?3:0}
 const D=regs.map(a=>regs.map(b=>Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))));
 const xs=regs.flatMap(g=>[...g.polys.flatMap(p=>p.map(q=>q[0])),g.x-50,g.x+50]),ys=regs.flatMap(g=>[...g.polys.flatMap(p=>p.map(q=>q[1])),g.y-50,g.y+60]);
 return{id,regs,D,real:id!=='island',bb:{x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)}}
}

/* ---------- simulation ---------- */
let map=null,S=null,V=null,mode='demo',me=-1,curSeed=0,endShown=false,outShown=false;
function ally(a,b){if(a===b)return true;const R=cur();if(!R||a<0||b<0)return false;return R.cfg.teams?R.players[a]?.team===R.players[b]?.team:false}
function pcol(o){const R=cur();return o<0?'#9c8b62':PAL[R?.players[o]?.col??o]||'#888'}
function newGame(cfg){
 curSeed=cfg.seed;map=makeMap(cfg.map,cfg.seed,cfg.types);view=null;const r=rng(cfg.seed^0x5bd1);
 const pl=cfg.players.map((p,i)=>({...p,team:cfg.teams?p.team:i,en:cfg.powers?30:0,bst:0}));
 S={cfg,players:pl,regs:map.regs.map(g=>({o:-1,t:4+Math.floor(r()*14),k:g.k,fz:0,sh:0})),arm:[],win:-1,time:0};
 const st=starts(pl.length);
 st.forEach((k,i)=>{S.regs[k]={o:i,t:pl[i].bot&&cfg.botStart?cfg.botStart:22,k:0,fz:0,sh:0}});
 resetRound();legend();
}
function resetRound(){endShown=false;outShown=false;sel=[];tapSel=-1;drag=null;pmode=null;resetFx();myStats={cap:0,big:0,pw:0};hint('')}
function starts(n){const c={x:(map.bb.x0+map.bb.x1)/2,y:(map.bb.y0+map.bb.y1)/2},st=[];
 st.push(map.regs.reduce((b,x,i)=>Math.hypot(x.x-c.x,x.y-c.y)>Math.hypot(map.regs[b].x-c.x,map.regs[b].y-c.y)?i:b,0));
 while(st.length<n){let best=-1,bd=-1;map.regs.forEach((x,i)=>{if(st.includes(i))return;const d=Math.min(...st.map(s=>map.D[s][i]));if(d>bd){bd=d;best=i}});st.push(best)}
 for(const k of st)map.regs[k].k=0;return st}
function canSend(R,i,slot){const r=R.regs[i];return r&&r.o===slot&&!(r.fz>R.time)&&r.t>=1}
function send(slot,f,t,ratio){const R=S.regs[f];if(!S.regs[t]||f===t||!canSend(S,f,slot))return 0;let n=Math.floor(R.t*(ratio||1));if(n<1)n=1;if(n>R.t)n=Math.floor(R.t);if(n<1)return 0;R.t-=n;S.arm.push({f,t,o:slot,n,p:0,sp:R.k===3?1.7:1});return n}
function usePower(slot,k,t){const P=S.players[slot];if(!S.cfg.powers||!P||!COST[k]||P.en<COST[k]||S.win!==-1)return false;
 if(k==='bst'){P.bst=S.time+DUR.bst}
 else{const r=S.regs[t];if(!r)return false;
  if(k==='frz'){if(r.o===slot||(r.o>=0&&ally(slot,r.o))||r.fz>S.time)return false;r.fz=S.time+DUR.frz}
  if(k==='shd'){if(r.o<0||!ally(slot,r.o)||r.sh>S.time)return false;r.sh=S.time+DUR.shd}}
 P.en-=COST[k];return true}
function capOf(k){return k===1?120:k===2?100:80}
function step(dt){
 if(!S)return;S.time+=dt;const T=S.time;
 for(const P of S.players)if(S.cfg.powers)P.en=Math.min(100,P.en+dt*(P.bot&&P.diff===0?3:5));
 for(const r of S.regs)if(r.o>=0&&!(r.fz>T)){const P=S.players[r.o],rate=(r.k===2?2:1)*(P&&P.bst>T?2:1),cap=capOf(r.k);if(r.t<cap)r.t=Math.min(cap,r.t+rate*dt);else r.t=Math.max(cap,r.t-dt)}
 const keep=[];for(const a of S.arm){a.p+=SPEED*a.sp*dt/map.D[a.f][a.t];if(a.p<1){keep.push(a);continue}arrive(a)}S.arm=keep;
 if(S.win===-1){
  S.players.forEach((p,i)=>{if(!p.bot)return;p.cd=(p.cd??1+Math.random()*2)-dt;if(p.cd>0)return;const d=p.diff??1;p.cd=(mode==='demo'?.8:[2.4,1.3,.8][d])+Math.random()*[1.8,1.7,.8][d];bot(i)});
  const teams=new Set();S.players.forEach((p,i)=>{if(S.regs.some(r=>r.o===i)||S.arm.some(a=>a.o===i))teams.add(p.team)});
  if(teams.size<=1)S.win=teams.size?[...teams][0]:-2;
 }
}
function arrive(a){const r=S.regs[a.t],T=S.time;
 if(r.o===a.o||(r.o>=0&&ally(a.o,r.o))){r.t+=a.n;return}
 if(r.o>=0&&r.sh>T)return;
 const m=r.k===1?2:1,def=r.t*m;
 if(a.n>def){const prevO=r.o;r.o=a.o;r.t=a.n-def;r.fz=0;r.sh=0;
  const P=S.players[a.o];if(P?.bot&&prevO>=0&&!S.players[prevO]?.bot&&Math.random()<.12)say(a.o,2);
  if(prevO>=0&&S.players[prevO]?.bot&&!P?.bot&&Math.random()<.05)say(prevO,1)}
 else r.t=(def-a.n)/m}
function incoming(i,slot){return S.arm.filter(a=>a.t===i&&!ally(a.o,slot)).reduce((x,a)=>x+a.n,0)}
function bot(i){
 const P=S.players[i],d=P.diff??1,T=S.time;
 const mine=S.regs.map((r,k)=>[r,k]).filter(([r])=>r.o===i&&!(r.fz>T)).sort((a,b)=>b[0].t-a[0].t);if(!mine.length)return;
 if(S.cfg.powers&&d>=1){
  const threat=mine.find(([r,k])=>!(r.sh>T)&&incoming(k,i)>r.t*(r.k===1?2:1));
  if(threat&&P.en>=COST.shd&&(d===2||Math.random()<.5)&&usePower(i,'shd',threat[1]))return;
  if(d===2&&P.en>=COST.frz+10){let bt=-1,bv=25;S.regs.forEach((r,k)=>{if(r.o>=0&&!ally(i,r.o)&&r.t>bv&&!(r.fz>T)){bv=r.t;bt=k}});if(bt>=0&&usePower(i,'frz',bt))return}
  if(P.en>=COST.bst&&mine.length>=(d===2?4:6)&&Math.random()<(d===2?.6:.25)&&usePower(i,'bst'))return}
 const ratio=d===0&&Math.random()<.4?.5:1;
 let best=-1,bs=1e9,srcs=null;
 S.regs.forEach((r,k)=>{if(r.o===i||(r.o>=0&&ally(i,r.o))||(r.o>=0&&r.sh>T))return;
  const m=r.k===1?2:1,inc=S.arm.filter(a=>a.t===k&&a.o===i).reduce((x,a)=>x+a.n,0);
  const prod=r.o>=0&&!(r.fz>T)?(r.k===2?2:1):0;
  if(d===2){const by=[...mine].sort((a,b)=>map.D[a[1]][k]-map.D[b[1]][k]);let sum=0,use=[];for(const [mr,mk] of by){if(mr.t<3)continue;use.push(mk);sum+=Math.floor(mr.t);const need=(r.t+prod*map.D[mk][k]/SPEED)*m+3-inc;if(sum>need){const sc=need+map.D[mk][k]/20-(r.o>=0?8:0)+use.length*4-(r.k?6:0);if(sc<bs){bs=sc;best=k;srcs=[...use]}break}if(use.length>=3)break}}
  else{const [sr,s]=mine[0],dd=map.D[s][k],need=(r.t+prod*dd/SPEED)*m+2-inc;if(sr.t*ratio>need){const sc=need+dd/22-(r.o>=0?6:0)+(d===0?Math.random()*40:0);if(sc<bs){bs=sc;best=k;srcs=[s]}}}});
 if(best>=0){if(d===0&&Math.random()<.3)return;for(const s of srcs)send(i,s,best,ratio)}
 else if(mine.length>2&&Math.random()<.35){const w=mine[mine.length-1];if(w[0].t>3)send(i,w[1],mine[0][1],1)}
}
/* one clock: every display frame, or a slow timer when the tab is hidden */
let last=performance.now(),emitAcc=0;
function tick(){const now=performance.now(),dt=Math.min(.25,(now-last)/1000);last=now;
 if(mode!=='client'){step(dt);
  const bg=mode==='demo'||(mode==='host'&&phase==='wait');
  if(mode==='host'&&phase==='play'&&(emitAcc+=dt)>=.12){emitAcc=0;emitState()}
  if(S&&S.win!==-1&&!endShown){endShown=true;if(bg)setTimeout(()=>{if(mode==='demo')demo();else if(mode==='host'&&phase==='wait'){S=null;demoBg()}},2500);else gameOver()}
 }else if(V){if(V.got)V.time+=dt;if(V.win!==-1&&!endShown){endShown=true;gameOver()}
  if(now-lastLobby>12000){toast('انقطع الاتصال بالمضيف');leaveRoom(true)}}
 const R=cur();if(R&&me>=0&&R.win===-1&&!outShown&&(mode!=='client'||V.got)&&!R.regs.some(r=>r.o===me)&&!R.arm.some(a=>a.o===me)){outShown=true;toast('خسرت كل أقاليمك — تابع المعركة');snd('lose')}
 return dt}
setInterval(()=>{if(document.hidden)tick()},100);
function demo(){mode='demo';me=-1;newGame({map:'island',seed:rand(),types:true,powers:false,teams:0,players:[0,1,2,3].map(i=>({name:'بوت',bot:true,diff:1,col:i,shape:'circle'}))});ui()}

/* ---------- view ---------- */
let sel=[],tapSel=-1,drag=null,dragT=-1,moved=false,dpr=1,view=null,pmode=null,ratio=1;
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
function cur(){return mode==='client'?V:S}
function fit(){const r=cv.getBoundingClientRect();dpr=Math.min(3,devicePixelRatio||1);const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;view=null}}
new ResizeObserver(fit).observe(cv);
function getView(){if(view)return view;const b=map.bb,m=20,bw=b.x1-b.x0+2*m,bh=b.y1-b.y0+2*m,top=($('hud').offsetHeight+4)*dpr,bot=(playingUI()?$('ctl').offsetHeight:0)*dpr+8*dpr,pad=8*dpr,vw=cv.width-2*pad,vh=cv.height-top-bot;
 const s0=Math.min(vw/bw,vh/bh),s1=Math.min(vw/bh,vh/bw),rot=!map.real&&s1>s0*1.08,s=rot?s1:s0;
 if(!rot)view={s,rot,m:[s,0,0,s,pad+(vw-bw*s)/2-(b.x0-m)*s,top+(vh-bh*s)/2-(b.y0-m)*s],up:{x:0,y:-1}};
 else view={s,rot,m:[0,s,-s,0,pad+(vw-bh*s)/2+(b.y1+m)*s,top+(vh-bw*s)/2-(b.x0-m)*s],up:{x:-1,y:0}};
 const css=s/dpr;view.BR=Math.max(map.real?24:28,Math.min(42,(map.real?17:20)/css));return view}
function upright(){if(view&&view.rot)ctx.rotate(-Math.PI/2)}
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const shade=(c,f)=>'rgb('+c.map(v=>Math.max(0,Math.min(255,Math.round(f>0?v+(255-v)*f:v*(1+f))))).join(',')+')';
const NEU=[[222,208,170],[209,193,151]];
const colOf=(o,i)=>o<0?NEU[map.regs[i].shade<.5?0:1]:rgb(pcol(o));

/* ---------- sound (synthesized, no files) ---------- */
let AC=null,muted=store.get('fx-mute',false),lastHit=0;
function audio(){if(muted)return null;if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return null}}if(AC.state==='suspended')AC.resume().catch(()=>{});return AC}
function tone(f,d,type,vol,slide,delay){const A=audio();if(!A)return;const t=A.currentTime+(delay||0),o=A.createOscillator(),g=A.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol||.15,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(A.destination);o.start(t);o.stop(t+d+.02)}
function noise(d,vol,fq,delay){const A=audio();if(!A)return;const t=A.currentTime+(delay||0),b=A.createBuffer(1,A.sampleRate*d,A.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*(1-i/x.length);const s=A.createBufferSource(),f=A.createBiquadFilter(),g=A.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=fq||900;g.gain.value=vol||.2;s.connect(f).connect(g).connect(A.destination);s.start(t)}
function snd(k){if(muted)return;const n=performance.now();
 if(k==='send'){noise(.18,.18,1400);tone(320,.12,'triangle',.06,520)}
 else if(k==='hit'){if(n-lastHit<70)return;lastHit=n;noise(.09,.16,500);tone(140,.08,'sine',.08,90)}
 else if(k==='cap'){tone(523,.12,'triangle',.12);tone(659,.12,'triangle',.12,0,.08);tone(784,.22,'triangle',.14,0,.16)}
 else if(k==='capO'){noise(.2,.12,700);tone(300,.18,'square',.04,200)}
 else if(k==='lost'){tone(330,.16,'sawtooth',.07,220);tone(220,.3,'sawtooth',.07,140,.12)}
 else if(k==='frz'){tone(1400,.35,'sine',.07,2400);tone(1800,.3,'sine',.05,3000,.05)}
 else if(k==='shd'){tone(440,.4,'triangle',.08,880)}
 else if(k==='bst'){tone(220,.3,'sawtooth',.06,660);tone(330,.3,'square',.04,990,.05)}
 else if(k==='win'){[523,659,784,1046].forEach((f,i)=>tone(f,.3,'triangle',.14,0,i*.13))}
 else if(k==='lose'){[392,330,262].forEach((f,i)=>tone(f,.35,'sawtooth',.06,0,i*.18))}
 else if(k==='click'){tone(880,.05,'square',.04)}
 else if(k==='chat'){tone(988,.08,'sine',.08);tone(1318,.1,'sine',.08,0,.07)}}
function sndIcon(){$('sndW').toggleAttribute('hidden',muted);$('sndX').toggleAttribute('hidden',!muted)}

/* ---------- effects ---------- */
let fx=[],rip=[],pops=[],conf=[],bubbles=[],shake=0,prev=null,disp=[],bump=[],stat=null,statKey='',waves=[];
function resetFx(){prev=null;fx=[];rip=[];pops=[];conf=[];bubbles=[];shake=0}
function burst(x,y,c,n,sp){if(RM)n=Math.ceil(n/3);for(let i=0;i<n;i++){const a=Math.random()*6.28,v=(.3+Math.random())*sp;fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,d:.7+Math.random()*.7,c,r:3+Math.random()*4})}}
function confetti(){for(let i=0;i<(RM?30:160);i++)conf.push({x:Math.random(),y:-.05-Math.random()*.5,vx:(Math.random()-.5)*.08,vy:.15+Math.random()*.2,a:Math.random()*6,va:(Math.random()-.5)*9,c:PAL[i%8],w:9+Math.random()*8})}
function curCol(i,now){const d=disp[i];if(!d)return[0,0,0];const t=Math.min(1,(now-d.t0)/380),e=1-(1-t)**3;return d.f.map((v,k)=>v+(d.c[k]-v)*e)}
function watch(R,now){
 if(mode==='client'&&!R.got){prev=null;return}
 if(!prev||prev.length!==R.regs.length){prev=R.regs.map(r=>({...r}));disp=R.regs.map((r,i)=>({c:colOf(r.o,i),f:colOf(r.o,i),t0:0}));bump=R.regs.map(()=>0);return}
 const T=R.time,fresh=new Set(R.arm.filter(a=>(a.p0??a.p)<.25).map(a=>a.f));
 R.regs.forEach((r,i)=>{const p=prev[i],g=map.regs[i];
  if(r.o!==p.o){disp[i]={f:curCol(i,now),c:colOf(r.o,i),t0:now};const c=r.o<0?'#ded0aa':pcol(r.o);
   burst(g.x,g.y,c,30,320);burst(g.x,g.y,'#ffffff',12,240);rip.push({x:g.x,y:g.y,c,l:1,R:120});bump[i]=1;
   if(r.o===me&&me>=0){snd('cap');if(mode!=='demo')myStats.cap++}else if(p.o===me&&me>=0){snd('lost');if(!RM)shake=14}else if(mode!=='demo')snd('capO')}
  else if(Math.floor(r.t)<Math.floor(p.t)&&r.t>=1&&!fresh.has(i)){const d=Math.floor(p.t)-Math.floor(r.t);if(d>1||p.o<0){burst(g.x,g.y,'#fff3c4',Math.min(16,5+d),180);bump[i]=Math.max(bump[i],.6);pops.push({x:g.x,y:g.y,j:(Math.random()-.5)*24,s:'−'+d,c:'#ff7b7b',l:1});if(mode!=='demo')snd('hit')}}
  else if(Math.floor(r.t)>Math.floor(p.t)+1){rip.push({x:g.x,y:g.y,c:r.o<0?'#fff':pcol(r.o),l:1,R:60});bump[i]=Math.max(bump[i],.5);pops.push({x:g.x,y:g.y,j:0,s:'+'+(Math.floor(r.t)-Math.floor(p.t)),c:'#a9ffc4',l:1})}
  else if(Math.floor(r.t)===Math.floor(p.t)+1)bump[i]=Math.max(bump[i],.2);
  if((r.fz>T)&&!(p.fz>T)){burst(g.x,g.y,'#bfe8ff',24,200);if(mode!=='demo')snd('frz')}
  if((r.sh>T)&&!(p.sh>T)){rip.push({x:g.x,y:g.y,c:'#ffe58a',l:1,R:70});if(mode!=='demo')snd('shd')}});
 prev=R.regs.map(r=>({...r}));sentFrom.clear();
}
const sentFrom=new Set();
function buildStatic(v){
 const key=curSeed+map.id+':'+cv.width+'x'+cv.height+':'+v.s+v.rot;if(statKey===key&&stat)return;statKey=key;
 stat=document.createElement('canvas');stat.width=cv.width;stat.height=cv.height;const c=stat.getContext('2d');c.setTransform(...v.m);c.lineJoin='round';
 const sw=map.real?.55:1;
 c.save();c.translate(0,18*sw);c.filter='blur('+Math.max(2,Math.round(12*v.s*sw))+'px)';c.fillStyle='#01121699';c.strokeStyle='#01121699';c.lineWidth=24*sw;for(const g of map.regs){c.fill(g.path);c.stroke(g.path)}c.restore();
 c.strokeStyle='#bfe9e244';c.lineWidth=44*sw;for(const g of map.regs)c.stroke(g.path);
 c.strokeStyle='#ffffff38';c.lineWidth=28*sw;for(const g of map.regs)c.stroke(g.path);
 c.strokeStyle='#ecdcaf';c.lineWidth=15*sw;for(const g of map.regs)c.stroke(g.path);
 c.save();c.translate(0,7*sw);c.strokeStyle='#9c834f';c.lineWidth=13*sw;for(const g of map.regs)c.stroke(g.path);c.restore();
 const r=rng(curSeed^77);waves=Array.from({length:70},()=>({x:r(),y:r(),l:.02+r()*.035,p:r()*6.28,s:.4+r()*.6}));
}
function shapePath(sh,x,y,r){ctx.beginPath();
 if(sh==='square'){ctx.rect(x-r*.88,y-r*.88,r*1.76,r*1.76)}
 else if(sh==='diamond'){ctx.moveTo(x,y-r*1.25);ctx.lineTo(x+r*1.05,y);ctx.lineTo(x,y+r*1.25);ctx.lineTo(x-r*1.05,y);ctx.closePath()}
 else if(sh==='star'){for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.55:r*1.3;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}ctx.closePath()}
 else if(sh==='shield'){ctx.moveTo(x-r,y-r);ctx.lineTo(x+r,y-r);ctx.lineTo(x+r,y);ctx.quadraticCurveTo(x+r,y+r*.8,x,y+r*1.3);ctx.quadraticCurveTo(x-r,y+r*.8,x-r,y);ctx.closePath()}
 else if(sh==='crown'){ctx.moveTo(x-r*1.1,y+r*.8);ctx.lineTo(x-r*1.1,y-r*.7);ctx.lineTo(x-r*.5,y-.05*r);ctx.lineTo(x,y-r*1.1);ctx.lineTo(x+r*.5,y-.05*r);ctx.lineTo(x+r*1.1,y-r*.7);ctx.lineTo(x+r*1.1,y+r*.8);ctx.closePath()}
 else ctx.arc(x,y,r,0,7)}
function typeIcon(k,x,y,s){ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.arc(0,0,s,0,7);ctx.fillStyle='#f6efd9';ctx.fill();ctx.lineWidth=s*.16;ctx.strokeStyle='#0b3440';ctx.stroke();ctx.fillStyle='#0b3440';ctx.strokeStyle='#0b3440';const u=s/10;
 if(k===1){ctx.fillRect(-5*u,-2*u,10*u,7*u);for(const dx of[-5,-1,3])ctx.fillRect(dx*u,-5*u,2*u,3*u)}
 else if(k===2){ctx.fillRect(-6*u,-1*u,3.4*u,6*u);ctx.fillRect(-1.7*u,-6*u,3.4*u,11*u);ctx.fillRect(2.6*u,-3*u,3.4*u,8*u)}
 else if(k===3){ctx.lineWidth=1.8*u;ctx.lineCap='round';ctx.beginPath();ctx.arc(0,-4*u,1.6*u,0,7);ctx.moveTo(0,-2.4*u);ctx.lineTo(0,5*u);ctx.moveTo(-3.5*u,-.5*u);ctx.lineTo(3.5*u,-.5*u);ctx.moveTo(-5*u,1.5*u);ctx.quadraticCurveTo(-4*u,5.5*u,0,5.5*u);ctx.quadraticCurveTo(4*u,5.5*u,5*u,1.5*u);ctx.stroke()}
 ctx.restore()}
function draw(){
 requestAnimationFrame(draw);
 if(document.hidden)return;
 const dt=tick();
 const R=cur();if(!map||!R||!cv.width)return;
 const now=performance.now(),ts=now/1000,v=getView(),BR=v.BR,cw=cv.width,ch=cv.height,T=R.time;
 watch(R,now);buildStatic(v);
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cw,ch);ctx.direction='ltr';
 ctx.lineCap='round';ctx.lineWidth=2.4*dpr;
 for(const w of waves){const a=.09+.08*Math.sin(ts*w.s*1.7+w.p),x=w.x*cw+Math.sin(ts*w.s+w.p)*12*dpr,y=w.y*ch,l=w.l*Math.max(cw,ch);ctx.strokeStyle='rgba(200,245,240,'+a.toFixed(3)+')';ctx.beginPath();ctx.moveTo(x-l,y);ctx.quadraticCurveTo(x,y-7*dpr,x+l,y);ctx.stroke()}
 let sx=0,sy=0;if(shake>.3){sx=(Math.random()-.5)*shake;sy=(Math.random()-.5)*shake;shake*=Math.pow(.02,dt)}
 ctx.drawImage(stat,sx*v.s,sy*v.s);
 ctx.setTransform(v.m[0],v.m[1],v.m[2],v.m[3],v.m[4]+sx*v.s,v.m[5]+sy*v.s);
 ctx.lineJoin='round';
 map.regs.forEach((g,i)=>{const r=R.regs[i];if(!r)return;const base=disp[i]&&disp[i].t0&&(now-disp[i].t0)<380?curCol(i,now):colOf(r.o,i);
  const rg=ctx.createRadialGradient(g.ax-30,g.ay-40,10,g.ax,g.ay,150);rg.addColorStop(0,shade(base,.2));rg.addColorStop(1,shade(base,-.14));
  ctx.fillStyle=rg;ctx.fill(g.path);
  ctx.save();ctx.clip(g.path);ctx.translate(0,-3);ctx.strokeStyle='rgba(255,255,255,.4)';ctx.lineWidth=7;ctx.stroke(g.path);ctx.translate(0,7);ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=9;ctx.stroke(g.path);ctx.restore();
  if(r.fz>T){ctx.fillStyle='rgba(190,232,255,.55)';ctx.fill(g.path)}
  const fl=disp[i]&&disp[i].t0?1-(now-disp[i].t0)/500:0;if(fl>0){ctx.fillStyle='rgba(255,255,255,'+(fl*.75).toFixed(3)+')';ctx.fill(g.path)}});
 ctx.strokeStyle='#0b3440';ctx.lineWidth=map.real?1.8:2.6;for(const g of map.regs)ctx.stroke(g.path);
 const pulse=.5+.5*Math.sin(ts*6);
 if(pmode){map.regs.forEach((g,i)=>{if(!validTarget(R,pmode,i))return;ctx.save();ctx.setLineDash([12,9]);ctx.lineDashOffset=-ts*40;ctx.strokeStyle=pmode==='frz'?'#bfe8ff':'#ffe58a';ctx.lineWidth=4+2*pulse;ctx.stroke(g.path);ctx.restore()})}
 const hl=[...sel];if(tapSel>=0)hl.push(tapSel);
 for(const i of hl){ctx.save();ctx.fillStyle='rgba(255,255,255,'+(.14+.12*pulse).toFixed(3)+')';ctx.fill(map.regs[i].path);ctx.strokeStyle='#fff';ctx.lineWidth=5+3*pulse;ctx.shadowColor='#fff';ctx.shadowBlur=(12+14*pulse)*v.s;ctx.stroke(map.regs[i].path);ctx.restore()}
 if(drag&&dragT>=0&&!sel.includes(dragT)){ctx.save();ctx.fillStyle='rgba(255,255,255,.25)';ctx.fill(map.regs[dragT].path);ctx.setLineDash([14,10]);ctx.lineDashOffset=-ts*50;ctx.strokeStyle='#fff';ctx.lineWidth=5;ctx.stroke(map.regs[dragT].path);ctx.restore()}
 if(map.real){ctx.strokeStyle='rgba(6,34,41,.7)';ctx.lineWidth=2;for(const g of map.regs)if(Math.hypot(g.x-g.ax,g.y-g.ay)>BR*.9){ctx.beginPath();ctx.moveTo(g.x,g.y);ctx.lineTo(g.ax,g.ay);ctx.stroke();ctx.beginPath();ctx.arc(g.ax,g.ay,4,0,7);ctx.fillStyle='#062229';ctx.fill()}}
 if(drag){ctx.save();ctx.setLineDash([BR*.25,BR*.2]);ctx.lineDashOffset=-ts*20;ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=BR*.08;map.regs.forEach((g,i)=>{if(!sel.includes(i)&&canSend(R,i,me)){ctx.beginPath();ctx.arc(g.x,g.y,BR*1.12,0,7);ctx.stroke()}});ctx.restore();for(const s of sel){const a=map.regs[s];arrow(a.x,a.y,drag.x,drag.y,ts,BR)}}
 rip=rip.filter(o=>(o.l-=dt*1.6)>0);for(const o of rip){const e=1-o.l;ctx.beginPath();ctx.arc(o.x,o.y,o.R*(1-(1-e)**2)+BR*.8,0,7);ctx.strokeStyle=o.c;ctx.globalAlpha=o.l;ctx.lineWidth=7*o.l+1;ctx.stroke();ctx.globalAlpha=1}
 /* armies */
 const dot=BR*.22;
 for(const a of R.arm){let p=a.p;if(mode==='client')p=Math.min(1,a.p0+SPEED*a.sp*(now-a.rt)/1000/map.D[a.f][a.t]);
  const f=map.regs[a.f],t=map.regs[a.t];if(!f||!t)continue;const dx=t.x-f.x,dy=t.y-f.y,L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L,x=f.x+dx*p,y=f.y+dy*p,c=pcol(a.o),shp=R.players[a.o]?.shape||'circle';
  const tp=Math.max(0,p-80*a.sp/L),tx=f.x+dx*tp,ty=f.y+dy*tp,tg=ctx.createLinearGradient(tx,ty,x,y);tg.addColorStop(0,'rgba(255,255,255,0)');tg.addColorStop(1,c);
  ctx.strokeStyle=tg;ctx.globalAlpha=.6;ctx.lineWidth=dot*1.8;ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(x,y);ctx.stroke();ctx.globalAlpha=1;
  const nd=Math.min(15,1+Math.ceil(a.n/3)),cols=nd>6?3:nd>2?2:1,gap=dot*2.3;
  for(let d=nd-1;d>=0;d--){const row=Math.floor(d/cols),cl=d%cols,side=(cl-(cols-1)/2)*gap,back=row*gap,bob=RM?0:Math.sin(ts*13+d*1.7)*dot*.35;
   const px=x-ux*back-uy*side,py=y-uy*back+ux*side+bob;
   ctx.save();ctx.translate(px,py);upright();shapePath(shp,0,dot*.5,dot);ctx.fillStyle='rgba(0,0,0,.3)';ctx.fill();shapePath(shp,0,0,dot);ctx.fillStyle=c;ctx.fill();ctx.lineWidth=dot*.38;ctx.strokeStyle=a.sp>1?'#bff6ff':'#fff';ctx.stroke();ctx.restore()}
  const U=v.up,bx=x+ux*BR*.6+U.x*BR*.75,by=y+uy*BR*.6+U.y*BR*.75,txt=String(a.n);ctx.save();ctx.translate(bx,by);upright();ctx.font='900 '+Math.round(BR*.62)+'px Cairo,sans-serif';const tw=ctx.measureText(txt).width+BR*.6,th=BR*.9;
  ctx.fillStyle='#071f25f0';rr(-tw/2,-th/2,tw,th,th/2);ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=BR*.1;ctx.stroke();
  ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,0,BR*.04);ctx.restore()}
 const damp=Math.pow(.025,dt);fx=fx.filter(o=>(o.l-=dt/o.d)>0);for(const o of fx){o.x+=o.vx*dt;o.y+=o.vy*dt;o.vx*=damp;o.vy*=damp;ctx.globalAlpha=o.l;ctx.fillStyle=o.c;ctx.beginPath();ctx.arc(o.x,o.y,o.r*o.l+.6,0,7);ctx.fill()}ctx.globalAlpha=1;
 /* badges */
 const bd=Math.pow(.0006,dt);
 map.regs.forEach((g,i)=>{const r=R.regs[i];if(!r)return;bump[i]=(bump[i]||0)*bd;const s=1+bump[i]*.32,rc=r.o<0?'#9c8b62':pcol(r.o),P=R.players[r.o];
  ctx.save();ctx.translate(g.x,g.y);upright();ctx.scale(s,s);
  if(r.sh>T){ctx.beginPath();ctx.arc(0,0,BR*(1.7+.08*pulse),0,7);ctx.fillStyle='rgba(255,229,138,.18)';ctx.fill();ctx.strokeStyle='rgba(255,229,138,'+(.6+.3*pulse).toFixed(2)+')';ctx.lineWidth=BR*.12;ctx.stroke()}
  if(P&&P.bst>T){ctx.beginPath();ctx.arc(0,0,BR*1.38,0,7);ctx.strokeStyle='rgba(255,240,120,'+(.4+.4*pulse).toFixed(2)+')';ctx.lineWidth=BR*.14;ctx.setLineDash([BR*.3,BR*.2]);ctx.lineDashOffset=-ts*30;ctx.stroke();ctx.setLineDash([])}
  ctx.beginPath();ctx.arc(0,BR*.14,BR,0,7);ctx.fillStyle='rgba(0,0,0,.35)';ctx.fill();
  const bgG=ctx.createLinearGradient(0,-BR,0,BR);bgG.addColorStop(0,r.fz>T?'#4d8aa3':'#1a4a55');bgG.addColorStop(1,r.fz>T?'#1d4a5c':'#061b20');
  ctx.beginPath();ctx.arc(0,0,BR,0,7);ctx.fillStyle=bgG;ctx.fill();ctx.lineWidth=BR*.17;ctx.strokeStyle=rc;ctx.stroke();
  if(r.o>=0){const pr=Math.min(1,r.t/capOf(r.k));ctx.beginPath();ctx.arc(0,0,BR*1.24,-Math.PI/2,-Math.PI/2+pr*6.283);ctx.strokeStyle=rc;ctx.globalAlpha=.7;ctx.lineWidth=BR*.12;ctx.lineCap='round';ctx.stroke();ctx.globalAlpha=1}
  if(r.o===me&&me>=0&&!(P&&P.bst>T)){ctx.beginPath();ctx.arc(0,0,BR*(1.45+.06*pulse),0,7);ctx.strokeStyle='rgba(255,255,255,'+(.25+.25*pulse).toFixed(3)+')';ctx.lineWidth=BR*.07;ctx.stroke()}
  const txt=String(Math.floor(r.t));ctx.fillStyle='#fff';ctx.font='900 '+Math.round(BR*(txt.length>2?.72:.88))+'px Cairo,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,0,BR*.06);
  if(r.k)typeIcon(r.k,-BR*.82,-BR*.82,BR*.42);
  if(r.fz>T){ctx.save();ctx.translate(BR*.82,-BR*.82);ctx.strokeStyle='#e8f7ff';ctx.lineWidth=BR*.09;for(let k=0;k<3;k++){ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(0,-BR*.38);ctx.lineTo(0,BR*.38);ctx.stroke()}ctx.restore()}
  if(map.real&&g.name){ctx.font='800 '+Math.round(BR*.46)+'px Cairo,sans-serif';ctx.lineWidth=BR*.16;ctx.strokeStyle='#062229';ctx.direction='rtl';ctx.strokeText(g.name,0,BR*1.55);ctx.fillStyle='#fff';ctx.fillText(g.name,0,BR*1.55);ctx.direction='ltr'}
  ctx.restore()});
 pops=pops.filter(o=>(o.l-=dt*.9)>0);ctx.font='900 '+Math.round(BR*.8)+'px Cairo,sans-serif';ctx.textAlign='center';
 for(const o of pops){ctx.globalAlpha=Math.min(1,o.l*2);ctx.save();ctx.translate(o.x,o.y);upright();const y=-BR*1.15-(1-o.l)*BR*1.4;ctx.lineWidth=BR*.2;ctx.strokeStyle='#062229';ctx.strokeText(o.s,o.j,y);ctx.fillStyle=o.c;ctx.fillText(o.s,o.j,y);ctx.restore()}ctx.globalAlpha=1;
 /* chat bubbles */
 bubbles=bubbles.filter(b=>b.until>now);
 for(const b of bubbles){let best=-1,bt=-1;R.regs.forEach((r,i)=>{if(r.o===b.s&&r.t>bt){bt=r.t;best=i}});if(best<0)continue;const g=map.regs[best];
  ctx.save();ctx.translate(g.x,g.y);upright();ctx.direction='rtl';ctx.font='800 '+Math.round(BR*.7)+'px Cairo,sans-serif';const w=ctx.measureText(b.t).width+BR*.9,h=BR*1.2,y=-BR*2.6,k=Math.min(1,(b.until-now)/250,(now-b.t0)/150);ctx.globalAlpha=Math.max(0,k);
  ctx.fillStyle='#fff';rr(-w/2,y-h/2,w,h,h/2);ctx.fill();ctx.beginPath();ctx.moveTo(-BR*.25,y+h/2-1);ctx.lineTo(0,y+h/2+BR*.4);ctx.lineTo(BR*.25,y+h/2-1);ctx.fill();ctx.strokeStyle=pcol(b.s);ctx.lineWidth=BR*.12;rr(-w/2,y-h/2,w,h,h/2);ctx.stroke();
  ctx.fillStyle='#062229';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(b.t,0,y+BR*.05);ctx.restore()}
 if(conf.length){ctx.setTransform(1,0,0,1,0,0);conf=conf.filter(o=>o.y<1.1);for(const o of conf){o.x+=o.vx*dt;o.y+=o.vy*dt;o.a+=o.va*dt;ctx.save();ctx.translate(o.x*cw,o.y*ch);ctx.rotate(o.a);ctx.fillStyle=o.c;ctx.fillRect(-o.w*dpr/2,-o.w*dpr/4,o.w*dpr,o.w*dpr/2);ctx.restore()}}
}
function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function arrow(x1,y1,x2,y2,ts,BR){const an=Math.atan2(y2-y1,x2-x1),hs=BR*.75;ctx.save();ctx.strokeStyle='#ffffffe8';ctx.fillStyle='#ffffffe8';ctx.lineWidth=BR*.22;ctx.lineCap='round';ctx.setLineDash([1,BR*.5]);ctx.lineDashOffset=-ts*80;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([]);
 ctx.shadowColor='#000a';ctx.shadowBlur=8;ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-hs*Math.cos(an-.45),y2-hs*Math.sin(an-.45));ctx.lineTo(x2-hs*Math.cos(an+.45),y2-hs*Math.sin(an+.45));ctx.fill();ctx.restore()}

/* ---------- HUD ---------- */
function legend(){const R=cur();const L=$('legend');L.textContent='';view=null;if(!R||mode==='demo')return;
 R.players.forEach((p,i)=>{const s=document.createElement('span');const b=document.createElement('b');b.style.background=pcol(i);s.dataset.i=i;
  s.append(b,(p.bot?'بوت':clean(p.name)||'لاعب')+(R.cfg.teams?' · ف'+(p.team+1):'')+(i===me?' (أنت)':''));if(i===me)s.className='me';L.append(s)})}
setInterval(()=>{const R=cur();if(!R||mode==='demo'){$('bar').textContent='';$('timer').textContent='';return}
 const tot=R.players.map((_,i)=>R.regs.reduce((x,r)=>x+(r.o===i?r.t:0),0)+R.arm.reduce((x,a)=>x+(a.o===i?a.n:0),0));
 const bar=$('bar');while(bar.children.length<tot.length)bar.append(document.createElement('i'));while(bar.children.length>tot.length)bar.lastChild.remove();
 tot.forEach((v,i)=>{const e=bar.children[i];e.style.backgroundColor=pcol(i);e.style.flexGrow=v});
 for(const s of $('legend').children){const i=+s.dataset.i;s.classList.toggle('dead',tot[i]<=0)}
 const t=Math.floor(R.time||0);$('timer').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
 powerUI()},200);
function powerUI(){const R=cur();if(!R||me<0)return;const P=R.players[me],on=R.cfg.powers;$('pw').hidden=!on;if(!on)return;
 for(const b of document.querySelectorAll('.pw')){const k=b.dataset.k,c=COST[k],en=P?.en||0;b.querySelector('i').style.height=Math.min(100,en/c*100)+'%';b.classList.toggle('ok',en>=c);b.classList.toggle('on',pmode===k);b.disabled=en<c&&pmode!==k}}
let tt=0;function toast(m){const e=$('tmsg');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2600)}
function hint(t){$('hint').textContent=t}

/* ---------- input ---------- */
function pt(e){const r=cv.getBoundingClientRect(),v=getView(),X=(e.clientX-r.left)*dpr,Y=(e.clientY-r.top)*dpr,m=v.m;return v.rot?{x:(Y-m[5])/v.s,y:(m[4]-X)/v.s}:{x:(X-m[4])/v.s,y:(Y-m[5])/v.s}}
function hit(p){if(!map)return-1;let b=-1,bd=getView().BR*1.35;map.regs.forEach((g,i)=>{const d=Math.hypot(g.x-p.x,g.y-p.y);if(d<bd){bd=d;b=i}});if(b>=0)return b;
 ctx.save();ctx.setTransform(1,0,0,1,0,0);const k=map.regs.findIndex(g=>ctx.isPointInPath(g.path,p.x,p.y));ctx.restore();return k}
function hitBadge(p){if(!map)return-1;const rad=getView().BR*1.05;let b=-1,bd=rad;map.regs.forEach((g,i)=>{const d=Math.hypot(g.x-p.x,g.y-p.y);if(d<bd){bd=d;b=i}});return b}
function playingUI(){return mode!=='demo'&&me>=0&&$('ov').hidden}
function playing(){const R=cur();return R&&me>=0&&R.win===-1&&$('ov').hidden&&(mode!=='client'||V.got)}
function own(k){const R=cur();return k>=0&&canSend(R,k,me)}
function validTarget(R,k,i){const r=R.regs[i];if(!r)return false;if(k==='frz')return r.o!==me&&!(r.o>=0&&ally(me,r.o))&&!(r.fz>R.time);if(k==='shd')return r.o>=0&&ally(me,r.o)&&!(r.sh>R.time);return false}
let start=null;
cv.addEventListener('pointerdown',e=>{audio();if(!playing())return;const p=pt(e),k=hit(p);start=p;moved=false;
 if(pmode){if(k>=0&&validTarget(cur(),pmode,k)){power(pmode,k);pmode=null;hint('')}else{pmode=null;hint('')}return}
 if(own(k)){sel=[k];drag=p;dragT=k;cv.setPointerCapture(e.pointerId)}});
cv.addEventListener('pointermove',e=>{if(!drag)return;const p=pt(e);drag=p;if(Math.hypot(p.x-start.x,p.y-start.y)>14)moved=true;dragT=hit(p);const kb=hitBadge(p);if(moved&&own(kb)&&!sel.includes(kb)){sel.push(kb);snd('click')}});
cv.addEventListener('pointerup',e=>{if(!playing()||!start){sel=[];drag=null;dragT=-1;return}const p=pt(e),k=hit(p);
 if(moved&&drag){if(k>=0)order(sel.filter(s=>s!==k),k);tapSel=-1}
 else if(k>=0&&drag!==undefined){if(tapSel>=0&&tapSel!==k){order([tapSel],k);tapSel=-1}else if(tapSel===k)tapSel=-1;else if(own(k))tapSel=k}
 else tapSel=-1;
 sel=[];drag=null;dragT=-1;start=null});
cv.addEventListener('pointercancel',()=>{sel=[];drag=null;dragT=-1});
function order(srcs,t){srcs=srcs.filter(own);if(!srcs.length)return;snd('send');const R=cur();
 for(const s of srcs){sentFrom.add(s);const n=Math.max(1,Math.floor(R.regs[s].t*ratio));if(n>myStats.big)myStats.big=n}
 if(mode==='client')NETAPI?.emit('mv',{f:srcs,t,r:ratio});else srcs.forEach(s=>send(me,s,t,ratio))}
function power(k,t){myStats.pw++;if(mode==='client')NETAPI?.emit('pw',{k,t});else usePower(me,k,t);if(k==='bst')snd('bst')}
$('ratio').onclick=()=>{ratio=ratio===1?.5:ratio===.5?.25:1;$('rv').textContent=Math.round(ratio*100)+'%';snd('click')};
for(const b of document.querySelectorAll('.pw'))b.onclick=()=>{const k=b.dataset.k,R=cur();if(!playing())return;const en=R.players[me]?.en||0;
 if(pmode===k){pmode=null;hint('');return}if(en<COST[k])return;snd('click');
 if(k==='bst'){power('bst');return}pmode=k;hint(k==='frz'?'المس إقليم عدو لتجميده':'المس إقليمك لحمايته')};
$('chatB').onclick=()=>{const c=$('chat');c.hidden=!c.hidden};
EMOTES.forEach((t,i)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{$('chat').hidden=true;if(mode==='client')NETAPI?.emit('ch',{i});else say(me,i)};$('chat').append(b)});
let lastSay={};
function say(slot,i){const now=performance.now();if(lastSay[slot]&&now-lastSay[slot]<1500)return;lastSay[slot]=now;showBubble(slot,i);if(mode==='host')NETAPI?.emit('chs',{s:slot,i})}
function showBubble(slot,i){if(!EMOTES[i])return;const now=performance.now();bubbles=bubbles.filter(b=>b.s!==slot);bubbles.push({s:slot,t:EMOTES[i],t0:now,until:now+2600});if(mode!=='demo')snd('chat')}

/* ---------- progress: stats, campaign, unlocks ---------- */
let stats=store.get('fx-stats',{played:0,wins:0,losses:0,best:0,big:0,cap:0,pw:0}),camp=store.get('fx-camp',[]),look=store.get('fx-look',{col:0,shape:'circle'}),myStats={cap:0,big:0,pw:0};
const starsTotal=()=>camp.reduce((a,b)=>a+(b||0),0),cleared=()=>camp.filter(x=>x>0).length;
const UNL={col:[null,null,null,null,null,null,[()=>stats.wins>=5,'5 انتصارات'],[()=>starsTotal()>=10,'10 نجوم في الحملة'],[()=>stats.wins>=25,'25 انتصارًا'],[()=>starsTotal()>=45,'45 نجمة']],
 shape:{circle:null,square:[()=>stats.wins>=3,'3 انتصارات'],diamond:[()=>cleared()>=5,'إنهاء 5 مراحل'],star:[()=>stats.wins>=10,'10 انتصارات'],shield:[()=>starsTotal()>=15,'15 نجمة'],crown:[()=>starsTotal()>=60,'60 نجمة']}};
const okCol=i=>!UNL.col[i]||UNL.col[i][0](),okShape=s=>!UNL.shape[s]||UNL.shape[s][0]();
function level(n){const bots=n<=3?1:n<=8?2:n<=15?3:n<=22?4:5,diff=n<=7?0:n<=18?1:2,mp=n<=20?'island':n<=24?'ksa':n<=27?'gulf':'world',teams=[12,20,26].includes(n)?2:0;
 return{n,bots:teams?3:bots,diff,map:mp,teams,types:n>=4,powers:n>=6,seed:n*7919+13,par:Math.round(60+25*bots+(mp==='world'?60:mp==='island'?0:30)),botStart:n<=3?14:0}}
function campStars(n,t){const L=level(n);return t<=L.par*.65?3:t<=L.par?2:1}
function recordEnd(win){if(mode==='demo')return;stats.played++;if(win){stats.wins++;const t=Math.round(S?S.time:V.time);if(!stats.best||t<stats.best)stats.best=t}else stats.losses++;
 stats.cap+=myStats.cap;stats.pw+=myStats.pw;if(myStats.big>stats.big)stats.big=myStats.big;store.set('fx-stats',stats)}

/* ---------- panels ---------- */
function show(id){$('ov').hidden=!id;for(const p of document.querySelectorAll('.pn'))p.hidden=p.id!==id;ui()}
function ui(){const g=playingUI();$('bMenu').hidden=!g;$('ctl').hidden=!g;if(!g){$('chat').hidden=true;pmode=null;hint('')}view=null;powerUI()}
function myPlayer(bot){return{name:nameOr(),bot:false,col:look.col,shape:look.shape,tok:TOK}}
function gameOver(){const R=cur(),w=R.win,myTeam=me>=0?R.players[me]?.team:-9,won=me>=0&&w===myTeam;
 if(me>=0){recordEnd(won);snd(won?'win':'lose')}if(won)confetti();
 let title=won?'انتصرت!':w<0?'تعادل':me<0?'انتهت المعركة':'هُزمت',text='';
 const wn=R.players.map((p,i)=>[p,i]).filter(([p])=>p.team===w).map(([p,i])=>p.bot?'بوت':clean(p.name)||'لاعب');
 text=won?(R.cfg.teams?'فريقك سيطر على الخريطة.':'سيطرت على الخريطة كلها.'):w<0?'لم يبقَ أحد.':'سيطر '+wn.join(' و ')+' على الخريطة.';
 const t=Math.round(R.time);text+=' المدة '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+'.';
 $('estars').hidden=true;$('bNext').hidden=true;
 if(mode==='camp'){const n=R.cfg.camp;if(won){const st=campStars(n,t);camp[n-1]=Math.max(camp[n-1]||0,st);store.set('fx-camp',camp);$('estars').hidden=false;$('estars').innerHTML='';for(let i=0;i<3;i++){const s=document.createElement('span');s.textContent='★';if(i>=st)s.className='off';$('estars').append(s)}
   text+=' الوقت المستهدف للنجمة الثالثة '+Math.round(level(n).par*.65)+' ثانية.';if(n<30)$('bNext').hidden=false}}
 $('etitle').textContent=title;$('etext').textContent=text+(mode==='client'?' بانتظار المضيف لجولة جديدة.':'');
 $('bAgain').hidden=mode==='client';$('bAgain').textContent=mode==='camp'?'أعد المرحلة':'جولة جديدة';
 const nu=newUnlocks();if(nu)toast('فتحت: '+nu);
 setTimeout(()=>show('pEnd'),won?1000:600)}
let unlockedBefore=null;function unlockKey(){return UNL.col.map((_,i)=>okCol(i)?1:0).join('')+Object.keys(UNL.shape).map(s=>okShape(s)?1:0).join('')}
function newUnlocks(){const k=unlockKey();if(unlockedBefore===null){unlockedBefore=k;return''}const out=[];const cs=UNL.col.length;
 for(let i=0;i<k.length;i++)if(k[i]==='1'&&unlockedBefore[i]==='0')out.push(i<cs?'لون '+PALN[i]:'شكل '+SHAPEN[i-cs]);unlockedBefore=k;return out.join('، ')}
let myName=store.get('fx-name','');$('nm').value=myName;
const TOK=store.get('fx-tok',null)||(()=>{const t=Math.random().toString(36).slice(2,12);store.set('fx-tok',t);return t})();
$('nm').addEventListener('input',()=>{myName=clean($('nm').value);store.set('fx-name',myName);NETAPI?.setInfo(myInfo())});
const nameOr=()=>clean($('nm').value)||'لاعب';
function myInfo(){return{name:nameOr(),tok:TOK,col:look.col,shape:look.shape}}
function fillMaps(sel){sel.textContent='';for(const k in MAPN){const o=document.createElement('option');o.value=k;o.textContent=MAPN[k];sel.append(o)}}
fillMaps($('qMap'));fillMaps($('hMap'));
function assignCols(pl){const used=new Set();for(const p of pl)if(!p.bot&&p.col!=null&&!used.has(p.col)&&okColAny(p)){used.add(p.col)}else if(!p.bot)p.col=null;
 for(const p of pl)if(p.col==null||(p.bot&&used.has(p.col))){let c=0;while(used.has(c))c++;p.col=c;used.add(c)}else used.add(p.col);return pl}
function okColAny(p){return p.col>=0&&p.col<PAL.length}
function teamUp(pl,T){if(!T)return pl;pl.forEach((p,i)=>p.team=i%T);return pl}
function startSolo(cfg){mode=cfg.camp?'camp':'solo';me=0;newGame(cfg);show(null);snd('click')}
function quickCfg(){const n=+$('qBots').value,T=+$('qTeams').value;let pl=[myPlayer(),...Array.from({length:n},(_,i)=>({name:'بوت',bot:true,diff:+$('qDiff').value,shape:'circle',col:null}))];
 if(T&&pl.length<T){toast('عدد اللاعبين أقل من عدد الفرق');return null}pl=assignCols(teamUp(pl,T));
 return{map:$('qMap').value,seed:rand(),types:true,powers:true,teams:T,players:pl}}
function campCfg(n){const L=level(n);let pl=[myPlayer(),...Array.from({length:L.bots},()=>({name:'بوت',bot:true,diff:L.diff,shape:'circle',col:null}))];
 if(L.teams)pl.forEach((p,i)=>p.team=i<2?0:1);pl=assignCols(pl);
 return{map:L.map,seed:L.seed,types:L.types,powers:L.powers,teams:L.teams,players:pl,camp:n,botStart:L.botStart}}
function renderCamp(){const box=$('levels');box.textContent='';const open=cleared()+1;
 for(let n=1;n<=30;n++){const b=document.createElement('button'),L=level(n);b.append(String(n));const s=document.createElement('small');s.textContent=camp[n-1]?'★'.repeat(camp[n-1]):L.map!=='island'?MAPN[L.map].split(' ')[0]:'';b.append(s);
  b.disabled=n>open;if(n===Math.min(open,30))b.className='cur';b.onclick=()=>startSolo(campCfg(n));box.append(b)}
 $('campInfo').textContent='النجوم: '+starsTotal()+' من 90 — المراحل الأخيرة على خرائط المملكة والخليج والعالم.'}
function renderStats(){const s=stats,f=t=>t?Math.floor(t/60)+':'+String(t%60).padStart(2,'0'):'—',rows=[['المعارك',s.played],['الانتصارات',s.wins],['نسبة الفوز',s.played?Math.round(s.wins/s.played*100)+'%':'—'],['أسرع فوز',f(s.best)],['أكبر جيش أرسلته',s.big],['أقاليم احتللتها',s.cap],['قوى استخدمتها',s.pw],['نجوم الحملة',starsTotal()+' / 90']];
 const box=$('stats');box.textContent='';for(const [k,v] of rows){const d=document.createElement('div'),b=document.createElement('b'),sp=document.createElement('span');b.textContent=v;sp.textContent=k;d.append(b,sp);box.append(d)}}
function renderLook(){const c=$('pkCol'),s=$('pkShape');c.textContent='';s.textContent='';const locks=[];
 PAL.forEach((col,i)=>{const b=document.createElement('button'),w=document.createElement('span');w.className='sw';w.style.background=col;b.append(w);b.setAttribute('aria-label',PALN[i]);b.disabled=!okCol(i);if(b.disabled)locks.push(PALN[i]+': '+UNL.col[i][1]);if(look.col===i)b.className='sel';b.onclick=()=>{look.col=i;store.set('fx-look',look);renderLook();NETAPI?.setInfo(myInfo())};c.append(b)});
 SHAPES.forEach((sh,i)=>{const b=document.createElement('button'),cv2=document.createElement('canvas');cv2.width=cv2.height=60;cv2.style.width=cv2.style.height='30px';const c2=cv2.getContext('2d');
  b.append(cv2);b.setAttribute('aria-label',SHAPEN[i]);b.disabled=!okShape(sh);if(b.disabled)locks.push(SHAPEN[i]+': '+UNL.shape[sh][1]);if(look.shape===sh)b.className='sel';b.onclick=()=>{look.shape=sh;store.set('fx-look',look);renderLook();NETAPI?.setInfo(myInfo())};s.append(b);
  drawShapeOn(c2,sh,PAL[look.col])});
 $('lockn').textContent=locks.length?'للفتح — '+locks.join(' · '):'فتحت كل الألوان والأشكال.'}
function drawShapeOn(c2,sh,col){const keep=ctx;ctx=c2;c2.save();c2.translate(30,30);shapePath(sh,0,0,16);c2.fillStyle=col;c2.fill();c2.lineWidth=4;c2.strokeStyle='#fff';c2.stroke();c2.restore();ctx=keep}
for(const b of document.querySelectorAll('[data-back]'))b.onclick=()=>{snd('click');show('pMain')};
$('bCamp').onclick=()=>{renderCamp();show('pCamp')};
$('bQuick').onclick=()=>show('pQuick');
$('bQGo').onclick=()=>{const c=quickCfg();if(c)startSolo(c)};
$('bStats').onclick=()=>{renderStats();show('pStats')};
$('bLook').onclick=()=>{renderLook();show('pLook')};
$('bMulti').onclick=()=>{show('pMulti');netReady()};
$('bAgain').onclick=()=>{if(mode==='solo'){const c=quickCfg();if(c)startSolo(c)}else if(mode==='camp')startSolo(campCfg(S.cfg.camp));else if(mode==='host')hostStart()};
$('bNext').onclick=()=>{const n=S.cfg.camp+1;if(n<=30)startSolo(campCfg(n))};
$('bExit').onclick=()=>{if(NETAPI)leaveRoom();else{demo();show('pMain')}};
$('bMenu').onclick=()=>{if(NETAPI)leaveRoom();else{demo();show('pMain')}};
$('bSnd').onclick=()=>{muted=!muted;store.set('fx-mute',muted);sndIcon();if(!muted)snd('click')};
sndIcon();
function boot(){unlockedBefore=unlockKey();demo();show('pMain');netBoot();requestAnimationFrame(draw)}
