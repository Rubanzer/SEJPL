function xScale(S,W,m,keys){if(S.x==='cday')return d3.scaleLinear().domain(d3.extent(keys)).nice().range([m.l,W-m.r]);
  const p=S.x==='month'?pM:pD;return d3.scaleUtc().domain(d3.extent(keys,k=>p(k))).range([m.l,W-m.r])}
const xv=(S,k)=>S.x==='cday'?k:(S.x==='month'?pM:pD)(k);
function axes(svg,x,y,S,W,H,m,fv){svg.append('g').attr('class','gl').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W-m.l-m.r)).tickFormat(''));
  svg.append('g').attr('class','ax').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(',~g')));
  const xa=S.x==='cday'?d3.axisBottom(x).ticks(Math.min(10,Math.floor(W/70))):d3.axisBottom(x).ticks(Math.max(2,Math.floor(W/100))).tickFormat(S.x==='month'?d3.utcFormat('%b %y'):d3.utcFormat('%-d %b'));
  svg.append('g').attr('class','ax').attr('transform',`translate(0,${H-m.b})`).call(xa)}
function tipBox(el){let t=el.querySelector('.tip');if(!t){t=document.createElement('div');t.className='tip';el.appendChild(t)}t.hidden=true;
  return{show(title,items,px,py){t.replaceChildren();const h=document.createElement('div');h.style.fontWeight=500;h.style.marginBottom='4px';h.textContent=title;t.appendChild(h);
    items.forEach(([c,n,v])=>{const r=document.createElement('div');r.className='r';const a=document.createElement('span');const i=document.createElement('i');i.style.background=c;a.append(i,document.createTextNode(n));const b=document.createElement('span');b.className='n';b.textContent=v;r.append(a,b);t.appendChild(r)});
    const f=document.createElement('div');f.style.cssText='margin-top:4px;color:var(--ink3)';f.textContent='Click for sources';t.appendChild(f);
    t.hidden=false;const w=el.clientWidth;t.style.left=(px+16+t.offsetWidth>w?px-16-t.offsetWidth:px+16)+'px';t.style.top=Math.max(0,py-20)+'px'},hide(){t.hidden=true}}}
