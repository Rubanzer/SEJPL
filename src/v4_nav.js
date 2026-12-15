/* ---------- navigation: Today, four areas, profile pages ---------- */
const ICON={today:'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',make:'M3 15h18v4H3zM6 15V9l3-3h6l3 3v6M9 9h6',buy:'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.1M17 19a2 2 0 1 0 0-.1',sell:'M4 19V5M4 19h16M8 15l3-4 3 2 5-6',team:'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2 20c0-3 3-5 6-5s6 2 6 5M16 15c3 0 6 2 6 5'};
const AREAS={make:['Make','Kilns, production and lab quality.',[['production','Production'],['kilns','Kilns'],['quality','Quality lab'],['signals','Kiln 2 signals (PLC)']]],
 buy:['Buy','Iron ore, coal and dolomite coming in, and who supplies them.',[['suppliers','Suppliers'],['inbound','Trucks and permits'],['feed','Fed by source'],['prices','Prices']]],
 sell:['Sell','What leaves the plant, to whom, and in what condition.',[['buyers','Buyers'],['dispatch','Dispatch and stock'],['quality','Quality sent']]],
 team:['Team and data','Who posts what, and how complete the data is.',[['people','People'],['health','Data health'],['names','Name cleaning']]]};
const VMAP={'make-production':'production','make-kilns':'kilns','make-quality':'quality','make-signals':'signals','buy-suppliers':'suppliers','buy-inbound':'material','buy-feed':'feedsrc','buy-prices':'prices',
 'sell-buyers':'buyers','sell-dispatch':'dispatch','sell-quality':'sentq','team-people':'people','team-health':'health','team-names':'names'};
const KINDS={supplier:'Supplier',buyer:'Buyer',person:'Person',kiln:'Kiln',material:'Material',permit:'Permit',truck:'Truck'};
const NAV=[['today','Today'],['make','Make'],['buy','Buy'],['sell','Sell'],['team','Team and data']];
const navHTML=NAV.map(([k,l])=>`<button type="button" data-page="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${ICON[k]}"/></svg><span>${l}</span></button>`).join('');
$('#nav').innerHTML=navHTML;$('#tabbar').innerHTML=navHTML;
const goPage=e=>{const b=e.target.closest('button[data-page]');if(b)location.hash=b.dataset.page};$('#nav').onclick=goPage;$('#tabbar').onclick=goPage;
addEventListener('hashchange',route);
const NEED={today:['x_prod','x_q','x_ev','x_stock','x_sales','core'],production:['x_prod','x_dpr','x_feed'],kilns:['x_q','x_dpr','x_ev'],quality:['x_q','x_ph'],material:['x_trk','core'],dispatch:['x_sales','x_stock'],
 health:['core','x_q','x_prod','x_sales','x_trk','x_dpr','x_feed','x_stock','x_ev','x_ph'],signals:['plc_meta','plc_10m','x_ev'],suppliers:['x_trk','core','x_price','x_cons'],feedsrc:['x_cons'],prices:['x_price','core'],
 buyers:['x_sales','x_dq'],sentq:['x_dq'],people:[],names:[],
 supplier:['x_trk','core','x_price','x_cons'],buyer:['x_sales','x_dq'],person:[],kiln:['x_q','x_dpr','x_cons','x_ev','x_feed'],material:['x_trk','core','x_price','x_sales','x_cons','x_stock'],permit:['core','x_trk'],truck:['x_trk','x_sales','x_dq']};
const slugify=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
function parseHash(){const h=location.hash.slice(1);if(!h||h==='today')return{page:'today'};
  if(AREAS[h])return{page:h+'-'+AREAS[h][2][0][0],area:h};
  const a=h.split('-')[0];if(AREAS[a]&&VMAP[h])return{page:h,area:a};
  if(KINDS[a])return{page:'profile',kind:a,id:h.slice(a.length+1)};return{page:'today'}}
