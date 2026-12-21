const tc=require('topojson-client'),ts=require('topojson-server'),tsimp=require('topojson-simplify'),polylabel=(m=>m.default||m)(require('polylabel'));
const fs=require('fs');const wc=require('world-countries');
const w50=require('world-atlas/countries-50m.json'),w110=require('world-atlas/countries-110m.json');
const SA=require('./rr/package/dist/regions/SA.cjs').topology;
const AR={'SA-01':'الرياض','SA-02':'مكة المكرمة','SA-03':'المدينة المنورة','SA-04':'الشرقية','SA-05':'القصيم','SA-06':'حائل','SA-07':'تبوك','SA-08':'الحدود الشمالية','SA-09':'جازان','SA-10':'نجران','SA-11':'الباحة','SA-12':'الجوف','SA-14':'عسير'};
const R=Math.PI/180;
function cen(ring){let a=0,x=0,y=0;for(let i=0;i<ring.length-1;i++){const p=ring[i],q=ring[i+1],c=p[0]*q[1]-q[0]*p[1];a+=c;x+=(p[0]+q[0])*c;y+=(p[1]+q[1])*c}return a?[x/(3*a),y/(3*a)]:ring[0]}
function area(ring){let a=0;for(let i=0;i<ring.length-1;i++){a+=ring[i][0]*ring[i+1][1]-ring[i+1][0]*ring[i][1]}return Math.abs(a/2)}
// geojson features -> game regions
function toMap(feats,proj,minArea){
 const regs=[];
 for(const f of feats){let polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  polys=polys.map(pl=>pl.map(r=>r.map(proj))).filter(pl=>area(pl[0])>=minArea);if(!polys.length)continue;
  const big=polys.reduce((a,b)=>area(b[0])>area(a[0])?b:a);
  regs.push({n:f.name,polys,l:polylabel(big,0.5)})}
 const xs=regs.flatMap(r=>r.polys.flatMap(p=>p[0].map(q=>q[0]))),ys=regs.flatMap(r=>r.polys.flatMap(p=>p[0].map(q=>q[1])));
 const x0=Math.min(...xs),y0=Math.min(...ys),k=1100/Math.max(Math.max(...xs)-x0,Math.max(...ys)-y0),T=p=>[Math.round((p[0]-x0)*k+30),Math.round((p[1]-y0)*k+30)];
 return regs.map(r=>({n:r.n,l:T(r.l),p:r.polys.map(pl=>pl[0].map(T).filter((q,i,a)=>!i||q[0]!==a[i-1][0]||q[1]!==a[i-1][1]))}))}
function simp(topo,q){const t=tsimp.presimplify(topo);return tsimp.simplify(t,tsimp.quantile(t,q))}
const out={};
// --- Saudi provinces
{const t=simp(SA,.35),g=t.objects.regions.geometries,c=Math.cos(24*R),proj=p=>[p[0]*c,-p[1]];
 const feats=g.map(x=>({name:AR[x.properties.i],geometry:tc.feature(t,x).geometry}));
 out.ksa={name:'مناطق المملكة',regs:toMap(feats,proj,0.08)}}
// --- Gulf: provinces + GCC states
{const t=simp(SA,.35),c=Math.cos(24*R),proj=p=>[p[0]*c,-p[1]];
 const feats=t.objects.regions.geometries.map(x=>({name:AR[x.properties.i],geometry:tc.feature(t,x).geometry}));
 const t5=simp(w50,.5),gcc={'414':'الكويت','048':'البحرين','634':'قطر','784':'الإمارات','512':'عُمان'};
 for(const x of t5.objects.countries.geometries)if(gcc[x.id])feats.push({name:gcc[x.id],geometry:tc.feature(t5,x).geometry});
 out.gulf={name:'الخليج العربي',regs:toMap(feats,proj,0.002)}}
