const $=(s,e=document)=>e.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f0=d3.format(',.0f'),f1=d3.format(',.1f'),f2=d3.format(',.2f'),f3=d3.format('.3f');
const nf=(v,f=f1)=>v==null||isNaN(v)?'—':f(v);
const pD=d3.utcParse('%Y-%m-%d'),pM=d3.utcParse('%Y-%m');
const dl=s=>s?d3.utcFormat('%-d %b %Y')(pD(String(s).slice(0,10))):'—';
const ds_=s=>s?d3.utcFormat('%-d %b')(pD(String(s).slice(0,10))):'—';
const ml=s=>d3.utcFormat('%b %Y')(pM(s));
const addD=(iso,k)=>new Date(Date.parse(iso)+k*864e5).toISOString().slice(0,10);
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5)+1;
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const PAL=['--c1','--c2','--c3','--c4','--c5','--c6','--c7','--c8'];
const KILN={'K-01':'Kiln 1','K-02':'Kiln 2','Both':'Both kilns'};
const kname=v=>KILN[v]||v;
const todayLocal=()=>{const t=new Date();return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`};
const I={
 warn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/></svg>',
 down:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7l6 6 4-4 6 6M20 10v5h-5"/></svg>',
 tool:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 6a4 4 0 0 0 5 5l-8 8-3-3 8-8a4 4 0 0 0-2-2z"/></svg>',
 doc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/></svg>',
 ok:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12l5 5 9-10"/></svg>',
 go:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 6l6 6-6 6"/></svg>',
 tune:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
 line:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 17l5-6 4 3 8-9"/></svg>',
 bars:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 20V11M10 20V5M15 20v-7M20 20V8"/></svg>',
 table:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M3 14.5h18M9 5v14"/></svg>'};
const info=t=>`<span class="info" tabindex="0" aria-label="About this">?<span class="pop">${esc(t)}</span></span>`;

/* ---------- data ---------- */
const D={};const loading={};
const load=n=>loading[n]||(loading[n]=fetch('data/'+n+'.json').then(r=>{if(!r.ok)throw new Error(n);return r.json()}).then(j=>D[n]=j));
let DOCS=null,docsP=null;const loadDocs=()=>docsP||(docsP=fetch('data/docs.json').then(r=>r.json()).then(d=>DOCS=d));

/* ---------- period and kiln ---------- */
const G={from:null,to:null,kiln:'all',preset:'90',page:'today',latest:null,earliest:null};
const inRange=d=>d&&d>=G.from&&d<=G.to;
const kilnOK=k=>G.kiln==='all'||k===G.kiln||k==='Both';
const PRESETS=[['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days'],['182','Last 6 months'],['365','Last 12 months'],['all','All data']];
function setPreset(p){G.preset=p;G.to=G.latest;G.from=p==='all'?G.earliest:addD(G.latest,-(+p-1));syncPick();route()}
function syncPick(){
  $('#periodtxt').textContent=G.preset?PRESETS.find(x=>x[0]===G.preset)[1]:`${ds_(G.from)} – ${ds_(G.to)}`;
  $('#kilntxt').textContent=G.kiln==='all'?'Both kilns':kname(G.kiln);
  $('#periodp').innerHTML=PRESETS.map(([k,l])=>`<button class="o" type="button" data-p="${k}" aria-pressed="${G.preset===k}">${l}<span class="muted">${k==='all'?'':''}</span></button>`).join('')+
   `<div class="cust"><span class="lbl" style="grid-column:1/-1">Custom dates</span><input type="date" id="from" value="${G.from}" min="${G.earliest}" max="${G.latest}" aria-label="From"><input type="date" id="to" value="${G.to}" min="${G.earliest}" max="${G.latest}" aria-label="To"><button class="btn p" type="button" id="applyd">Apply</button></div>`;
  $('#kilnp').innerHTML=[['all','Both kilns'],['K-01','Kiln 1'],['K-02','Kiln 2']].map(([k,l])=>`<button class="o" type="button" data-k="${k}" aria-pressed="${G.kiln===k}">${l}</button>`).join('');
  $('#picks').hidden=['today','team-health','team-names','team-people','make-signals','buy-suppliers'].includes(G.page)||G.page.startsWith('p-');$('#dd-kiln').hidden=!['make-production','make-kilns','make-quality'].includes(G.page);
}
$('#periodp').onclick=e=>{const b=e.target.closest('[data-p]');if(b){$('#dd-period').open=false;setPreset(b.dataset.p)}
  if(e.target.id==='applyd'){const a=$('#from').value,b2=$('#to').value;if(a&&b2&&a<=b2){G.from=a;G.to=b2;G.preset='';$('#dd-period').open=false;syncPick();route()}}};
$('#kilnp').onclick=e=>{const b=e.target.closest('[data-k]');if(b){G.kiln=b.dataset.k;$('#dd-kiln').open=false;syncPick();route()}};
document.addEventListener('click',e=>{document.querySelectorAll('details.dd[open],details.ms[open]').forEach(d=>{if(!d.contains(e.target))d.open=false})});

/* ---------- explorer ---------- */
