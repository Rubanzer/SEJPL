const EX={};let exSeq=0;
function explorer(cfg){const id='ex'+(++exSeq);
  const S={metric:cfg.metric,x:cfg.x||'day',split:cfg.split??'',type:cfg.type||'line',smooth:!!cfg.smooth,table:false,open:false,filters:{},hidden:new Set()};
  if(cfg.filters)for(const[k,v]of Object.entries(cfg.filters))S.filters[k]=new Set(v);
  EX[id]={cfg,S};
  return `<section class="card ex" id="${id}"${cfg.span?' style="grid-column:1/-1"':''}><div class="hd"><h2>${esc(cfg.title)}${cfg.desc?info(cfg.desc):''}<span data-scope></span></h2><div class="tools"><button class="sumb" type="button" data-tune aria-expanded="false">${I.tune}<span data-sum></span></button><div class="vw" role="group" aria-label="View">${[['line','Line chart'],['bar','Bar chart'],['table','Table']].map(([k,l])=>`<button type="button" data-view="${k}" aria-label="${l}" title="${l}">${I[k==='bar'?'bars':k]}</button>`).join('')}</div></div></div>`+
   `<div class="ctl" data-ex="${id}" hidden></div><div class="bd"><div class="axcap" data-axcap></div><div class="chart" data-chart></div><div data-leg></div></div></section>`}
function selHTML(name,opts,val){return `<select class="sel" data-c="${name}">${opts.map(([v,l])=>`<option value="${esc(v)}"${v===val?' selected':''}>${esc(l)}</option>`).join('')}</select>`}
function summaryText(id){const {cfg,S}=EX[id],ds=DSET[cfg.ds];const m=S.split==='_m'?'All grades':ds.metrics[S.metric][0];
  const sp=S.split?(S.split==='_m'?'grade':ds.dims[S.split][0].toLowerCase()):'';const nf_=Object.values(S.filters).reduce((a,s)=>a+(s.size?1:0),0);
  return `${m} · by ${XOPT[S.x].toLowerCase()}${sp?' · per '+sp:''}${nf_?' · '+nf_+' filter'+(nf_>1?'s':''):''}`}
function renderCtl(id){const {cfg,S}=EX[id],ds=DSET[cfg.ds],card=$('#'+id),el=card.querySelector('[data-ex]');
  card.querySelector('[data-sum]').textContent=summaryText(id);card.querySelector('[data-tune]').setAttribute('aria-expanded',String(S.open));el.hidden=!S.open;
  card.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(S.table?b.dataset.view==='table':b.dataset.view===S.type)));
  if(!S.open)return;
  const ms=Object.entries(ds.metrics).map(([k,v])=>[k,v[0]+(v[1]?' ('+v[1]+')':'')]);
  const xs=(cfg.xs||['day','week','month']).map(k=>[k,XOPT[k]]);
  const sp=[['','Nothing'],...Object.entries(ds.dims).map(([k,v])=>[k,v[0]])];if(ds.measures)sp.splice(1,0,['_m','Grade']);
  let h=`<div class="step"><span class="lbl"><b>1</b>Show</span>${S.split==='_m'?'<span class="muted" style="min-height:36px;display:flex;align-items:center">Every grade, in tonnes (set Split by to Nothing to pick one)</span>':selHTML('metric',ms,S.metric)}</div><div class="step"><span class="lbl"><b>2</b>Over</span>${selHTML('x',xs,S.x)}</div><div class="step"><span class="lbl"><b>3</b>Split by</span>${selHTML('split',sp,S.split)}</div>`;
  const fdims=Object.entries(ds.dims).filter(([k])=>k!=='k');
  if(fdims.length)h+=`<div class="step"><span class="lbl"><b>4</b>Only show</span><div style="display:flex;gap:6px;flex-wrap:wrap">${fdims.map(([k,v])=>{const sel=S.filters[k];return `<details class="ms" data-dim="${k}"><summary>${esc(v[0])}: <b>${sel&&sel.size?sel.size+' picked':'All'}</b></summary><div class="msp"></div></details>`}).join('')}</div></div>`;
  if(S.type==='line'&&S.x!=='cday'&&!S.table)h+=`<label class="tg"><input type="checkbox" data-c="smooth"${S.smooth?' checked':''}>Smooth (7-point average)</label>`;
  el.innerHTML=h}
