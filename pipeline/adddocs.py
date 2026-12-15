import json,glob,pickle,pandas as pd,os,cv2,base64,hashlib,datetime
t=pickle.load(open('/home/claude/db/tables.pkl','rb'));dr=t['doc_register'];dr=dr[~dr.doc_id.duplicated()].set_index('doc_id')
msg=t['msg_text_log'];msg=msg[~msg.msg_id.duplicated()].set_index('msg_id');pdft=t['doc_pdf_text'].set_index('doc_id')
O='/home/claude/app/site/'
D=json.load(open(O+'data/docs.json'))
ref=set()
for f in glob.glob(O+'data/x_*.json'):
    for r in json.load(open(f)):
        if r.get('doc'): ref.add(r['doc'])
C=json.load(open(O+'data/core.json'))
for k in ['permits','landed']:
    for r in C[k]: ref.update(r.get('src',[]))
S=lambda x: None if x is None or (isinstance(x,float) and x!=x) else x
newimg=[];added=0
for i in ref:
    if i in D: continue
    if i in dr.index:
        r=dr.loc[i];d=dict(kind=r.source_kind,chat=r.chat,file=S(r.file_name),path=S(r.relative_path),at=str(r.posted_dt)[:16],by=S(r.sender),type=S(r.doc_type),title=S(r.doc_title),status=S(r.extraction_status),note=S(r.ocr_unclear_note))
        mid=S(r.msg_id)
        if r.source_kind=='text message' and mid in msg.index: d['text']=str(msg.loc[mid].text)[:4000]
        if i in pdft.index: d['text']=str(pdft.loc[i].full_text)[:3000]
        if r.source_kind in('image','photo'): newimg.append(i)
    elif i.startswith('MSG:') and i[4:] in msg.index:
        m=msg.loc[i[4:]];d=dict(kind='text message',chat=m.chat,at=str(m.msg_dt)[:16],by=S(m.sender),type='Text message',text=str(m.text)[:4000])
    else: continue
    D[i]={k:v for k,v in d.items() if v is not None and v==v};added+=1
byp={}
for k in newimg:
    chat,fn=k.split('/',1)
    p=next((c for c in (f"/home/claude/media/WhatsApp Chat with SEJPL {chat}/{fn}",f"/home/claude/media/WhatsApp Chat with SEJPL {chat} /{fn}") if os.path.exists(c)),None)
    if not p: continue
    im=cv2.imread(p,cv2.IMREAD_GRAYSCALE)
    if im is None: continue
    h,w=im.shape[:2];s=1100/max(h,w)
    if s<1: im=cv2.resize(im,(int(w*s),int(h*s)),interpolation=cv2.INTER_AREA)
    ok,buf=cv2.imencode('.webp',im,[cv2.IMWRITE_WEBP_QUALITY,50])
    dt=datetime.date.fromisoformat(D[k]['at'][:10]);y,wk,_=dt.isocalendar();pk=f'{y}-W{wk:02d}';name=hashlib.md5(k.encode()).hexdigest()[:12]
    byp.setdefault(pk,{})[name]=base64.b64encode(buf.tobytes()).decode();D[k]['img']=f'{pk}#{name}'
for pk,add in byp.items():
    fp=O+f'p/{pk}.json';cur=json.load(open(fp)) if os.path.exists(fp) else {};cur.update(add);json.dump(cur,open(fp,'w'),separators=(',',':'))
json.dump(D,open(O+'data/docs.json','w'),separators=(',',':'),ensure_ascii=False,allow_nan=False)
json.dump(sorted(byp),open('/tmp/changed_packs2.json','w'))
print('added',added,'new images',len(newimg),'packs',sorted(byp))
