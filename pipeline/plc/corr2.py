import pandas as pd, numpy as np
m=pd.read_csv('/mnt/user-data/uploads/c9f29270-kiln_1min_average.csv',parse_dates=['Timestamp_IST']).set_index('Timestamp_IST')
tags=[c for c in m.columns if c!='Samples']
dead=[c for c in tags if m[c].nunique()<=1 or (m[c]==0).all() or c=='TR_3_KV']
live=[c for c in tags if c not in dead]
for c in live:
    if 'ZONE' in c: m.loc[m[c]<0,c]=np.nan
q=pd.read_pickle('q.pkl').sort_values('ts')
w=m[live].rolling('120min').mean()
# detrend tests: subtract 24h centred mean of tests (removes campaign-age drift)
qq=q.set_index('ts')
for y in ['fe','nm']:
    trend=qq[y].rolling('24h',center=True,min_periods=4).mean()
    q[y+'_d']=(qq[y]-trend).values
wd=w-w.rolling('24h',center=True,min_periods=600).mean()
res=[]
for lag in range(0,13):
    X=wd.reindex(q.ts-pd.Timedelta(hours=lag),method='nearest',tolerance=pd.Timedelta('5min'));X.index=q.index
    for y in ['fe_d','nm_d']:
        for c in live:
            d=pd.concat([X[c],q[y]],axis=1).dropna()
            if len(d)>30 and d[c].std()>0:
                res.append((y,c,lag,len(d),d.corr(method='spearman').iloc[0,1]))
r=pd.DataFrame(res,columns=['y','tag','lag_h','n','rho']);r['abs']=r.rho.abs()
# significance by permutation-ish: with n~200, |rho|>0.14 ~ p<0.05 uncorrected; many tests -> need ~0.25
best=r.sort_values('abs',ascending=False).groupby(['y','tag']).head(1)
pd.set_option('display.width',200)
for y in ['fe_d','nm_d']: print(y);print(best[best.y==y].head(10).to_string())
r.to_pickle('corr_d.pkl')
