import pickle,pandas as pd,numpy as np,json,re,os
t=pickle.load(open('/home/claude/db/tables.pkl','rb'))
def S(x): return None if x is None or (isinstance(x,float) and np.isnan(x)) or (x is pd.NaT) else x
def num(x,r=2):
    try:
        v=float(x)
        return None if np.isnan(v) else round(v,r)
    except: return None
def ds(x):
    if x is None: return None
    try:
        if pd.isna(x): return None
    except: pass
    return str(x)[:10]
def ids(series, cap=12):
    out=[]
    for v in series:
        if v is None or (isinstance(v,float) and np.isnan(v)): continue
        for p in str(v).split(';'):
            p=p.strip()
            if p and p not in out: out.append(p)
    return out[:cap]
B={}
# production
b=t['prod_daily_bunker'].sort_values('production_date')
B['production']=[dict(d=ds(r.production_date),a=num(r.a_grade_mt),b=num(r.b_grade_mt),f=num(r.fines_mt),t=num(r.total_mt),lm=num(r.low_mag_mt),
    note=S(r.check_note),src=ids([r.doc_id])) for r in b.itertuples()]
# cd daily
l=t['lab_cd_2hourly'].copy(); l['d']=l.report_date.astype(str).str[:10]
cd=[]
for (d,k),g in l.groupby(['d','kiln']):
    cd.append(dict(d=d,k=k,fe=num(g.fe_m_pct.mean()),nm=num(g.n_mag_pct.mean()),s=num(g.s_pct.mean(),3),n=int(g.fe_m_pct.count()),
        med=int((g.confidence=='medium').sum()),src=ids(list(g.doc_sheet)+list(g.doc_text),8)))
B['cd']=cd
# cd 2-hourly raw for drill (only fields)
B['cd2']=[dict(d=r.d,k=r.kiln,t=str(r.sample_dt)[11:16],fe=num(r.fe_m_pct),nm=num(r.n_mag_pct),s=num(r.s_pct,3),c=r.confidence,
   fs=S(r.fe_m_source),note=S(r.check_note)) for r in l.itertuples()]
# dpr
dp=t['prod_dpr_kiln_daily']
B['dpr']=[dict(d=ds(r.report_date),k=r.kiln,cday=num(r.campaign_day,0),feed=num(r.feed_rate_tph),y=num(r.yield_pct),coal=num(r.sp_coal_t_per_t),
   ore=num(r.sp_iron_t_per_t),sp=num(r.sponge_total_mt),loss=num(r.feed_loss_min,0),src=ids([r.doc_id])) for r in dp.itertuples()]
# stock (dedupe date+product, prefer high confidence, last)
s=t['stock_sponge_shed_daily'].copy(); s['d']=s.report_date.astype(str).str[:10]
s['rk']=(s.confidence=='high').astype(int)
s=s.sort_values(['d','product','rk']).groupby(['d','product']).tail(1)
B['stock']=[dict(d=r.d,p=r.product,o=num(r.opening_mt),i=num(r.bunker_unloading_mt),x=num(r.despatch_mt),c=num(r.closing_mt),
   err=num(r.balance_error_mt),conf=S(r.confidence),src=ids([r.doc_id])) for r in s.itertuples()]
# sales
sl=t['sales_dispatch_line']
B['sales']=[dict(d=ds(r.sale_date),p=r.product,buyer=S(r.buyer),dest=S(r.destination),veh=S(r.vehicle_no),trips=num(r.trips,0),q=num(r.qty_mt),
   conf=S(r.confidence),note=S(r.check_note),src=ids([r.doc_id])) for r in sl.itertuples()]
# landed
lp=t['proc_landed_price']; lp=lp[lp.landed_price.notna()]
B['landed']=[dict(d=ds(r.period_to),m=r.material,src_label=S(r.source) or S(r.mine) or S(r.source_mine_raw),trader=S(r.trader),size=S(r.size),
   lifted=num(r.lifted_qty),basic=num(r.basic_price,0),freight=num(r.freight,0),landed=num(r.landed_price,0),period=S(r.period_raw),
   conf=S(r.confidence),note=S(r.check_note),src=ids([r.doc_id])) for r in lp.itertuples()]
# permits
pm=t['permit']; snap=t['permit_register_snapshot']; vs=t['permit_vehicle_status_daily']; ml=t['permit_monthly_lifting']
pdocs={}
for df in (snap,vs,ml):
    for k,g in df.groupby('permit_key'):
        pdocs.setdefault(k,[]).extend(g.sort_values(g.columns[0]).doc_id.tolist())