function lineChart(el,series,S,fv,id){el.replaceChildren();const W=el.clientWidth||700,H=300,lab=series.length<=4,m={t:12,r:lab?110:14,b:28,l:48};
  const keys=[...new Set(series.flatMap(s=>s.pts.map(p=>p.x)))].sort((a,b)=>a<b?-1:a>b?1:0);
  const x=xScale(S,W,m,keys);const ys=series.flatMap(s=>s.pts.map(p=>p.y)).filter(v=>v!=null);
  let lo=d3.min(ys),hi=d3.max(ys);if(ys.length>20){const sv=ys.slice().sort(d3.ascending);lo=d3.quantile(sv,.005);hi=d3.quantile(sv,.995)}
  const y=d3.scaleLinear().domain(lo===hi?[lo-1,hi+1]:[lo,hi]).nice().range([H-m.b,m.t]).clamp(true);
  const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label','Line chart');
  axes(svg,x,y,S,W,H,m,fv);
  const gap=S.x==='day'?2.5*864e5:S.x==='week'?15*864e5:S.x==='month'?40*864e5:3;
  series.forEach(s=>{const pts=s.pts.map((p,i,a)=>({...p,br:i>0&&(+xv(S,p.x)-+xv(S,a[i-1].x))>gap}));
    svg.append('path').datum(pts).attr('fill','none').style('stroke',s.color).attr('stroke-width',2).attr('stroke-linejoin','round')
      .attr('d',d3.line().defined(p=>p.y!=null&&!p.br||false).x(p=>x(xv(S,p.x))).y(p=>y(p.y)));
    svg.append('path').datum(pts).attr('fill','none').style('stroke',s.color).attr('stroke-width',2)
      .attr('d',d3.line().defined(p=>p.y!=null).x(p=>x(xv(S,p.x))).y(p=>y(p.y))).attr('opacity',.35).attr('stroke-dasharray','2 3');
    if(pts.length<40)svg.append('g').selectAll('circle').data(pts.filter(p=>p.y!=null)).join('circle').attr('cx',p=>x(xv(S,p.x))).attr('cy',p=>y(p.y)).attr('r',3).style('fill',s.color).style('stroke',css('--card')).attr('stroke-width',1.5)});
  if(S._notes)series.forEach(s=>svg.append('g').selectAll('circle').data(s.pts.filter(p=>p.y!=null&&S._notes[p.x]&&S._notes[p.x].includes('2 days'))).join('circle').attr('cx',p=>x(xv(S,p.x))).attr('cy',p=>y(p.y)).attr('r',5).style('fill',css('--card')).style('stroke',s.color).attr('stroke-width',2));
  if(lab){const ends=series.map(s=>{const p=[...s.pts].reverse().find(q=>q.y!=null);return p?{s,y:y(p.y),x:x(xv(S,p.x))}:null}).filter(Boolean).sort((a,b)=>a.y-b.y);
    for(let i=1;i<ends.length;i++)if(ends[i].y-ends[i-1].y<14)ends[i].y=ends[i-1].y+14;
    ends.forEach(e=>svg.append('text').attr('x',W-m.r+8).attr('y',e.y+4).style('fill',css('--ink2')).style('font','11px var(--mono)').text(e.s.name.length>13?e.s.name.slice(0,12)+'…':e.s.name).append('title').text(e.s.name))}
  const tip=tipBox(el),rule=svg.append('line').attr('y1',m.t).attr('y2',H-m.b).style('stroke',css('--line2')).attr('opacity',0);
  const dots=svg.append('g');
  const near=px=>{const t=x.invert(px);let best=keys[0],bd=Infinity;for(const k of keys){const d=Math.abs(+xv(S,k)-+t);if(d<bd){bd=d;best=k}}return best};
  svg.append('rect').attr('x',m.l).attr('y',m.t).attr('width',W-m.l-m.r).attr('height',H-m.t-m.b).style('fill','transparent').style('cursor','pointer')
   .on('mousemove',ev=>{const[px,py]=d3.pointer(ev,el);const k=near(px),cx=x(xv(S,k));rule.attr('x1',cx).attr('x2',cx).attr('opacity',1);
     const items=series.map(s=>{const p=s.pts.find(q=>q.x===k);return p&&p.y!=null?[s.color,s.name,fv(p.y),p]:null}).filter(Boolean);
     dots.selectAll('circle').data(items).join('circle').attr('cx',cx).attr('cy',d=>y(d[3].y)).attr('r',5).style('fill',d=>d[0]).style('stroke',css('--card')).attr('stroke-width',2);
     tip.show(xLab(S.x,k)+(S._notes&&S._notes[k]?' · '+S._notes[k]:''),items.map(i=>i.slice(0,3)),px,py)})
   .on('mouseleave',()=>{tip.hide();rule.attr('opacity',0);dots.selectAll('circle').remove()})
   .on('click',ev=>{const[px]=d3.pointer(ev,el);el._click(near(px),null)})}
function barChart(el,series,S,fv,agg,id){el.replaceChildren();const W=el.clientWidth||700,H=300,m={t:12,r:14,b:28,l:48};
  const stack=agg==='sum'||agg==='count';
  const keys=[...new Set(series.flatMap(s=>s.pts.map(p=>p.x)))].sort((a,b)=>a<b?-1:a>b?1:0);
  const x=d3.scaleBand().domain(keys).range([m.l,W-m.r]).paddingInner(keys.length>60?.05:.2);
  const val=(s,k)=>{const p=s.pts.find(q=>q.x===k);return p?p.y:null};
  let ymax=stack?d3.max(keys,k=>d3.sum(series,s=>val(s,k)||0)):d3.max(series.flatMap(s=>s.pts.map(p=>p.y)));let ymin=stack?0:Math.min(0,d3.min(series.flatMap(s=>s.pts.map(p=>p.y))));
  if(!stack){const all=series.flatMap(s=>s.pts.map(p=>p.y)).filter(v=>v!=null);ymin=d3.min(all)*0.98;ymax=d3.max(all)}
  const y=d3.scaleLinear().domain([ymin,ymax||1]).nice().range([H-m.b,m.t]);
  const svg=d3.select(el).append('svg').attr('width',W).attr('height',H).attr('role','img').attr('aria-label','Bar chart');
  svg.append('g').attr('class','gl').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W-m.l-m.r)).tickFormat(''));
  svg.append('g').attr('class','ax').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(',~g')));
  const every=Math.max(1,Math.ceil(keys.length/Math.max(2,Math.floor((W-m.l)/80))));
  const xf=S.x==='month'?k=>d3.utcFormat('%b %y')(pM(k)):S.x==='cday'?k=>k:k=>d3.utcFormat('%-d %b')(pD(k));
  svg.append('g').attr('class','ax').attr('transform',`translate(0,${H-m.b})`).call(d3.axisBottom(x).tickValues(keys.filter((_,i)=>i%every===0)).tickFormat(xf));
  const bw=x.bandwidth(),gap=bw>6?1:0;
  if(stack){keys.forEach(k=>{let acc=0;series.forEach(s=>{const v=val(s,k);if(!v)return;const y0=y(acc),y1=y(acc+v);acc+=v;
      svg.append('rect').attr('x',x(k)).attr('width',bw).attr('y',y1+gap).attr('height',Math.max(0,y0-y1-gap)).attr('rx',bw>8?2:0).style('fill',s.color).attr('opacity',S._partial&&S._partial.has(k)?.45:1)})})}
  else{const sub=d3.scaleBand().domain(series.map(s=>s.id)).range([0,bw]).padding(.08);
    series.forEach(s=>s.pts.forEach(p=>{if(p.y==null)return;svg.append('rect').attr('x',x(p.x)+sub(s.id)).attr('width',sub.bandwidth()).attr('y',y(p.y)).attr('height',Math.max(0,y(ymin)-y(p.y))).attr('rx',sub.bandwidth()>8?2:0).style('fill',s.color).attr('opacity',S._partial&&S._partial.has(p.x)?.45:1)}))}
  const tip=tipBox(el);
  svg.append('g').selectAll('rect').data(keys).join('rect').attr('x',k=>x(k)-x.step()*x.paddingInner()/2).attr('width',x.step()).attr('y',m.t).attr('height',H-m.b-m.t).style('fill','transparent').style('cursor','pointer')
   .on('mousemove',(ev,k)=>{const[px,py]=d3.pointer(ev,el);const items=series.map(s=>{const v=val(s,k);return v!=null?[s.color,s.name,fv(v)]:null}).filter(Boolean);if(stack&&items.length>1)items.push([css('--line2'),'Total',fv(d3.sum(series,s=>val(s,k)||0))]);tip.show(xLab(S.x,k)+(S._notes&&S._notes[k]?' · '+S._notes[k]:''),items,px,py)})
   .on('mouseleave',()=>tip.hide()).on('click',(ev,k)=>el._click(k,null))}
