/* ---------- chat ---------- */
const chat=$('#chat'),log=$('#clog');let hist=[],busy=false;
document.querySelectorAll('[data-ask]').forEach(b=>b.onclick=()=>{chat.hidden=false;$('#cin').focus()});$('#cclose').onclick=()=>chat.hidden=true;
$('#sugg').onclick=e=>{const b=e.target.closest('button');if(b){$('#cin').value=b.textContent;ask()}};
$('#cform').onsubmit=e=>{e.preventDefault();ask()};
$('#cin').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();ask()}});
const CHATDS={quality:['q','Cooler discharge lab tests every 2 h: d,t,k(K-01/K-02),camp,cday(campaign day),fe(Fe(M)%),nm(non-magnetic%),mag,s(sulphur%),fuse,conf,doc'],
 product_house:['ph','Product house hourly tests: d,t,k,cday,fe,s,fuse,doc'],dpr:['dpr','Excel daily production reports per kiln: d,k,cday,feed(t/h),y(yield%),coal(t/t),ore(t/t),dolo,lumps,fines,sp(sponge t),lm,loss(min),doc'],
 production:['prod','Daily production by grade (both kilns): d,a,b,f(fines),lm(low-mag),t(total) tonnes,doc'],feed:['feed','Weigh feeder totalizer: d,k,wf,m(material),q(t),doc'],events:['ev','Process events: d,k,ty(type),g(grade),det,doc'],
 trucks:['trk','Raw material trucks sampled by the lab: d,m(material),mine(mine or source, names cleaned),tr(trader, if any),nc(name confidence high/medium),how(how the name was set),raw(name as written),size,fe(Fe(T)%),ash,fc,vm,mo(moisture%),loi,truck(plate),doc'],
 sales:['sales','Dispatch lines: d,p(product),buyer(cleaned),braw(as written),dest,q(t),trips,veh(plate),doc'],despatch_quality:['dq','Despatch quality tests per truckload: d,p,buyer,fe(Fe(M)%),s,nm,q(t),veh,doc'],
 fed_by_source:['cons','Feed by source from Excel daily production reports: d,k,m(material),mine,q(t),days(1 or 2 if the report covers two days),doc'],stock:['stock','Shed stock: d,p,o,i,x,c tonnes,doc'],
 permits:['core.permits','Permits: key,m,mine,trader,q,lifted,bal,pct,date,valid,last,src'],prices:['price','Landed price sheets: d,m,mine,tr(trader),size,basic,freight,landed (Rs/t),period,doc'],
 plc_tests:['plc.tests','Kiln 2 lab tests 4-21 Jul 2026 joined to PLC: d,ts,fe,nm,dev(hood inlet 2h mean minus 24h mean, deg C, 1h before test),doc'],plc_feeders:['plc.feed','Kiln 2 weigh feeders per day: d,wf,plc(t from PLC),tot(t from totalizer photo),doc']};
