import pickle,pandas as pd,numpy as np,json,os
t=pickle.load(open('/home/claude/db/tables.pkl','rb'))
O='/home/claude/app/site/data/'
def n(x,r=2):
    try:
        v=float(x); return None if np.isnan(v) or np.isinf(v) else round(v,r)
    except: return None
def s(x):
    if x is None: return None
    try:
        if pd.isna(x): return None
    except: pass
    x=str(x).strip(); return x or None
def d(x):
    v=s(x); return v[:10] if v else None
def first(*vs):
    for v in vs:
        v=s(v)
        if v: return v.split(';')[0].strip()
    return None
def dump(name,rows):
    rows=[{k:v for k,v in r.items() if v is not None} for r in rows]
    json.dump(rows,open(O+name,'w'),separators=(',',':'),ensure_ascii=False,allow_nan=False)
    print(name,len(rows),os.path.getsize(O+name)//1000,'KB')
# quality 2-hourly
l=t['lab_cd_2hourly']
rows=[]
for r in l.itertuples():
    cd=n(r.campaign_day,0); cd=cd if cd is not None and 0<=cd<=120 else None
    cn=n(r.campaign_no,0); nm=n(r.n_mag_pct)
    nm=nm if nm is not None and 5<=nm<=70 else nm
    rows.append(dict(d=d(r.report_date),t=str(r.sample_dt)[11:16] if s(r.sample_dt) else None,k=r.kiln,camp=(f'{r.kiln} campaign {int(cn)}') if cn is not None else None,
      cday=cd,fe=n(r.fe_m_pct),nm=nm,mag=round(100-nm,2) if nm is not None else None,s=n(r.s_pct,3),fuse=n(r.fuse_pct),conf=s(r.confidence),doc=first(r.doc_sheet,r.doc_text)))
dump('x_q.json',[r for r in rows if r['d']])
# product house hourly
p=t['lab_ph_hourly']
kmap={'K1':'K-01','K2':'K-02','K1+K2':'Both','K1,K2':'Both'}
dump('x_ph.json',[dict(d=d(r.report_date),t=str(r.sample_dt)[11:16] if s(r.sample_dt) else None,k=kmap.get(s(r.kilns),s(r.kilns) or 'Unknown'),cday=n(r.campaign_day,0) if n(r.campaign_day,0) is not None and n(r.campaign_day,0)<=120 else None,
   fe=n(r.fe_m_pct),s=n(r.s_pct,3),fuse=n(r.fuse_pct),doc=s(r.doc_id)) for r in p.itertuples() if d(r.report_date)])
# dpr
dp=t['prod_dpr_kiln_daily']
HDR=json.load(open('/tmp/dpr_hdr.json'))
import re as _re
def span(doc):
    h=HDR.get(doc,'') or ''
    m=_re.match(r'\s*(\d{1,2})\s*[,&]\s*(\d{1,2})\s*/\s*(\d{1,2})\s*/\s*(\d{4})',h)
    return (int(m.group(2))-int(m.group(1))+1, h.strip()) if m else (1,None)
dump('x_dpr.json',[dict(days=span(s(r.doc_id))[0],hdr=span(s(r.doc_id))[1],d=d(r.report_date),k=r.kiln,cday=n(r.campaign_day,0),feed=n(r.feed_rate_tph),y=n(r.yield_pct),coal=n(r.sp_coal_t_per_t),ore=n(r.sp_iron_t_per_t),dolo=n(r.sp_dolo_t_per_t,3),
   lumps=n(r.sponge_lumps_mt),fines=n(r.sponge_fines_mt),sp=n(r.sponge_total_mt),lm=n(r.low_mag_mt),loss=n(r.feed_loss_min,0),doc=s(r.doc_id)) for r in dp.itertuples()])
# production
b=t['prod_daily_bunker']
dump('x_prod.json',[dict(d=d(r.production_date),a=n(r.a_grade_mt),b=n(r.b_grade_mt),f=n(r.fines_mt),lm=n(r.low_mag_mt),t=n(r.total_mt),doc=first(r.doc_id)) for r in b.itertuples() if d(r.production_date)])
# feed totalizer
tz=t['prod_totalizer_daily']; tz=tz[~tz.feeder.astype(str).str.startswith('TOTAL')]
dump('x_feed.json',[dict(d=d(r.feed_date),k=s(r.kiln),wf=s(r.feeder),m=s(r.material),q=n(r.qty_mt),doc=s(r.doc_id)) for r in tz.itertuples() if d(r.feed_date) and n(r.qty_mt) is not None])
# trucks
rt=t['rm_receipt_truck']; rt=rt[rt.row_type=='truck']
dump('x_trk.json',[dict(d=d(r.receipt_date),m=s(r.material),src=s(r.mine) or s(r.trader) or 'Unknown',tr=s(r.trader),size=s(r.size),fe=n(r.fe_t),ash=n(r.ash),fc=n(r.fc),vm=n(r.vm),mo=n(r.moisture),loi=n(r.loi),truck=s(r.truck_no),doc=s(r.doc_id)) for r in rt.itertuples() if d(r.receipt_date)])
# sales
sl=t['sales_dispatch_line']
dump('x_sales.json',[dict(d=d(r.sale_date),p=s(r.product),buyer=s(r.buyer) or 'Unknown',dest=s(r.destination) or 'Unknown',q=n(r.qty_mt),trips=n(r.trips,0),veh=s(r.vehicle_no),doc=s(r.doc_id)) for r in sl.itertuples() if d(r.sale_date)])
# stock
st=t['stock_sponge_shed_daily'].copy(); st['dd']=st.report_date.astype(str).str[:10]; st['rk']=(st.confidence=='high').astype(int)
st=st[~st['product'].astype(str).str.startswith('RAW')].sort_values(['dd','product','rk']).groupby(['dd','product']).tail(1)
dump('x_stock.json',[dict(d=r.dd,p=r.product,o=n(r.opening_mt),i=n(r.bunker_unloading_mt),x=n(r.despatch_mt),c=n(r.closing_mt),doc=s(r.doc_id)) for r in st.itertuples()])
# events
EV={'GRADE_CHANGE':'Grade change','IBIN_EMPTY':'Intermediate bin empty','BLENDING_START':'Blending started','BLENDING_STOP':'Blending stopped','CD_TO_PH':'Discharge sent to product house','CD_TO_IBIN':'Discharge sent to intermediate bin','PH_MAINTENANCE':'Product house maintenance','BREAKDOWN':'Breakdown','FEED_INCREASE':'Feed increased','FEED_DECREASE':'Feed decreased','ORE_FEEDING_STARTED':'Ore feeding started','SHUTDOWN':'Shutdown','CHECK_DAY_AVG':'Day-average check','OTHER':'Other','SAMPLE_MEDIA':'Sample photo posted'}
e=t['process_event']; ev=[]
for r in e.itertuples():
    for ty in str(r.event_type).split(','):
        ty=ty.strip()
        if ty=='SAMPLE_MEDIA' or not ty: continue
        ev.append(dict(d=d(r.event_dt) or d(r.msg_dt),k={'K-01+K-02':'Both'}.get(s(r.kiln),s(r.kiln)) or 'Not stated',ty=EV.get(ty,ty.title()),g=s(r.grade),det=(s(r.detail) or '')[:200] or None,doc=s(r.doc_id)))
dump('x_ev.json',[x for x in ev if x['d']])
