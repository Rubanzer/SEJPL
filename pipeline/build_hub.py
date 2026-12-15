import pickle, json, re, os, pandas as pd, numpy as np
exec(open('/home/claude/app/build_x.py').read().split("# quality 2-hourly")[0])  # helpers n,s,d,first,dump,T as t
C = pickle.load(open('/home/claude/app/clean.pkl', 'rb'))
rt, BC, LOG, ROLE, MAT = C['rt'], C['buyer_canon'], C['LOG'], C['ROLE'], C['MAT']
O = '/home/claude/app/site/data/'
slug = lambda x: re.sub(r'[^a-z0-9]+', '-', str(x).lower()).strip('-')[:60]
def plate(v):
    if not isinstance(v, str): return None
    p = re.sub(r'[^A-Z0-9]', '', v.upper())
    # a vehicle number needs a state code and at least four digits; anything shorter is a misread cell
    return p if re.match(r'[A-Z]{2}\d', p) and len(re.findall(r'\d', p)) >= 4 and len(p) >= 7 else None
def nice(nm):
    if isinstance(nm, str) and nm.isupper() and len(nm) > 4:
        return re.sub(r'\b(Pvt|Ltd|Llp|Co)\b', lambda m: m.group(0).upper() if m.group(0) == 'Llp' else m.group(0), nm.title()).replace('Llp', 'LLP')
    return nm

# ---- trucks with cleaned source
dump('x_trk.json', [dict(d=d(r.receipt_date), m=s(r.material), mine=s(r.mine_c) or 'Not stated', tr=s(r.trader_c), nc=s(r.name_conf), how=s(r.name_how), raw=s(r.party_raw), size=s(r.size),
    fe=n(r.fe_t), ash=n(r.ash), fc=n(r.fc), vm=n(r.vm), mo=n(r.moisture), loi=n(r.loi), truck=plate(r.truck_no), doc=s(r.doc_id)) for r in rt.itertuples() if d(r.receipt_date)])
# ---- sales with clean buyer
sl = t['sales_dispatch_line']
dump('x_sales.json', [dict(d=d(r.sale_date), p=s(r.product), buyer=nice(BC.get(r.buyer)) or 'Not stated', braw=s(r.buyer), dest=(s(r.destination) or 'Not stated').title(), q=n(r.qty_mt), trips=n(r.trips, 0), veh=plate(r.vehicle_no), doc=s(r.doc_id))
    for r in sl.itertuples() if d(r.sale_date)])
dq = t['despatch_truck_quality']
dump('x_dq.json', [dict(d=d(r.despatch_date), p=s(r.product), buyer=nice(BC.get(r.buyer_from_sales_report)) if isinstance(r.buyer_from_sales_report, str) else 'Not matched to a sale',
    fe=n(r.fe_m), s=n(r.s, 3), nm=n(r.n_mag), m1=n(r.minus1mm), q=n(r.qty_mt_from_sales_report), veh=plate(r.truck_no), doc=s(r.doc_id)) for r in dq.itertuples() if d(r.despatch_date)])
# ---- DPR consumption by source and kiln
cs = t['prod_dpr_consumption']; cs = cs[~cs.is_total.fillna(False)]
HDR = json.load(open('/tmp/dpr_hdr.json'))
rows = []
for r in cs.itertuples():
    for k, col in (('K-01', 'k1_mt'), ('K-02', 'k2_mt')):
        v = n(getattr(r, col))
        if v: rows.append(dict(d=d(r.report_date), k=k, m={'iron ore': 'Iron ore', 'coal': 'Coal', 'dolomite': 'Dolomite'}.get(r.category, r.category), mine=s(r.mine) or 'Not stated', size=s(r.size), q=v,
                               days=2 if re.match(r'\s*\d{1,2}\s*,', HDR.get(s(r.doc_id), '') or '') else 1, doc=s(r.doc_id)))
dump('x_cons.json', rows)

# ---- permits and landed price with clean names
core = json.load(open(O + 'core.json'))
P = t['permit'].set_index('permit_key')
for p in core['permits']:
    raw = P.loc[p['key']].from_raw if p['key'] in P.index else None
    if isinstance(raw, pd.Series): raw = raw.iloc[0]
    if not p.get('mine') and isinstance(raw, str) and re.search(r'lbl|lakhanpur', raw, re.I): p['mine'] = 'MCL Lakhanpur'
    p['mine'] = p.get('mine') or 'Not stated'