async function dsRows(name){const [f]=CHATDS[name];if(f.startsWith('plc.')){await load('plc_meta');return D.plc_meta[f.slice(4)].map(r=>r.d?r:{d:r.ts.slice(0,10),...r})}if(f.startsWith('core.')){await load('core');return D.core[f.slice(5)]}await load('x_'+f);return D['x_'+f]}
const TOOLS=[
 {name:'query',description:'Get rows from one dataset. Datasets: '+Object.entries(CHATDS).map(([k,v])=>k+' = '+v[1]).join('; ')+'. Dates YYYY-MM-DD. Each row carries doc (or src), the id of its source document.',
  inputSchema:{type:'object',properties:{dataset:{type:'string',enum:Object.keys(CHATDS)},from:{type:'string'},to:{type:'string'},contains:{type:'object',description:'field to text it must contain, case-insensitive'},limit:{type:'number',description:'max rows returned, default 150, at most 400'}},required:['dataset']},
  execute:async({dataset,from,to,contains,limit})=>{let r=await dsRows(dataset);if(!r)throw new Error('unknown dataset');
   if(from)r=r.filter(x=>x.d&&x.d>=from);if(to)r=r.filter(x=>x.d&&x.d.slice(0,to.length)<=to);
   if(contains)for(const[k,v]of Object.entries(contains))r=r.filter(x=>String(x[k]??'').toLowerCase().includes(String(v).toLowerCase()));
   return{total_rows:r.length,rows:r.slice(-Math.min(400,limit||150)).map(x=>x.src?{...x,src:x.src.slice(0,3)}:x)}}},
 {name:'summarise',description:'Average, total, count, min and max of one numeric field, grouped by up to two fields (e.g. k, camp, p, buyer, m, src, or month). Use this rather than many rows.',
  inputSchema:{type:'object',properties:{dataset:{type:'string',enum:Object.keys(CHATDS)},field:{type:'string'},group_by:{type:'array',items:{type:'string'},description:'fields; use "month" or "week" for time'},from:{type:'string'},to:{type:'string'},contains:{type:'object'}},required:['dataset','field']},
  execute:async({dataset,field,group_by=[],from,to,contains})=>{let r=await dsRows(dataset);if(from)r=r.filter(x=>x.d&&x.d>=from);if(to)r=r.filter(x=>x.d&&x.d.slice(0,to.length)<=to);
   if(contains)for(const[k,v]of Object.entries(contains))r=r.filter(x=>String(x[k]??'').toLowerCase().includes(String(v).toLowerCase()));
   const key=x=>group_by.map(g=>g==='month'?String(x.d).slice(0,7):g==='week'?weekOf(x.d):String(x[g]??'none')).join(' | ');
   const g=d3.rollups(r.filter(x=>x[field]!=null),v=>({n:v.length,mean:+d3.mean(v,x=>x[field]).toFixed(3),sum:+d3.sum(v,x=>x[field]).toFixed(2),min:d3.min(v,x=>x[field]),max:d3.max(v,x=>x[field]),docs:[...new Set(v.map(x=>x.doc||(x.src||[])[0]).filter(Boolean))].slice(-3)}),key);
   return{groups:g.slice(0,300).map(([k,v])=>({group:k||'all',...v}))}}},
 {name:'get_document',description:'Read one source document by id: group, sender, time, type, reading notes and its text if it is a message or PDF.',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id']},
  execute:async({id})=>{await loadDocs();const d=DOCS[id];if(!d)throw new Error('no such document');return{...d,text:d.text?d.text.slice(0,2500):undefined,img:undefined}}},
 {name:'search_messages',description:'Search WhatsApp message and PDF text behind the data for words, e.g. "shutdown", "kiln 1 stopped", "accretion".',inputSchema:{type:'object',properties:{text:{type:'string'},limit:{type:'number'}},required:['text']},
  execute:async({text,limit})=>{await loadDocs();const q=text.toLowerCase().split(/\s+/).filter(Boolean);const out=[];
   for(const[id,d]of Object.entries(DOCS)){const tl=((d.text||'')+' '+(d.type||'')+' '+(d.title||'')).toLowerCase();if(q.every(w=>tl.includes(w)))out.push({id,at:d.at,chat:d.chat,by:d.by,snippet:(d.text||d.title||'').slice(0,300)})}
   out.sort((a,b)=>a.at<b.at?1:-1);return{matches:out.length,top:out.slice(0,Math.min(25,limit||15))}}}];