function tableView(el,series,S,fv){const keys=[...new Set(series.flatMap(s=>s.pts.map(p=>p.x)))].sort((a,b)=>a<b?1:-1);
  el.innerHTML=`<div class="scroll" style="max-height:420px;overflow:auto"><table class="t"><thead><tr><th>${esc(XOPT[S.x])}</th>${series.map(s=>`<th class="r"><i class="sw" style="background:${s.color};margin-right:6px"></i>${esc(s.name)}</th>`).join('')}</tr></thead><tbody>`+
   keys.map(k=>`<tr data-k="${esc(k)}" data-info="x"><td>${esc(xLab(S.x,k))}</td>${series.map(s=>{const p=s.pts.find(q=>q.x===k);return `<td class="r n">${p?fv(p.y):'—'}</td>`}).join('')}</tr>`).join('')+'</tbody></table></div>';
  el.querySelector('tbody').onclick=e=>{const tr=e.target.closest('tr');if(tr)el._click(S.x==='cday'?+tr.dataset.k:tr.dataset.k,null)}}
function openBucket(id,k,sid,R){const {cfg,S}=EX[id],ds=R.ds;
  const vis=R.series.filter(s=>!S.hidden.has(s.id));const parts=vis.map(s=>({s,p:s.pts.find(q=>q.x===k)})).filter(o=>o.p);
  const rows=[...new Set(parts.flatMap(o=>o.p.rows))].sort((a,b)=>(a.d+(a.t||''))<(b.d+(b.t||''))?-1:1);
  const fv=v=>fmtU(v,R.M);
  openInfo({title:`${R.M[0]} · ${xLab(S.x,k)}`,value:parts.map(o=>(vis.length>1?o.s.name+': ':'')+fv(o.p.y)).join(' · '),
    meaning:R.M[4]||'',how:`${{mean:'Average',sum:'Total',count:'Count',last:'Last value',first:'First value'}[R.agg]} of the ${f0(rows.length)} records below${S.split?', split by '+(S.split==='_m'?'grade':ds.dims[S.split][0].toLowerCase()):''}, taken from ${ds.label.toLowerCase()}.`+(ds.scope==='plant'?' This source reports both kilns together; it is not split by kiln.':'')+(S.smooth&&S.type==='line'?' The chart line is smoothed over 7 points; the figures here are for this period alone.':'')+(R.notes&&R.notes[k]?' Note: '+R.notes[k]+'.':''),
    cols:ds.cols.map(([f,h,fmt])=>({f,h,fmt,n:!!fmt&&fmt!==dl&&fmt!==kname})),rows,src:rows.map(r=>r.doc).filter(Boolean)})}