LP = t['proc_landed_price']
for p in core['landed']:
    if p['src_label'] in (None, 'DIRECT') or (isinstance(p['src_label'], str) and p['src_label'].isupper()):
        p['src_label'] = p['src_label']
json.dump(core, open(O + 'core.json', 'w'), separators=(',', ':'), ensure_ascii=False)
lp = LP[LP.landed_price.notna()]
dump('x_price.json', [dict(d=d(r.period_to), m=s(r.material), mine=s(r.mine) or ('Bee Pee Rollers' if re.search('bee pee', str(r.source_mine_raw), re.I) else 'Not stated'),
    tr=(lambda v: None if (v is None or re.search('bee pee', v, re.I)) else ('PTA / Global Marketing' if re.search('global marketing', v, re.I) else v))(s(r.trader) or (None if str(r.source).upper() in ('DIRECT', 'NAN', 'NONE') else nice(s(r.source)))), size=s(r.size), lifted=n(r.lifted_qty), basic=n(r.basic_price, 0), freight=n(r.freight, 0), landed=n(r.landed_price, 0), period=s(r.period_raw), doc=s(r.doc_id)) for r in lp.itertuples()])

# ---- campaign numbers: a one-day label between two days of another label is a misreading
q = json.load(open(O + 'x_q.json'))
fixes = 0
for k in ('K-01', 'K-02'):
    days = sorted({r['d'] for r in q if r['k'] == k})
    lab = {}
    for dd in days:
        c = pd.Series([r.get('camp') for r in q if r['k'] == k and r['d'] == dd and r.get('camp')]).mode()
        if len(c): lab[dd] = c.iloc[0]
    ds = [x for x in days if x in lab]
    for i in range(1, len(ds) - 1):
        a, b, c = lab[ds[i - 1]], lab[ds[i]], lab[ds[i + 1]]
        if a == c and b != a:
            for r in q:
                if r['k'] == k and r['d'] == ds[i] and r.get('camp') == b: r['camp'] = a; r['campfix'] = b; fixes += 1
    # an unlabeled day inside one campaign takes that campaign
    for i in range(1, len(days) - 1):
        if days[i] not in lab:
            pv = next((lab[x] for x in reversed(days[:i]) if x in lab), None); nx = next((lab[x] for x in days[i + 1:] if x in lab), None)
            if pv and pv == nx:
                for r in q:
                    if r['k'] == k and r['d'] == days[i] and not r.get('camp'): r['camp'] = pv; r['campfix'] = 'not written'; fixes += 1
json.dump(q, open(O + 'x_q.json', 'w'), separators=(',', ':'), ensure_ascii=False)
LOG.append(('campaign', 'one-day campaign numbers between two days of another campaign, and unlabelled days inside a campaign', 'the surrounding campaign', 'medium', 'campaign continuity', fixes))

# ---- people
pp = t['ref_person']; msg = t['msg_text_log']; dr = t['doc_register']
STRIP = r'^(SEJPL\s+(Rkl\s+Office|Field|Back Office|Dispatch|PM|Asst\.\s*PM|Supervisor|Sr\.\s*Accountant|Accountant|HR|Lab HOD)?|Office|Koira Field Staff|KOIRA|Koira)\s*'
people = []
for r in pp.itertuples():
    raw = r.person; role = r._2
    nm = raw
    if raw.startswith('+91'): nm = 'Unsaved number ending ' + raw[-4:]
    else:
        nm = re.sub(STRIP, '', raw).strip() or raw
        if raw in ('SEJPL Lab',): nm = 'Lab shared phone'
        if raw == 'SEJPL Automobile Incharge': nm = 'Automobile in-charge'
    role = role if 'UNKNOWN' not in role else 'Role not stated in the group name'
    m = msg[msg.sender == raw]; dd = dr[dr.sender == raw]
    wk = m.assign(w=pd.to_datetime(m.msg_dt).dt.to_period('W-SUN').dt.start_time.dt.strftime('%Y-%m-%d')).groupby(['w', 'chat']).size()
    people.append(dict(id=slug(nm), name=nm, written=raw if not raw.startswith('+91') else None, role=role, msgs=int(len(m)), chats=sorted(m.chat.dropna().unique().tolist()),
        first=str(m.msg_dt.min())[:10], last=str(m.msg_dt.max())[:10], weeks=[dict(w=w, c=c, n=int(v)) for (w, c), v in wk.items()],
        types=[dict(t=k, n=int(v)) for k, v in dd.doc_type.value_counts().head(12).items()]))

