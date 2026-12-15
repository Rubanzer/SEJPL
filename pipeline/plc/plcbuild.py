import pandas as pd, numpy as np, json
m=pd.read_csv('/mnt/user-data/uploads/c9f29270-kiln_1min_average.csv',parse_dates=['Timestamp_IST']).set_index('Timestamp_IST')
tags=[c for c in m.columns if c!='Samples']
dead=[c for c in tags if m[c].nunique()<=1 or (m[c]==0).all() or c=='TR_3_KV']
faults={}
for c in tags:
    if 'ZONE' in c:
        f=(m[c]<0).sum(); faults[c]=int(f); m.loc[m[c]<0,c]=np.nan
live=[c for c in tags if c not in dead]
# tag dictionary: plain names and inferred units
G=[('Kiln zone temperature','°C (inferred)',['ZONE_1_TEMP_FB','ZONE_2_TEMP_FB','ZONE_3_TEMP_FB','ZONE_4_TEMP_FB','ZONE_5_TEMP_FB','ZONE_6_TEMP_FB','ZONE_7_TEMP_FB','ZONE_ACTUAL_TEMP_FB']),
   ('Gas and discharge temperature','°C (inferred)',['ABC_2_AI','HOOD_INLET_AI','HOOD_OUTLET_AI','CD_TEMP_AI']),
   ('Kiln pressure','unit not recorded',['INLET_PRESSURE_AI','OUTLET_PRESSURE_AI']),
   ('Weigh feeder rate','t/h (confirmed against totalizer)',[f'WF_{i}_PV' for i in range(1,8)]),
   ('Motor current','A (inferred)',['KMD_AMP_FB','SAF_AMP_FB','LOBE_COMP_AMP_FB','COOLER_AMP_FB','ID_FAN_AMP_FB']),
   ('Motor speed','rpm (inferred)',['KMD_RPM_FB','SAF_RPM_FB','LOBE_COMP_RPM_FB','COOLER_RPM_FB','ID_FAN_RPM_FB','WF_01_RPM_FB','WF_02_RPM_FB','WF_03_RPM_FB','WF_04_RPM_FB','WF_05_RPM_FB','WF_06_RPM_FB','WF_07_RPM_FB']),
   ('Dust filter (ESP)','mA / kV (inferred)',['TR_1_MA','TR_1_KV','TR_2_KV']),('Fan','unit not recorded',['ABC_FAN_1'])]
NAME={'ZONE_ACTUAL_TEMP_FB':'Zone actual','ABC_2_AI':'ABC 2 (air burner)','HOOD_INLET_AI':'Hood inlet','HOOD_OUTLET_AI':'Hood outlet','CD_TEMP_AI':'Cooler discharge',
 'INLET_PRESSURE_AI':'Inlet pressure','OUTLET_PRESSURE_AI':'Outlet pressure','KMD_AMP_FB':'Kiln main drive','KMD_RPM_FB':'Kiln main drive','SAF_AMP_FB':'Secondary air fan','SAF_RPM_FB':'Secondary air fan',
 'LOBE_COMP_AMP_FB':'Lobe compressor','LOBE_COMP_RPM_FB':'Lobe compressor','COOLER_AMP_FB':'Cooler drive','COOLER_RPM_FB':'Cooler drive','ID_FAN_AMP_FB':'ID fan (draught)','ID_FAN_RPM_FB':'ID fan (draught)',
 'TR_1_MA':'ESP transformer 1 current','TR_1_KV':'ESP transformer 1 voltage','TR_2_KV':'ESP transformer 2 voltage','ABC_FAN_1':'ABC fan 1'}
for i in range(1,8):
    NAME[f'ZONE_{i}_TEMP_FB']=f'Zone {i}'; NAME[f'WF_{i}_PV']=f'Weigh feeder {i}'; NAME[f'WF_0{i}_RPM_FB']=f'Weigh feeder {i} motor'
dic=[]
for g,u,cs in G:
    for c in cs:
        s=m[c]; dic.append(dict(tag=c,name=NAME.get(c,c),group=g,unit=u,p05=round(float(s.quantile(.05)),2),p50=round(float(s.median()),2),p95=round(float(s.quantile(.95)),2),faults=faults.get(c,0)))