perm=[]
for r in pm.itertuples():
    q=num(r.permit_qty); lf=num(r.lifted_mt)
    pct=round(100*lf/q,1) if q and lf is not None else None
    chk=None
    if pct is not None and pct>102: chk='Lifted is more than the permit quantity; sent for review'; pct=None
    perm.append(dict(key=r.permit_key,l=S(r.l_no),i=S(r.i_no),m=S(r.material),mine=S(r.mine),trader=S(r.trader),q=q,lifted=lf,bal=num(r.balance_mt),
      pct=pct,date=ds(r.permit_date),valid=ds(r.validity) or ds(r.valid_to),last=ds(r.last_reported),transporter=S(r.transporter),
      conflicts=S(r.conflicts),chk=chk,src=ids(pdocs.get(r.permit_key,[])[::-1],10)))
B['permits']=perm
# trucks (truck rows)
rt=t['rm_receipt_truck']; rt=rt[rt.row_type=='truck'].copy()
rt['mo']=rt.receipt_date.astype(str).str[:7]; rt['srcl']=rt.mine.fillna(rt.trader).fillna('Unknown')
B['trucks']=[dict(mo=mo,m=m,s=sname,n=int(len(g)),src=ids(g.doc_id[::-1],6)) for (mo,m,sname),g in rt.groupby(['mo','material','srcl'])]
B['truck_rows']=[dict(d=ds(r.receipt_date),m=r.material,truck=S(r.truck_no),party=S(r.party_raw),s=r.srcl,size=S(r.size),fe=num(r.fe_t),ash=num(r.ash),fc=num(r.fc),
   mo=num(r.moisture),doc=S(r.doc_id)) for r in rt.itertuples()]
# rm quality monthly (Avg basis rows)
q=t['rm_quality_day_avg'].copy(); q['mo']=q.report_date.astype(str).str[:7]; q['srcl']=q.mine.fillna(q.trader).fillna(q.party).fillna('Unknown')
B['rmq']=[dict(mo=mo,m=m,s=sname,fe=num(g.fe_t.mean()),ash=num(g.ash.mean()),fc=num(g.fc.mean()),n=int(len(g)),src=ids(g.doc_id[::-1],6))
   for (mo,m,sname),g in q.groupby(['mo','material','srcl'])]
# review + coverage
rq=t['review_queue']; rq=rq[rq.resolved_value.isna()] if 'resolved_value' in rq else rq
B['review']=[dict(p=p,tb=tb,n=int(len(g)),ex=[dict(f=S(x.field),v=S(x.value) if not isinstance(x.value,float) else num(x.value,3),issue=S(x.issue),sug=S(x.suggested) if not isinstance(x.suggested,float) else num(x.suggested,3),doc=S(x.source_doc)) for x in g.head(25).itertuples()])
   for (p,tb),g in rq.groupby(['priority','table'])]
dr=t['doc_register']
B['coverage']=[dict(kind=k,st=s_,n=int(len(g))) for (k,s_),g in dr.groupby(['source_kind','extraction_status'])]
# docs referenced
ref=set()
def walk(o):
    if isinstance(o,dict):
        for k,v in o.items():
            if k in('src',) and isinstance(v,list): ref.update(v)
            elif k=='doc' and isinstance(v,str): ref.add(v)
            else: walk(v)
    elif isinstance(o,list):
        for v in o: walk(v)
walk(B)
print('referenced docs',len(ref))
dr=dr.set_index('doc_id')
msg=t['msg_text_log'].set_index('msg_id')
pdft=t['doc_pdf_text'].set_index('doc_id')
docs={}; miss=[]
for i in ref:
    if i not in dr.index: miss.append(i); continue
    r=dr.loc[i]
    if isinstance(r,pd.DataFrame): r=r.iloc[0]
    d=dict(kind=r.source_kind,chat=r.chat,file=S(r.file_name),path=S(r.relative_path),at=str(r.posted_dt)[:16],by=S(r.sender),type=S(r.doc_type),
           title=S(r.doc_title),rd=ds(r.report_date),status=S(r.extraction_status),note=S(r.ocr_unclear_note),cap=S(r.caption))
    mid=S(r.msg_id)
    if r.source_kind=='text message' and mid in msg.index:
        m=msg.loc[mid]; m=m.iloc[0] if isinstance(m,pd.DataFrame) else m
        d['text']=str(m.text)[:4000]
    if i in pdft.index:
        d['text']=str(pdft.loc[i].full_text)[:3000]
    docs[i]={k:v for k,v in d.items() if v is not None}
print('missing',len(miss),miss[:10])
B['docs']=docs
kinds=pd.Series([d['kind'] for d in docs.values()]).value_counts(); print(kinds)
B['built']='2026-12-15'
B['permits']=[p for p in B['permits'] if isinstance(p['key'],str)]
def clean(o):
    if isinstance(o,float) and (o!=o or o in (float('inf'),float('-inf'))): return None
    if isinstance(o,dict): return {k:clean(v) for k,v in o.items()}
    if isinstance(o,list): return [clean(v) for v in o]
    if o is pd.NaT: return None
    return o
B=clean(B)
json.dump(B,open('/home/claude/app/bundle_raw.json','w'),separators=(',',':'),default=str,allow_nan=False)
print(os.path.getsize('/home/claude/app/bundle_raw.json')/1e6,'MB')