let routeN=0;const VIEW={},AFTER={};let CUR={};
async function route(){const R=parseHash();CUR=R;const my=++routeN;G.page=R.page==='profile'?'p-'+R.kind:R.page;
  const navk=R.page==='today'?'today':R.area||({supplier:'buy',permit:'buy',material:'buy',truck:'buy',buyer:'sell',person:'team',kiln:'make'}[R.kind]);
  document.querySelectorAll('#nav button,#tabbar button').forEach(b=>b.setAttribute('aria-current',b.dataset.page===navk?'page':'false'));
  const key=R.page==='profile'?R.kind:R.page==='today'?'today':VMAP[R.page];
  let title='Today',sub='',tabs='';
  if(R.area){title=AREAS[R.area][0];sub=AREAS[R.area][1];tabs=`<div class="tabs2 subtabs" role="tablist">${AREAS[R.area][2].map(([k,l])=>`<a role="tab" href="#${R.area}-${k}" aria-selected="${R.page===R.area+'-'+k}">${l}</a>`).join('')}</div>`}
  if(R.page==='profile'){title=KINDS[R.kind];sub=''}
  if(R.page==='profile'){if(!G.saved)G.saved=[G.from,G.to];G.from='2025-11-01';G.to=todayLocal()}else if(G.saved){[G.from,G.to]=G.saved;G.saved=null}
  $('#ptitle').textContent=title;$('#psub').textContent=sub;$('#subtabs').innerHTML=tabs;syncPick();
  const need=['entities',...(NEED[key]||[])];
  if(!need.every(n=>D[n]))$('#page').innerHTML='<div class="card"><div class="empty">Loading the plant data…</div></div>';
  try{await Promise.all(need.map(load))}catch(e){$('#page').innerHTML='<div class="card"><div class="empty">The data could not be loaded. Reload the page to try again.</div></div>';return}
  if(my!==routeN)return;Object.keys(EX).forEach(k=>delete EX[k]);
  let html;try{html=R.page==='profile'?PROFILE[R.kind](R.id):VIEW[key]()}catch(e){console.error(e);html=`<div class="card"><div class="empty">This page could not be shown.</div></div>`}
  if(R.page==='profile'&&!html)html=`<div class="card"><div class="empty">Nothing in the data matches this link. <a class="lk" href="#today">Back to Today</a></div></div>`;
  $('#page').innerHTML=html;document.querySelectorAll('section.ex').forEach(c=>{renderCtl(c.id);drawEx(c.id)});
  const af=R.page==='profile'?AFTER['p_'+R.kind]:AFTER[key];af&&af(R.id);window.scrollTo(0,0)}
const ro=new ResizeObserver(()=>{clearTimeout(ro.t);ro.t=setTimeout(()=>{Object.keys(EX).forEach(drawEx);if(CUR.page==='make-signals'&&window.drawPLC)drawPLC()},150)});ro.observe($('#page'));
// sortable list tables
document.addEventListener('click',e=>{const th=e.target.closest('table.sortable th[data-s]');if(!th)return;const tb=th.closest('table'),i=[...th.parentNode.children].indexOf(th),num=th.classList.contains('r');
  const dir=th.dataset.dir==='desc'?'asc':'desc';tb.querySelectorAll('th').forEach(x=>delete x.dataset.dir);th.dataset.dir=dir;const body=tb.tBodies[0];
  [...body.rows].sort((a,b)=>{let x=a.cells[i].dataset.v??a.cells[i].textContent,y=b.cells[i].dataset.v??b.cells[i].textContent;if(num){x=parseFloat(x);y=parseFloat(y);x=isNaN(x)?-Infinity:x;y=isNaN(y)?-Infinity:y}return (x<y?-1:x>y?1:0)*(dir==='asc'?1:-1)}).forEach(r=>body.appendChild(r))});
