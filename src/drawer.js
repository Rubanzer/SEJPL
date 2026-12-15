/* ---------- drawer ---------- */
const drawer=$('#drawer'),scrim=$('#scrim');let lastFocus=null;
function closeD(){drawer.hidden=true;scrim.hidden=true;lastFocus&&lastFocus.focus()}
$('#dclose').onclick=closeD;scrim.onclick=closeD;
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#lightbox').hidden)$('#lightbox').hidden=true;else if(!drawer.hidden)closeD()}});
$('#lightbox').onclick=()=>$('#lightbox').hidden=true;
function table(cols,rows){return '<div class="scroll"><table class="t"><thead><tr>'+cols.map(c=>`<th class="${c.n?'r':''}">${esc(c.h)}</th>`).join('')+'</tr></thead><tbody>'+
  rows.map(r=>'<tr>'+cols.map(c=>{const v=r[c.f];return `<td class="${c.n?'r n':''}">${esc(v==null||v===''?'—':c.fmt?c.fmt(v):v)}</td>`}).join('')+'</tr>').join('')+'</tbody></table></div>'}
async function openInfo(o){lastFocus=document.activeElement;$('#dtitle').textContent=o.title;$('#dvalue').textContent=o.value||'';
  let h='';if(o.meaning)h+=`<div><h3>What it means</h3><p>${esc(o.meaning)}</p></div>`;if(o.how)h+=`<div><h3>How it is worked out</h3><p>${esc(o.how)}</p></div>`;
  if(o.warn)h+=`<div><span class="badge warn">Check</span> <span style="font-size:13px">${esc(o.warn)}</span></div>`;
  if(o.rows&&o.rows.length)h+=`<div><h3>Records${o.rows.length>80?' (first 80 of '+f0(o.rows.length)+')':' ('+o.rows.length+')'}</h3>${table(o.cols,o.rows.slice(0,80))}</div>`;
  const src=[...new Set(o.src||[])];
  h+=`<div><h3>Original ${src.length===1?'source':'sources'} (${src.length})</h3><div id="srcs" style="display:grid;gap:12px">${src.length?'<p class="note">Loading the originals…</p>':'<p class="note">No single source file: this figure is calculated from the records above.</p>'}</div></div>`;
  $('#dbody').innerHTML=h;drawer.hidden=false;scrim.hidden=false;$('#dclose').focus();
  if(!src.length)return;await loadDocs();$('#srcs').innerHTML=src.slice(0,12).map(srcCard).join('')+(src.length>12?`<p class="note">${src.length-12} more sources not shown. Narrow the period or filters to see them.</p>`:'');fillImgs($('#srcs'))}
const packs={};const pack=k=>packs[k]||(packs[k]=fetch('p/'+k+'.json').then(r=>{if(!r.ok)throw 0;return r.json()}));
function fillImgs(root){root.querySelectorAll('img[data-img]').forEach(im=>{const[k,n]=im.dataset.img.split('#');pack(k).then(p=>{if(p[n])im.src='data:image/webp;base64,'+p[n]}).catch(()=>{im.replaceWith(Object.assign(document.createElement('pre'),{textContent:'The photo could not be loaded. Reload and try again.'}))})})}
let LINKS={};fetch('data/links.json').then(r=>r.ok?r.json():{}).then(j=>{for(const[k,v]of Object.entries(j||{}))if(/^https:\/\//.test(v))LINKS[k]=v}).catch(()=>{});
function srcCard(id){const d=DOCS[id];if(!d)return `<div class="src"><div class="meta">${esc(id)}<span class="path">Not in the document register.</span></div></div>`;
  const kind={'text message':'Text message','image':'Photo of a sheet','pdf':'PDF','excel':'Excel file','photo':'Material photo'}[d.kind]||d.kind;
  let h=`<div class="src"><div class="meta"><div class="top"><span class="badge n0">${esc(kind)}</span><b>${esc(d.type||'')}</b></div><div>${esc(d.chat)} group · ${esc(d.by||'unknown sender')} · ${esc(d.at)}</div>`+(d.title?`<div>${esc(d.title)}</div>`:'')+
   (d.path?`<div class="path">File: SEJPL / ${esc(d.path.replace(/\\/g,' / '))}</div>`:`<div class="path">Message in the "${esc(d.chat)}" chat export</div>`)+`</div>`;
  if(d.note)h+=`<div class="nt">Reading note: ${esc(d.note)}</div>`;
  if(d.img)h+=`<img data-img="${esc(d.img)}" alt="${esc(d.type||'Original document')}">`;
  if(d.text)h+=`<pre>${esc(d.text)}</pre>`;
  if(d.kind==='excel')h+=`<pre>Excel daily production report. The figures were read from its cells; open the file from the SEJPL folder to see it.</pre>`;
  h+=`<div class="acts">`+(d.img?`<button class="btn p" data-zoom>View full size</button>`:'')+(LINKS[d.file]?`<a class="btn" href="${esc(LINKS[d.file])}" target="_blank" rel="noopener">Open in Google Drive</a>`:'')+(d.path?`<button class="btn" data-copy="${esc(d.path)}">Copy file path</button>`:'')+`</div></div>`;return h}
document.addEventListener('click',e=>{
  const zb=e.target.closest('[data-zoom]');const im=e.target.closest('.src img')||(zb&&zb.closest('.src').querySelector('img'));if(im){if(im.src){$('#lbimg').src=im.src;$('#lightbox').hidden=false}return}
  const cp=e.target.closest('[data-copy]');if(cp){navigator.clipboard.writeText(cp.dataset.copy).then(()=>cp.textContent='Copied').catch(()=>cp.textContent='Copy blocked');return}
  const k=e.target.closest('[data-info]');if(k&&k.dataset.info!=='x'){const[fn,...a]=k.dataset.info.split('|');INFO[fn]&&INFO[fn](...a)}});