function fillMS(det,id){const {cfg,S}=EX[id],dim=det.dataset.dim,dom=domainOf(cfg.ds,dim),sel=S.filters[dim]||new Set(),p=det.querySelector('.msp');
  const lab=DSET[cfg.ds].dims[dim][1]||(v=>v);
  p.innerHTML=`<div class="acts2"><button type="button" data-all>Select all</button><button type="button" data-none>Clear</button></div>${dom.length>10?'<input type="search" placeholder="Search" aria-label="Search">':''}`+
   dom.map(v=>`<label data-v="${esc(v)}"><input type="checkbox" value="${esc(v)}"${sel.has(v)?' checked':''}>${esc(lab(v))}</label>`).join('');
  const s=p.querySelector('input[type=search]');if(s)s.oninput=()=>p.querySelectorAll('label').forEach(l=>l.hidden=!l.dataset.v.toLowerCase().includes(s.value.toLowerCase()));
  p.onchange=e=>{if(e&&e.target&&e.target.type==='search')return;S.filters[dim]=new Set([...p.querySelectorAll('input[type=checkbox]:checked')].map(i=>i.value));if(!S.filters[dim].size)delete S.filters[dim];
    det.querySelector('summary b').textContent=S.filters[dim]?S.filters[dim].size+' picked':'All';$('#'+id).querySelector('[data-sum]').textContent=summaryText(id);S.hidden.clear();drawEx(id)};
  p.onclick=e=>{if(e.target.matches('[data-all],[data-none]')){const on=e.target.matches('[data-all]');p.querySelectorAll('input[type=checkbox]').forEach(i=>i.checked=on&&!i.closest('label').hidden);p.onchange()}}}
document.addEventListener('change',e=>{const c=e.target.closest('[data-ex] [data-c]');if(!c)return;const id=c.closest('[data-ex]').dataset.ex,S=EX[id].S,k=c.dataset.c;
  if(c.type==='checkbox')S[k]=c.checked;else S[k]=c.value;if(k==='split'||k==='metric')S.hidden.clear();if(k==='x'&&S.x==='cday'&&!S.table)S.type='line';renderCtl(id);drawEx(id)});
document.addEventListener('click',e=>{const card=e.target.closest('section.ex');if(!card)return;const id=card.id,S=EX[id]&&EX[id].S;if(!S)return;
  if(e.target.closest('[data-tune]')){S.open=!S.open;renderCtl(id);return}
  const v=e.target.closest('[data-view]');if(v){if(v.dataset.view==='table')S.table=!S.table;else{S.type=v.dataset.view;S.table=false}renderCtl(id);drawEx(id);return}
  const ch=e.target.closest('[data-sid]');if(ch&&ch.closest('[data-leg]')){const k=ch.dataset.sid;S.hidden.has(k)?S.hidden.delete(k):S.hidden.add(k);drawEx(id)}});
