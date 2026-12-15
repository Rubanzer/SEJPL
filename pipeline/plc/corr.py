import pandas as pd, numpy as np, json
m=pd.read_csv('/mnt/user-data/uploads/c9f29270-kiln_1min_average.csv',parse_dates=['Timestamp_IST']).set_index('Timestamp_IST')
tags=[c for c in m.columns if c!='Samples']
dead=[c for c in tags if m[c].nunique()<=1 or (m[c]==0).all() or c=='TR_3_KV']
live=[c for c in tags if c not in dead]
# sensor fault values (about -82) -> missing
for c in live:
    if 'ZONE' in c: m.loc[m[c]<0,c]=np.nan
q=pd.DataFrame(json.load(open('/home/claude/app/site/data/x_q.json')))
q=q[(q.k=='K-02')&(q.d>='2026-07-04')&(q.d<='2026-07-21')&q.t.notna()].copy()
# sample time: report_date is production day; time given. production day 10:00-10:00 -> times before 10:00 belong to next calendar day
def ts(r):
    base=pd.Timestamp(r.d); hh=int(r.t[:2])
    t=base+pd.Timedelta(hours=hh,minutes=int(r.t[3:5]))
    if hh<10: t+=pd.Timedelta(days=1)
    return t
q['ts']=q.apply(ts,axis=1)
q=q[(q.ts>=m.index.min()+pd.Timedelta(hours=12))&(q.ts<=m.index.max())]
print('tests in PLC window',len(q), q.ts.min(), q.ts.max())
h=m[live].resample('1h').mean()
res=[]
for lag in range(0,13):
    # mean of PLC over the hour that ends `lag` hours before the sample (rolling 2h window)
    w=m[live].rolling('120min').mean()
    X=w.reindex(q.ts-pd.Timedelta(hours=lag),method='nearest',tolerance=pd.Timedelta('5min'))
    X.index=q.index
    for y in ['fe','nm']:
        for c in live:
            d=pd.concat([X[c],q[y]],axis=1).dropna()
            if len(d)>30 and d[c].std()>0:
                res.append((y,c,lag,len(d),d.corr(method='spearman').iloc[0,1]))
r=pd.DataFrame(res,columns=['y','tag','lag_h','n','rho'])
r['abs']=r.rho.abs()
best=r.sort_values('abs',ascending=False).groupby(['y','tag']).head(1)
pd.set_option('display.width',200)
for y in ['fe','nm']:
    print(y); print(best[best.y==y].head(12).to_string())
r.to_pickle('corr.pkl'); q.to_pickle('q.pkl')