const SYS=()=>`You answer questions about SEJPL, a coal-based sponge iron plant with two rotary kilns (K-01 = Kiln 1, K-02 = Kiln 2), for the plant owner, who is not a metallurgist. Use the tools to get data; never guess a number. Production day runs 10:00 to 10:00. Fe(M) = metallic iron % (higher is better); non-magnetic % of kiln discharge (lower is better); magnetic = 100 - non-magnetic; Fe(T) = total iron in ore; ash/FC = coal ash and fixed carbon; campaign = a run of a kiln between relinings, campaign day = days into it. A-grade/B-grade are sponge quality classes; fines = small sponge; low-mag = reject; dolochar = burnt coal char; ESP dust = chimney filter dust. Newest data: ${G.latest}. The person is currently looking at ${G.from} to ${G.to}${G.kiln==='all'?'':' for '+kname(G.kiln)}; use that period unless they name another. Answer in short plain sentences with units. After each figure or claim cite the source documents used, written exactly as [[doc:ID]] with ids from doc, src or docs fields. Supplier and buyer names in the data are cleaned: spelling variants were merged, and some truck rows took the name written above them on the same sheet (nc=medium); say so when it matters. PLC data exists only for Kiln 2 (identified from feeder totals, still to be confirmed by the plant), 4 to 21 July 2026; correlations found there are moderate (about 0.4) and come from 18 days, so never present them as proven causes. If the data cannot answer, say what is missing. No markdown headings, tables or emoji.`;
function addMsg(cls,text){const d=document.createElement('div');d.className='msg '+cls;d.textContent=text;log.appendChild(d);log.scrollTop=log.scrollHeight;return d}
function renderAnswer(el,text){el.replaceChildren();const parts=text.split(/(\[\[doc:[^\]]+\]\])/g);let n=0;const seen={};
  for(const p of parts){const m=p.match(/^\[\[doc:([^\]]+)\]\]$/);if(m){const id=m[1].trim();if(!(id in seen))seen[id]=++n;const b=document.createElement('button');b.className='cite';b.type='button';b.textContent='source '+seen[id];b.title=id;b.dataset.info='doc|'+id;el.appendChild(b)}else el.appendChild(document.createTextNode(p.replace(/\*\*/g,'')))}}
let samplerP=null;const sampler=()=>samplerP||(samplerP=(window.claude&&window.claude.use?window.claude.use('sample'):Promise.resolve(null)).catch(()=>null));
async function remoteAsk(messages,onStep){const tools=TOOLS.map(t=>({name:t.name,description:t.description,input_schema:t.inputSchema}));let msgs=messages.map(m=>({role:m.role,content:m.content}));
  for(let i=0;i<10;i++){const r=await fetch('api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({system:SYS(),messages:msgs,tools})});
    if(!r.ok)throw new Error('The chat service answered '+r.status);const j=await r.json();const uses=j.content.filter(c=>c.type==='tool_use');const text=j.content.filter(c=>c.type==='text').map(c=>c.text).join('');
    if(!uses.length)return text;msgs.push({role:'assistant',content:j.content});const res=[];
    for(const u of uses){onStep(u.name);let out;try{out=JSON.stringify(await TOOLS.find(t=>t.name===u.name).execute(u.input))}catch(e){out='Error: '+e.message}res.push({type:'tool_result',tool_use_id:u.id,content:out.slice(0,60000)})}
    msgs.push({role:'user',content:res})}throw new Error('Too many steps')}
async function ask(){const q=$('#cin').value.trim();if(!q||busy||!G.latest)return;busy=true;$('#cin').value='';$('#sugg').hidden=true;
  addMsg('u',q);hist.push({role:'user',content:q});const a=addMsg('a','Thinking…');const step=t=>{a.textContent={query:'Reading the plant data…',summarise:'Working out the figures…',get_document:'Opening a source document…',search_messages:'Searching the messages…'}[t]||'Working…'};
  try{const s=await sampler();let text;
    if(s){const tools=TOOLS.map(t=>({...t,execute:async inp=>{step(t.name);return t.execute(inp)}}));const msgs=hist.map((m,i)=>i===0?{role:'user',content:SYS()+'\n\nQuestion: '+m.content}:m);
      const r=await s(msgs,{tools,cache:false,modelTier:'default',onText:({text})=>renderAnswer(a,text)});text=r.text}
    else text=await remoteAsk(hist,step);
    renderAnswer(a,text);hist.push({role:'assistant',content:text})}
  catch(e){hist.pop();a.textContent=e&&e.code==='rate_limited'?'Too many questions just now. Wait a minute and ask again.':e&&e.code==='not_granted'?'Chat was not allowed for this page.':'The answer could not be fetched. '+(e&&e.message?e.message:'')}
  busy=false;log.scrollTop=log.scrollHeight}
