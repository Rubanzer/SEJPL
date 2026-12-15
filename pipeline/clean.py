"""Name cleaning for the SEJPL hub.
Suppliers (mines, traders), buyers, trucks. Writes canonical columns and a merge log.
Every merge carries a confidence: high (rule on a distinctive word), medium (OCR variant or
carried down from the row above), and unresolved spellings stay as written."""
import pickle, re, json, pandas as pd, numpy as np
from rapidfuzz import fuzz

T = pickle.load(open('/home/claude/db/tables.pkl', 'rb'))
LOG = []  # (kind, written, canonical, confidence, how, count)

# ---------- suppliers ----------
RP = T['ref_party']
BASE = [(re.compile(r.match_rule, re.I), r.party, r.role) for r in RP.itertuples() if r.role != 'self']
# OCR and spelling variants seen in the sheets, each checked by eye against the photo text
EXTRA = [
 (r'h?[gj]?ar?j[ae]?n\s*bah?al|harjanbahal|ganjanbahal|gargenbahal|ganjarabahal', 'MCL Garjanbahal', 'mine / source', 'medium'),
 (r'\bku[eo]?d[l]?a\b|kueda|kuloa|kuldla|\bkuda\b', 'MCL Kulda', 'mine / source', 'medium'),
 (r'\blbl\b|lbl\s*-?\s*ocp|lakhanpur', 'MCL Lakhanpur', 'mine / source', 'high'),
 (r'(omc|ohl)\s*(quale|quartz|quali)|\bquali\b|\bquale\b', 'OMC Guali', 'mine / source', 'medium'),
 (r'g\.?\s*hamari|geedorani|gaotarani|g[ae]+t[ao]rani|mohanta\b|mahanty', 'Geetarani Mohanty (Raikela mines)', 'mine / source', 'medium'),
 (r'greewal', 'Grewal (Adaghat)', 'mine / source', 'medium'),
 (r'\b(jarijan|gangan|tangan|tangen|jargan|jangen|jangan)\s*steel', 'Jangan Steel', 'trader', 'medium'),
 (r'easter\s*ent|eastern\s*group', 'Eastern Enterprises', 'trader', 'medium'),
 (r'ansani', 'Shree Anjani Enterprises', 'trader', 'medium'),
 (r'naveram|narrattam', 'Narbheram Power & Steel', 'mine / source', 'medium'),
 (r'\bjining\b', 'OMC Jilling', 'mine / source', 'medium'),
 (r'brij\s*ent', 'Brij Enterprises', 'trader', 'high'),
 (r'bee\s*pee\s*roll', 'Bee Pee Rollers', 'mine / source', 'high'),
 (r'shree\s*balaji', 'Shree Balaji', 'trader', 'high'),
 (r'sanish\s*vent', 'Sanish Venture', 'trader', 'high'),
 (r'shri\s*logistic', 'Shri Logistics', 'transporter', 'high'),
 (r'\bmcl\b.*integrated|mcl\s*integrated', 'MCL (mine not named)', 'mine / source', 'medium'),
]
EXTRA = [(re.compile(a, re.I), b, c, d) for a, b, c, d in EXTRA]
ROLE = {r.party: r.role for r in RP.itertuples()}
for _, b, c, _ in EXTRA: ROLE.setdefault(b, c)
MAT = {r.party: r.material for r in RP.itertuples() if isinstance(r.material, str)}

NOPARTY = re.compile(r'^\s*$|^[\s"\'\-/,.]*(ditto)?[\s"\'\-/,.]*$|^\W*(avg|average)\b|^rows?\s*\d|^\(?\s*\d+\s*[x×]\s*\d+|^\(?g-?\d+\)?$|^lab results|^all rows|^\d+$|^\(bracketed', re.I)

def canon_party(raw):
    """Return (mine, trader, confidence) from a written name, or (None, None, None)."""
    if raw is None or (isinstance(raw, float) and np.isnan(raw)): return None, None, None
    s = str(raw)
    mine = trader = None; conf = 'high'
    for rx, name, role in BASE:
        if rx.search(s):
            if role == 'trader': trader = trader or name
            elif role == 'mine / source': mine = mine or name
    for rx, name, role, c in EXTRA:
        if rx.search(s):
            if role == 'trader' and not trader: trader = name; conf = c if c == 'medium' else conf
            elif role == 'mine / source' and not mine: mine = name; conf = c if c == 'medium' else conf
    if not mine and not trader: return None, None, None
    return mine, trader, conf

def is_ditto(raw):
    if raw is None or (isinstance(raw, float) and np.isnan(raw)): return True
    s = str(raw).strip()
    return bool(NOPARTY.search(s)) or s.startswith('"') or s.startswith('-//-') or s.startswith('(5') or s.startswith('(10')

# trucks: canonical source per row, carrying the party down within each sheet
rt = T['rm_receipt_truck'].copy()
rt = rt[rt.row_type == 'truck'].copy()
rt['_ord'] = range(len(rt))
out_m, out_t, out_c, out_how = [], [], [], []
prev = {}
for r in rt.itertuples():
    doc = r.doc_id
    m, t = (r.mine if isinstance(r.mine, str) else None), (r.trader if isinstance(r.trader, str) else None)
    how = 'as extracted' if (m or t) else None; conf = 'high' if how else None
    if not (m or t):
        m2, t2, c2 = canon_party(r.party_raw)
        if m2 or t2:
            pm, pt = prev.get(doc, (None, None))
            # a bracket that names only a mine belongs to the trader written above it
            if m2 and not t2 and pt and str(r.party_raw).strip().startswith('('): t2 = pt
            m, t, conf, how = m2, t2, c2, 'spelling matched'
        elif is_ditto(r.party_raw) and doc in prev:
            m, t = prev[doc]; conf, how = 'medium', 'carried down from the row above'
    if m or t: prev[doc] = (m, t)
    out_m.append(m); out_t.append(t); out_c.append(conf); out_how.append(how)
