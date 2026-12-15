import pandas as pd, numpy as np
from sklearn.linear_model import RidgeCV
m=pd.read_csv('/mnt/user-data/uploads/c9f29270-kiln_1min_average.csv',parse_dates=['Timestamp_IST']).set_index('Timestamp_IST')
for c in m.columns:
    if 'ZONE' in c: m.loc[m[c]<0,c]=np.nan
q=pd.read_pickle('q.pkl').sort_values('ts').reset_index(drop=True)
w=m.rolling('120min').mean(); base=m.rolling('24h').mean()
F={'HOOD_INLET_AI':1,'ZONE_6_TEMP_FB':2,'ID_FAN_AMP_FB':3,'ZONE_2_TEMP_FB':0,'KMD_RPM_FB':3,'CD_TEMP_AI':2}
X=pd.DataFrame({f'{c}@{l}':(w[c]-base[c]).reindex(q.ts-pd.Timedelta(hours=l),method='nearest').values for c,l in F.items()})
y=q.fe.values; ok=~np.isnan(X).any(axis=1)&~np.isnan(y)
X,y,ts=X[ok],y[ok],q.ts[ok]
cut=pd.Timestamp('2026-07-16')
tr,te=(ts<cut).values,(ts>=cut).values
mdl=RidgeCV(alphas=np.logspace(-2,3,20)).fit(X[tr],y[tr]); p=mdl.predict(X[te])
base_pred=np.full(te.sum(),y[tr].mean())
mae=lambda a,b: np.mean(np.abs(a-b))
print('n train',tr.sum(),'test',te.sum(),'MAE model',round(mae(p,y[te]),2),'MAE baseline (train mean)',round(mae(base_pred,y[te]),2),'corr',round(np.corrcoef(p,y[te])[0,1],2))
# simple rule: hood inlet 2h mean >=12 C below its 24h mean in the 1-2h before
dev=(w.HOOD_INLET_AI-base.HOOD_INLET_AI).reindex(q.ts-pd.Timedelta(hours=1),method='nearest').values
flag=dev<=-12; low=q.fe.values<75
print('low tests',low.sum(),'caught',(flag&low).sum(),'flags',flag.sum(),'false',(flag&~low).sum())
for thr in [-8,-10,-12,-15]:
    f=dev<=thr; print(thr, 'flags',f.sum(),'low caught',(f&low).sum(),'of',low.sum(), 'mean Fe flagged',round(q.fe.values[f].mean(),2),'not flagged',round(q.fe.values[~f].mean(),2))