document.addEventListener('toggle',e=>{const det=e.target;if(det.matches&&det.matches('details.ms')&&det.open)fillMS(det,det.closest('[data-ex]').dataset.ex)},true);
function drawEx(id){const el=$('#'+id);if(!el)return;const {cfg,S}=EX[id];const R=compute(id),{series,M,agg}=R;
  const ch=el.querySelector('[data-chart]'),leg=el.querySelector('[data-leg]');
  const vis=series.filter(s=>!S.hidden.has(s.id));
  const fv=v=>fmtU(v,M);S._notes=R.notes;S._partial=R.partial;const ds=DSET[cfg.ds];
  el.querySelector('[data-scope]').innerHTML=cfg.scope!=null?cfg.scope:scopeTag(ds);
  const per=S.x==='cday'?'campaign day':XOPT[S.x].toLowerCase();const what=S.split==='_m'?'Sponge made by grade':M[0];
  const how=agg==='mean'?`average of the ${ds.per}s in each ${per}`:agg==='count'?`count per ${per}`:agg==='sum'?`total per ${per}`:agg==='last'?`value on the last day of each ${per}`:`value on the first day of each ${per}`;
  el.querySelector('[data-axcap]').innerHTML=`<b>${esc(what)}</b> · unit: <b>${esc(M[1]==='%'?'% of weight':M[1]==='t'?'tonnes (t)':M[1]==='t/t'?'tonnes per tonne of sponge':M[1]==='t/h'?'tonnes per hour':M[1]==='min'?'minutes':M[1]==='Rs/t'?'rupees per tonne':M[1])}</b> · ${esc(how)}${S.smooth&&S.type==='line'&&S.x!=='cday'&&!S.table?' · line smoothed over 7 points':''}${Object.values(R.notes).some(n=>n.includes('2 days'))?' · '+(S.type==='line'&&!S.table?'hollow points':'some periods')+' include a report covering 2 days':''}${R.partial.size?(S.type==='bar'&&!S.table?' · faded bars: periods only partly inside your dates':' · the first or last '+per+' is only partly inside your dates'):''}`;
  if(!vis.some(s=>s.pts.length)){ch.innerHTML=`<div class="empty">Nothing recorded for this choice between ${esc(dl(G.from))} and ${esc(dl(G.to))}.<br>Try a longer period, the other kiln, or fewer filters.</div>`}
  else if(S.table)tableView(ch,vis,S,fv);else if(S.type==='bar')barChart(ch,vis,S,fv,agg,id);else lineChart(ch,vis,S,fv,id);
  const tot=agg==='sum'||agg==='count';
  const st=series.map(s=>{const ys=s.pts.map(p=>p.raw??p.y).filter(v=>v!=null);const all=s.pts.flatMap(p=>p.rows);
    return{s,main:agg==='last'?ys[ys.length-1]:agg==='first'?ys[0]:tot?d3.sum(ys):(agg==='mean'?d3.mean(all,r=>S.split==='_m'?r[s.id]:r[S.metric]):d3.mean(ys)),lo:d3.min(ys),hi:d3.max(ys),last:ys[ys.length-1],n:d3.sum(s.pts,p=>p.n)}});
  leg.innerHTML=`<div class="chips">`+st.map(o=>`<button type="button" class="chipb${S.hidden.has(o.s.id)?' off':''}" data-sid="${esc(o.s.id)}" title="${series.length>1?'Click to show or hide':''}"><i class="sw" style="background:${o.s.color}"></i>${esc(o.s.name)} <b class="n">${fv(o.main)}</b><span class="muted">${agg==='mean'?'average per '+esc(DSET[cfg.ds].per):agg==='last'?'latest':agg==='first'?'first':'total in period'}</span></button>`).join('')+`</div>`+
   `<details class="st"><summary>Lowest, highest and latest</summary><div class="scroll"><table class="leg"><thead><tr><th></th><th>${tot?'Total':agg==='last'?'Average of periods':'Average'}</th><th>Lowest</th><th>Highest</th><th>Latest</th><th>Records</th></tr></thead><tbody>`+
   st.map(o=>`<tr><td><i class="sw" style="background:${o.s.color};margin-right:6px"></i>${esc(o.s.name)}</td><td class="n">${fv(o.main)}</td><td class="n">${fv(o.lo)}</td><td class="n">${fv(o.hi)}</td><td class="n">${fv(o.last)}</td><td class="n">${f0(o.n)}</td></tr>`).join('')+`</tbody></table></div><p class="muted" style="margin:8px 0 0">${esc(M[4]||'')} From ${esc(DSET[cfg.ds].label.toLowerCase())}. Click any point or bar to see its records and originals.</p></details>`;
  ch._click=(x,sid)=>openBucket(id,x,sid,R)}