// --- World by regions
{const sub={};for(const c of wc)sub[c.ccn3]=c.subregion;
 const iso={};for(const c of wc)iso[c.ccn3]=c.cca2;
 const G=[
  ['كندا',c=>c==='CA'],['الولايات المتحدة',c=>c==='US'],['غرينلاند',c=>c==='GL'],
  ['أمريكا الوسطى',(c,s)=>s==='Central America'||s==='Caribbean'||c==='MX'],
  ['شمال أمريكا الجنوبية',c=>['CO','VE','GY','SR','EC','PE'].includes(c)],['البرازيل',c=>c==='BR'],['جنوب أمريكا الجنوبية',c=>['AR','CL','UY','PY','BO','FK'].includes(c)],
  ['أوروبا الغربية',(c,s)=>s==='Western Europe'||['GB','IE','IS'].includes(c)],['شمال أوروبا',c=>['NO','SE','FI','DK','EE','LV','LT'].includes(c)],
  ['جنوب أوروبا',(c,s)=>s==='Southern Europe'],['البلقان',(c,s)=>s==='Southeast Europe'||c==='XK'],['روسيا',c=>c==='RU'],['وسط وشرق أوروبا',(c,s)=>s==='Eastern Europe'||s==='Central Europe'],
  ['شمال أفريقيا',(c,s)=>s==='Northern Africa'||c==='EH'],['غرب أفريقيا',(c,s)=>s==='Western Africa'],['وسط أفريقيا',(c,s)=>s==='Middle Africa'],
  ['شرق أفريقيا',(c,s)=>s==='Eastern Africa'||c==='SOL'],['جنوب أفريقيا',(c,s)=>s==='Southern Africa'],
  ['الجزيرة العربية',c=>['SA','YE','OM','AE','QA','BH','KW'].includes(c)],['العراق والشام',c=>['IQ','SY','JO','LB','IL','PS'].includes(c)],
  ['تركيا وإيران والقوقاز',c=>['TR','GE','AM','AZ','IR','CY','NCY'].includes(c)],['آسيا الوسطى',(c,s)=>s==='Central Asia'||c==='AF'],
  ['جنوب آسيا',c=>['IN','PK','BD','NP','BT','LK'].includes(c)],['شرق آسيا',(c,s)=>s==='Eastern Asia'||c==='TW'],
  ['جنوب شرق آسيا',(c,s)=>s==='South-Eastern Asia'],['أستراليا وأوقيانوسيا',(c,s)=>s==='Australia and New Zealand'||s==='Melanesia']];
 const named={'Kosovo':'XK','N. Cyprus':'NCY','Somaliland':'SOL','W. Sahara':'EH','Taiwan':'TW','Fr. S. Antarctic Lands':'','TF':'','Antarctica':''};
 const t=w110,geoms=t.objects.countries.geometries,groups=G.map(()=>[]),miss=[];
 for(const x of geoms){const code=x.id&&iso[x.id]!==undefined?iso[x.id]:named[x.properties.name];if(code==='TF'||code==='AQ'||code===''||code==null){if(code==null)miss.push(x.properties.name);continue}
  const s=sub[x.id];const gi=G.findIndex(g=>g[1](code,s));if(gi<0){miss.push(x.properties.name+'/'+code+'/'+s);continue}
  // keep each polygon, drop far-away pieces (overseas territories, wrapped Chukotka)
  const polys=x.type==='Polygon'?[x.arcs]:x.arcs;const f=tc.feature(t,x).geometry,fp=f.type==='Polygon'?[f.coordinates]:f.coordinates;
  const big=fp.reduce((a,b)=>area(b[0])>area(a[0])?b:a),bc=cen(big[0]);
  polys.forEach((arcs,i)=>{const c=cen(fp[i][0]);const d=Math.hypot((c[0]-bc[0])*Math.cos(c[1]*R),c[1]-bc[1]);if(d>55)return;groups[gi].push({type:'Polygon',arcs})})}
 console.error('unassigned:',miss.join(', '));
 const feats=G.map((g,i)=>({name:g[0],geometry:tc.merge(t,groups[i])}));
 const proj=p=>[p[0],-p[1]*1.18];
 for(const f of feats)if(f.name==='روسيا'||f.name.startsWith('أستراليا')){const g=f.geometry,w=r=>r.map(q=>[q[0]<-100?q[0]+360:q[0],q[1]]);g.coordinates=g.type==='Polygon'?g.coordinates.map(w):g.coordinates.map(pl=>pl.map(w))}
 out.world={name:'العالم',regs:toMap(feats,proj,1.2)}}
for(const k in out)console.error(k,out[k].regs.length,out[k].regs.map(r=>r.n+':'+r.p.length).join(' '));
fs.writeFileSync('maps.json',JSON.stringify(out));console.error('bytes',fs.statSync('maps.json').size);
