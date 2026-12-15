function compute(id){const {cfg,S}=EX[id],ds=DSET[cfg.ds],M=ds.metrics[S.metric],agg=M[2];
  let rows=D[ds.file].filter(r=>inRange(r.d)&&(!ds.k||cfg.nokiln||dsKilnOK(ds,r[ds.k])));if(cfg.fix)rows=rows.filter(cfg.fix);
  for(const[k,set]of Object.entries(S.filters))rows=rows.filter(r=>set.has(r[k]??'Not stated'));
  if(S.x==='cday')rows=rows.filter(r=>r.cday!=null);
  const isM=S.split==='_m';const sv=isM?Object.keys(ds.measures):null;
  const lab=S.split&&!isM?(ds.dims[S.split][1]||(v=>v)):isM?(v=>ds.measures[v]):(()=>M[0]);
  // series domain and colour, fixed by entity
  let dom=isM?sv:S.split?domainOf(cfg.ds,S.split):['_all'];
  const picked=S.split&&S.filters[S.split];if(picked)dom=dom.filter(v=>picked.has(v));if(S.split&&!isM&&S.split!=='k'){const pres=new Set(rows.filter(r=>S.x!=='cday'||r.cday!=null).map(r=>r[S.split]??'Not stated'));dom=dom.filter(v=>pres.has(v))}
  const keep=new Set(dom.slice(0,7)),fold=dom.length>8;
  const sk=v=>!fold||keep.has(v)?v:'_other';
  const groups=new Map();
  const add=(x,s,val,r)=>{const k=x+'\u0001'+s;let g=groups.get(k);if(!g)groups.set(k,g={x,s,v:[],rows:[]});if(val!=null)g.v.push(val);g.rows.push(r)};
  for(const r of rows){const x=xKey(S.x,r);if(x==null)continue;
    if(isM){for(const m of sv)if(r[m]!=null)add(x,m,r[m],r)}
    else{const val=agg==='count'?1:r[S.metric];if(agg!=='count'&&val==null)continue;add(x,S.split?sk(r[S.split]??'Not stated'):'_all',val,r)}}
  const red=g=>agg==='mean'?d3.mean(g.v):agg==='count'?g.v.length:agg==='last'?g.v[g.v.length-1]:agg==='first'?g.v[0]:d3.sum(g.v);
  const pts=[...groups.values()].map(g=>({x:g.x,s:g.s,y:red(g),rows:g.rows,n:g.rows.length}));
  const sids=[...new Set(pts.map(p=>p.s))];const order=[...dom.filter(v=>sids.includes(sk(v))&&sk(v)===v),...(sids.includes('_other')?['_other']:[]),...(sids.includes('_all')?['_all']:[])];
  const series=order.map(s=>{const i=s==='_other'?-1:s==='_all'?0:dom.indexOf(s);return{id:s,name:s==='_other'?'Other ('+(dom.length-7)+')':s==='_all'?M[0]:lab(s),color:i<0||i>7?css('--cx'):css(PAL[i]),pts:pts.filter(p=>p.s===s).sort((a,b)=>a.x<b.x?-1:a.x>b.x?1:0)}});
  // for stock 'last' over buckets need rows sorted by date
  if(S.smooth&&S.type==='line'&&S.x!=='cday')series.forEach(s=>s.pts=s.pts.map((p,i,a)=>({...p,raw:p.y,y:d3.mean(a.slice(Math.max(0,i-6),i+1),q=>q.y)})));
  const notes={},partial=new Set();
  if(S.x==='week'||S.x==='month')for(const k of new Set(pts.map(p=>p.x))){const a=S.x==='week'?k:k+'-01',b=S.x==='week'?addD(k,6):addD(new Date(Date.UTC(+k.slice(0,4),+k.slice(5,7),1)).toISOString().slice(0,10),-1);
    const lo=a>G.from?a:G.from,hi=b<G.to?b:G.to,ov=days(lo,hi),tot=days(a,b);if(ov<tot){partial.add(k);notes[k]=`partial ${S.x}: ${ov} of ${tot} days fall in your period`}}
  for(const p of pts)if(p.rows.some(r=>r.days>1)&&!(notes[p.x]||'').includes('2 days'))notes[p.x]=(notes[p.x]?notes[p.x]+'; ':'')+'includes a report covering 2 days';
  return{series,M,agg,rows,ds,notes,partial}}