# ---- registry of things
trk = json.load(open(O + 'x_trk.json')); sales = json.load(open(O + 'x_sales.json')); cons = json.load(open(O + 'x_cons.json')); price = json.load(open(O + 'x_price.json'))
# material column on landed-price sheets sometimes names the mine (e.g. "Kulda"); keep only real materials
MATS = ('Coal', 'Iron ore', 'Dolomite')
for r in price:
    if r.get('m') == 'Kulda':
        r['m'] = 'Coal'
        if r['mine'] == 'Not stated': r['mine'] = 'MCL Kulda'
    elif r.get('m') not in MATS:
        r['m'] = 'Not stated'
dump('x_price.json', price)
sup = {}
def addsup(name, role, field, inc=1):
    if not name or name == 'Not stated': return
    e = sup.setdefault(name, dict(id=slug(name), name=name, role=ROLE.get(name, role), mats=set(), trucks=0, permits=0, fed=0, prices=0, spell=set()))
    e[field] += inc
for r in trk:
    if r['mine'] != 'Not stated': addsup(r['mine'], 'mine / source', 'trucks'); sup[r['mine']]['mats'].add(r['m'])
    if r.get('tr'): addsup(r['tr'], 'trader', 'trucks'); sup[r['tr']]['mats'].add(r['m'])
    if r.get('raw') and (r['mine'] != 'Not stated' or r.get('tr')) and r.get('how') != 'carried down from the row above':
        for x in (r['mine'], r.get('tr')):
            if x and x in sup: sup[x]['spell'].add(r['raw'][:60])
# a permit adds a material to a supplier only when no truck sheet shows what that supplier sends;
# where truck sheets disagree with the permit register, the permit is flagged for a person to check
truck_mats = {}
for r in trk:
    for x in (r['mine'], r.get('tr')):
        if x and x != 'Not stated': truck_mats.setdefault(x, set()).add(r['m'])
for p in core['permits']:
    p.pop('mchk', None)
    for x, lab in ((p.get('mine'), 'mine'), (p.get('trader'), 'trader')):
        if not x or x == 'Not stated': continue
        addsup(x, 'mine / source' if lab == 'mine' else 'trader', 'permits')
        tm = truck_mats.get(x)
        if tm and p.get('m') and p['m'] not in tm:
            p['mchk'] = f"The register lists this {p['m'].lower()} permit under {x}, but the truck sheets show {x} sending only {', '.join(sorted(tm)).lower()}. The {lab} name or the material may be misread."
        elif not tm and p.get('m'):
            sup[x]['mats'].add(p['m'])
json.dump(core, open(O + 'core.json', 'w'), separators=(',', ':'), ensure_ascii=False)
for r in cons:
    if r['mine'] != 'Not stated': addsup(r['mine'], 'mine / source', 'fed'); sup[r['mine']]['mats'].add(r['m'])
for r in price:
    if r['mine'] != 'Not stated': addsup(r['mine'], 'mine / source', 'prices'); sup[r['mine']]['mats'].add(r['m'])
    if r.get('tr'): addsup(r['tr'], 'trader', 'prices')
al = t['ref_party_alias']
for a in al[al.status == 'mapped'].itertuples():
    for x in (a.mine, a.trader):
        if isinstance(x, str) and x in sup: sup[x]['spell'].add(str(a.spelling_as_written)[:60])
suppliers = [dict(e, mats=sorted(m for m in e['mats'] if m and m != 'Not stated'), spell=sorted(e['spell'])[:40], nspell=len(e['spell'])) for e in sup.values()]
buyers = {}
for r in sales:
    b = buyers.setdefault(r['buyer'], dict(id=slug(r['buyer']), name=r['buyer'], lines=0, spell=set()))
    b['lines'] += 1
    if r.get('braw'): b['spell'].add(r['braw'])
buyers = [dict(b, spell=sorted(b['spell'])) for b in buyers.values() if b['name'] != 'Not stated']
ent = dict(suppliers=suppliers, buyers=buyers, people=people,
           log=[dict(kind=a, written=str(b), canonical=c, conf=d_, how=e, rows=int(f)) for a, b, c, d_, e, f in LOG])
json.dump(ent, open(O + 'entities.json', 'w'), separators=(',', ':'), ensure_ascii=False, default=str)
print('suppliers', len(suppliers), 'buyers', len(buyers), 'people', len(people), 'campaign fixes', fixes, 'log rows', len(LOG))
