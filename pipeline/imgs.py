import json,os,cv2,hashlib
B=json.load(open('bundle_raw.json'))
out={};tot=0;miss=[]
for k,v in B['docs'].items():
    if v['kind']!='image': continue
    chat,fn=k.split('/',1)
    p=None
    for c in (f"/home/claude/media/WhatsApp Chat with SEJPL {chat}/{fn}",f"/home/claude/media/WhatsApp Chat with SEJPL {chat} /{fn}"):
        if os.path.exists(c): p=c
    if not p: miss.append(k); continue
    im=cv2.imread(p,cv2.IMREAD_GRAYSCALE)
    if im is None: miss.append(k); continue
    h,w=im.shape[:2]; s=1100/max(h,w)
    if s<1: im=cv2.resize(im,(int(w*s),int(h*s)),interpolation=cv2.INTER_AREA)
    name=hashlib.md5(k.encode()).hexdigest()[:12]+'.webp'
    ok,buf=cv2.imencode('.webp',im,[cv2.IMWRITE_WEBP_QUALITY,50])
    open('site/src/'+name,'wb').write(buf.tobytes()); tot+=len(buf); out[k]=name
print(len(out),tot/1e6,'MB',len(miss),miss[:5])
json.dump(out,open('imgmap.json','w'))