// links to profile pages
const ENT={};function entIndex(){if(ENT.ok)return;const E=D.entities;ENT.sup=new Map(E.suppliers.map(s=>[s.name,s]));ENT.buy=new Map(E.buyers.map(b=>[b.name,b]));ENT.ok=1}
const lkS=n=>{entIndex();const e=n&&ENT.sup.get(n);return e?`<a class="lk" href="#supplier-${e.id}">${esc(n)}</a>`:esc(n||'—')};
const lkB=n=>{entIndex();const e=n&&ENT.buy.get(n);return e?`<a class="lk" href="#buyer-${e.id}">${esc(n)}</a>`:esc(n||'—')};
const lkT=p=>p?`<a class="lk" href="#truck-${esc(p.toLowerCase())}">${esc(p)}</a>`:'—';
const lkM=m=>m?`<a class="lk" href="#material-${slugify(m)}">${esc(m)}</a>`:'—';
const lkP=k=>k?`<a class="lk" href="#permit-${esc(k.toLowerCase())}">${esc(k)}</a>`:'—';
const lkK=k=>`<a class="lk" href="#kiln-${k.toLowerCase()}">${esc(kname(k))}</a>`;

/* ---------- search ---------- */
let SIDX=null;
async function buildSearch(){if(SIDX)return SIDX;await Promise.all(['entities','core','x_trk','x_sales'].map(load));entIndex();const E=D.entities;const out=[];
  E.suppliers.forEach(s=>out.push({k:'supplier',id:s.id,name:s.name,sub:`${s.role==='trader'?'Trader':'Mine or source'} · ${s.mats.join(', ')}`,alt:s.spell.join(' ')}));
  E.buyers.forEach(b=>out.push({k:'buyer',id:b.id,name:b.name,sub:`Buyer · ${b.lines} sales lines`,alt:b.spell.join(' ')}));
  E.people.forEach(p=>out.push({k:'person',id:p.id,name:p.name,sub:`Person · ${p.role}`,alt:p.written||''}));
  ['Iron ore','Coal','Dolomite','Sponge iron','Dolochar','ESP dust','Iron ore fines','Low-mag'].forEach(m=>out.push({k:'material',id:slugify(m),name:m,sub:'Material',alt:''}));
  ['K-01','K-02'].forEach(k=>out.push({k:'kiln',id:k.toLowerCase(),name:kname(k),sub:'Kiln',alt:k}));
  D.core.permits.forEach(p=>out.push({k:'permit',id:p.key.toLowerCase(),name:p.key,sub:`Permit · ${p.m||''} · ${p.mine||''}`,alt:(p.l||'')+' '+(p.i||'')}));
  const tr=d3.rollup([...D.x_trk.map(r=>r.truck),...D.x_sales.map(r=>r.veh)].filter(Boolean),v=>v.length,x=>x);
  [...tr].forEach(([p,n])=>out.push({k:'truck',id:p.toLowerCase(),name:p,sub:`Truck · ${n} trips`,alt:''}));
  out.forEach(o=>o.hay=(o.name+' '+o.alt).toLowerCase().replace(/[^a-z0-9 ]/g,''));return SIDX=out}
const qin=$('#q'),qres=$('#qres');
qin.addEventListener('focus',()=>buildSearch());
qin.addEventListener('input',async()=>{const v=qin.value.trim().toLowerCase().replace(/[^a-z0-9 ]/g,'');if(v.length<2){qres.hidden=true;return}
  const I=await buildSearch();const words=v.split(/\s+/);const hits=I.filter(o=>words.every(w=>o.hay.includes(w))).sort((a,b)=>(a.name.toLowerCase().startsWith(v)?0:1)-(b.name.toLowerCase().startsWith(v)?0:1)||a.name.length-b.name.length).slice(0,12);
  qres.innerHTML=hits.length?hits.map(h=>`<a class="o" href="#${h.k}-${esc(h.id)}"><span>${esc(h.name)}</span><span class="muted">${esc(h.sub)}</span></a>`).join(''):'<div class="muted" style="padding:8px">Nothing matches.</div>';qres.hidden=false});
qres.addEventListener('click',e=>{if(e.target.closest('a')){qres.hidden=true;qin.value='';qin.blur()}});
document.addEventListener('click',e=>{if(!e.target.closest('.srch'))qres.hidden=true});
qin.addEventListener('keydown',e=>{if(e.key==='Enter'){const a=qres.querySelector('a');if(a){location.hash=a.getAttribute('href').slice(1);qres.hidden=true;qin.value=''}}if(e.key==='Escape'){qres.hidden=true;qin.blur()}});