rt['mine_c'], rt['trader_c'], rt['name_conf'], rt['name_how'] = out_m, out_t, out_c, out_how
for (raw, m, t, c, h), g in rt[rt.name_how.isin(['spelling matched'])].groupby(['party_raw', 'mine_c', 'trader_c', 'name_conf', 'name_how'], dropna=False):
    LOG.append(('supplier', raw, ' / '.join(x for x in [t, m] if isinstance(x, str)), c, h, len(g)))
LOG.append(('supplier', '(blank, ditto or size only)', 'party of the row above, same sheet', 'medium', 'carried down from the row above', int((rt.name_how == 'carried down from the row above').sum())))

# ---------- buyers ----------
def bnorm(s):
    s = str(s).upper().replace('&', ' AND ')
    s = re.sub(r'\(.*?\)', ' ', s) if 'CONS' not in s else s
    s = re.sub(r'\b(M/S|PVT|PVTY|PRIVATE|LTD|LIMITED|LLP|CO|COMPANY|AND|THE)\b|[^A-Z0-9 ]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()
sl = T['sales_dispatch_line'].copy()
names = sl.buyer.dropna().astype(str)
cnt = names.value_counts()
keys = {}
for n in cnt.index: keys[n] = bnorm(n)
# fixed spelling clusters (same company, different typing)
MANUAL = {'SHAMBAHVI ISPAT': 'SHAMBHAVI ISPAT', 'PARSHAV TRADING': 'PARSHVA TRADING', 'GAJKESHARI STEEL ALLOYS': 'GAJKESARI STEELS ALLOYS',
          'GAJKESHARI STEELS ALLOYS': 'GAJKESARI STEELS ALLOYS', 'GAJKESARI STEEL ALLOYS': 'GAJKESARI STEELS ALLOYS', 'AR ISPAT': 'A R ISPAT', 'RAIPUR METALLIKS': 'RAIPUR METALIKS',
          'AARADHNA ENTERPRISES': 'AARADHANA ENTERPRISES', 'MAHALAXMI CASTING': 'MAHALAXMI CASTINGS', 'AJAY INGOT ROLLING': 'AJAY INGOT ROLLING MILL',
          'AMBER AGRAWAL': 'AMBER AGARWAL', 'P K AGARWAL': 'P K AGRAWAL', 'GODAWARI TRADER': 'GODAWARI TRADERS', 'AGARWAL MINERAL': 'AGARWAL MINERALS',
          'HARSH VINIMAY ISPAT': 'HARSH VINIMAY', 'MASHIVA STEEL STEEL ALLOYS': 'MASHIVA STEEL ALLOYS', 'MASHIVA STEEL AN D ALLOYS': 'MASHIVA STEEL ALLOYS',
          'VOICEUP ENTERPRISES CONS VIRAJ STEEL ENERGY': 'VOICEUP ENTERPRISES'}
MED = {'HARSH VINIMAY ISPAT', 'VOICEUP ENTERPRISES CONS VIRAJ STEEL ENERGY'}
# automatic: near-identical keys (ratio >= 94) fold into the more frequent one
order = sorted(set(keys.values()), key=lambda k: -sum(cnt[n] for n in keys if keys[n] == k))
rep = {}
for k in order:
    k2 = MANUAL.get(k, k)
    if k2 == k:
        for r in rep.values():
            pass
        best = next((r for r in dict.fromkeys(rep.values()) if fuzz.ratio(k, r) >= 94), None)
        if best and best != k: k2 = best
    rep[k] = k2
canon_label = {}
for n in cnt.index:
    k = rep[keys[n]]
    canon_label.setdefault(k, []).append(n)
best_name = {k: max(v, key=lambda n: (cnt[n], sum(c.islower() for c in n))) for k, v in canon_label.items()}
def buyer_canon(n):
    if not isinstance(n, str): return None
    return best_name[rep[keys[n]]]
for k, v in canon_label.items():
    if len(v) > 1:
        for n in v:
            if n != best_name[k]:
                LOG.append(('buyer', n, best_name[k], 'medium' if keys[n] in MED else 'high', 'same company, different spelling', int(cnt[n])))

# ---------- vehicles ----------
def plate(s):
    if not isinstance(s, str): return None
    p = re.sub(r'[^A-Z0-9]', '', s.upper())
    return p if re.match(r'^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{3,4}$', p) else (p or None)

pickle.dump(dict(rt=rt, buyer_canon={n: buyer_canon(n) for n in cnt.index}, LOG=LOG, ROLE=ROLE, MAT=MAT), open('/home/claude/app/clean.pkl', 'wb'))
log = pd.DataFrame(LOG, columns=['kind', 'written', 'canonical', 'confidence', 'how', 'rows'])
print(log.groupby(['kind', 'confidence']).rows.sum())
print('trucks with a source now:', int((rt.mine_c.notna() | rt.trader_c.notna()).sum()), 'of', len(rt))
print('buyers:', len(cnt), '->', len(best_name))
print(log[log.kind == 'buyer'].to_string())
