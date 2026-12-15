import pandas as pd, numpy as np, json
m=pd.read_csv('/mnt/user-data/uploads/c9f29270-kiln_1min_average.csv',parse_dates=['Timestamp_IST']).set_index('Timestamp_IST')
for c in m.columns:
    if 'ZONE' in c: m.loc[m[c]<0,c]=np.nan
q=pd.read_pickle('q.pkl').sort_values('ts')
# 1) stoppages: ore feed WF_2_PV < 1 t/h for >= 10 min, or kiln drive rpm < 100
def runs(mask,minlen=10):
    out=[];start=None
    for t,v in mask.items():
        if v and start is None: start=t
        if not v and start is not None:
            if (t-start).total_seconds()/60>=minlen: out.append((start,t))
            start=None
    return out
feed=runs(m.WF_2_PV<1); drive=runs(m.KMD_RPM_FB<100,3)
print('ore feed stops',[(a.strftime('%d %H:%M'),int((b-a).total_seconds()/60)) for a,b in feed])
print('drive stops',[(a.strftime('%d %H:%M'),int((b-a).total_seconds()/60)) for a,b in drive])
ev=pd.DataFrame(json.load(open('/home/claude/app/site/data/x_ev.json')))
ev=ev[(ev.d>='2026-07-04')&(ev.d<='2026-07-21')]
print(ev[ev.k.isin(['K-02','Both','Not stated'])].ty.value_counts().head(10))
# events with timestamps? check raw process_event
import pickle
t=pickle.load(open('/home/claude/db/tables.pkl','rb'))['process_event']
t=t[(t.event_dt>='2026-07-04')&(t.event_dt<'2026-07-22')]
k2=t[t.kiln.isin(['K-02','K-01+K-02'])]
print(len(k2)); 
for a,b in feed+drive:
    near=k2[(pd.to_datetime(k2.event_dt)>=a-pd.Timedelta(hours=2))&(pd.to_datetime(k2.event_dt)<=b+pd.Timedelta(hours=2))]
    print(a,b,'->',[(str(x.event_dt)[5:16],x.event_type,str(x.detail)[:60]) for x in near.itertuples()][:4])
# 2) lowest Fe(M) tests
low=q.nsmallest(8,'fe')[['ts','fe','nm','cday']]
print(low.to_string())
for r in low.itertuples():
    w=m.loc[r.ts-pd.Timedelta(hours=4):r.ts]
    base=m.loc[r.ts-pd.Timedelta(hours=28):r.ts-pd.Timedelta(hours=4)]
    print(r.ts, {c:round(w[c].mean()-base[c].mean(),1) for c in ['ZONE_6_TEMP_FB','HOOD_INLET_AI','ID_FAN_AMP_FB','WF_2_PV','KMD_RPM_FB','CD_TEMP_AI']})