deadinfo=[dict(tag=c,why=('reads 0 throughout' if (m[c]==0).all() else 'holds one fixed value' if m[c].nunique()<=1 else 'stays at its 200 limit')) for c in dead]
ten=m[live].resample('10min').mean()
rows=[dict(t=i.strftime('%Y-%m-%d %H:%M'),**{c:(None if pd.isna(v) else round(float(v),1)) for c,v in r.items()}) for i,r in ten.iterrows()]
# feed check vs totalizer per production day
mm=m.copy(); mm['pd']=(mm.index-pd.Timedelta(hours=10)).date.astype(str)
daily=(mm.groupby('pd')[[f'WF_{i}_PV' for i in range(1,8)]].sum()/60)
full=mm.groupby('pd').size()
fd=pd.DataFrame(json.load(open('/home/claude/app/site/data/x_feed.json')));fd=fd[fd.k=='K-02']
fc=[]
for day,r in daily.iterrows():
    if full[day]<1400: continue
    for i in range(1,8):
        tot=fd[(fd.d==day)&(fd.wf==f'W.F-{i}')]
        if len(tot): fc.append(dict(d=day,wf=i,plc=round(float(r[f'WF_{i}_PV']),1),tot=round(float(tot.q.sum()),1),doc=tot.doc.iloc[0]))
corr=pd.read_pickle('corr_d.pkl'); best=corr[corr.y=='fe_d'].sort_values('rho',key=abs,ascending=False).groupby('tag').head(1).head(10)
q=pd.read_pickle('q.pkl')
out=dict(range=[str(m.index.min()),str(m.index.max())],tags=dic,dead=deadinfo,ntags=len(tags),
  corr=[dict(tag=r.tag,name=NAME.get(r.tag,r.tag),lag=int(r.lag_h),rho=round(float(r.rho),2),n=int(r.n)) for r in best.itertuples()],
  feed=fc, tests=[dict(ts=str(r.ts)[:16],fe=r.fe,nm=(None if pd.isna(r.nm) else r.nm),doc=r.doc) for r in q.sort_values('ts').itertuples()])
json.dump(out,open('/home/claude/app/site/data/plc_meta.json','w'),separators=(',',':'),ensure_ascii=False,allow_nan=False,default=str)
json.dump(rows,open('/home/claude/app/site/data/plc_10m.json','w'),separators=(',',':'),allow_nan=False)
import os;print(len(rows),os.path.getsize('/home/claude/app/site/data/plc_10m.json')//1000,'KB', len(fc), len(dic), len(dead))
fcd=pd.DataFrame(fc);fcd['dev']=(fcd.plc-fcd.tot)/fcd.tot.replace(0,np.nan)*100;print(fcd.groupby('wf').agg(plc=('plc','sum'),tot=('tot','sum'),n=('d','count')).assign(dev=lambda x:((x.plc-x.tot)/x.tot*100).round(1)))
# early warning rule
w=m.rolling('120min').mean(); base=m.rolling('24h').mean()
qq=q.sort_values('ts').reset_index(drop=True)
dev=(w.HOOD_INLET_AI-base.HOOD_INLET_AI).reindex(qq.ts-pd.Timedelta(hours=1),method='nearest').values
f=dev<=-12; low=qq.fe.values<75
out['rule']=dict(thr=12,tests=int(len(qq)),flags=int(f.sum()),low=int(low.sum()),caught=int((f&low).sum()),false=int((f&~low).sum()),fe_flag=round(float(qq.fe.values[f].mean()),2),fe_other=round(float(qq.fe.values[~f].mean()),2))
qq['dev']=dev
out['tests']=[dict(ts=str(r.ts)[:16],fe=r.fe,nm=(None if pd.isna(r.nm) else r.nm),dev=(None if pd.isna(r.dev) else round(float(r.dev),1)),doc=r.doc) for r in qq.itertuples()]
json.dump(out,open('/home/claude/app/site/data/plc_meta.json','w'),separators=(',',':'),ensure_ascii=False,allow_nan=False,default=str)
print(out['rule'])
