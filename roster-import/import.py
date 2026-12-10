"""Import traceable public sporting data; never invent missing footballers."""
import csv, glob, json, pathlib, re, sys, unicodedata, collections
import duckdb
ROOT=pathlib.Path(sys.argv[1])
OUT=pathlib.Path(sys.argv[2])
mapping=json.loads(pathlib.Path(__file__).with_name('teams.json').read_text())
db=duckdb.connect()
def norm(s):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD',str(s or '')).encode('ascii','ignore').decode().lower())
def files(table):
    p=list(ROOT.rglob(table+'/*.parquet'))
    if not p: raise ValueError('Missing table '+table)
    return [str(x) for x in p]
def table(table, cols):
    a=db.execute('SELECT '+cols+' FROM read_parquet(?)',[files(table)])
    names=[x[0] for x in a.description]
    return [dict(zip(names,x)) for x in a.fetchall()]
def unique_index(rows,key):
    result=collections.defaultdict(list)
    for row in rows: result[norm(row[key])].append(row)
    return result
clubs=table('club','wikipedia_title,name_en,name_local,name_fr,category,has_squads')
squads=table('squad','season,club,player,player_qid,shirt_number,position,stint,confidence,source_title,source_lang,source_revid')
nations=table('national_team_squad','title,seq,shirt_number,position,player_name,player_qid,caps,goals')
national_meta=table('national_team','title,squad_date')
national_dates={n['title']:str(n['squad_date'] or '') for n in national_meta}
stats=table('stat_club',"player_qid,player,season,competition_group,apps")
apps=collections.defaultdict(int)
for s in stats:
    if s['competition_group']=='League' and re.search(r'202[56]',s['season'] or '') and s['apps'] is not None:
        key=s['player_qid'] or norm(s['player'])
        apps[key]=max(apps[key],int(s['apps']))
clubidx=unique_index(squads,'club')
nationalidx=unique_index(nations,'title')
alias={
 'CATM':['Atlético de Madrid','Club Atlético de Madrid'],'CRMA':['Real Madrid'],'CATH':['Athletic Club','Athletic Club de Bilbao'],
 'CCEL':['Celta Vigo','Celta de Vigo'],'CDEP':['Deportivo La Coruña'],'CINT':['Inter Milan','FC Internazionale Milano','Internazionale'],
 'CMIL':['A.C. Milan'],'CJUV':['Juventus FC','Juventus'],'CNAP':['S.S.C. Napoli','Napoli'],'CROM':['A.S. Roma'],'CLAZ':['S.S. Lazio'],
 'CATA':['Atalanta BC','Atalanta'],'CFIO':['ACF Fiorentina','Fiorentina'],'CBOL':['Bologna FC 1909','Bologna FC'],
 'CBAY':['Bayern Munich'],'CB04':['Bayer Leverkusen'],'CSVW':['Werder Bremen'],'CPSG':['Paris Saint-Germain F.C.','Paris Saint-Germain'],
 'COM':['Olympique de Marseille','Marseille'],'COLY':['Olympique Lyonnais','Lyon'],'CMON':['AS Monaco FC','AS Monaco'],
 'CLOS':['Lille OSC','LOSC Lille'],'COGC':['OGC Nice'],'CRCL':['RC Lens'],'CSLB':['S.L. Benfica','Benfica'],'CFCP':['FC Porto','Porto'],
 'CSCP':['Sporting CP','Sporting Clube de Portugal'],'CAJA':['AFC Ajax','Ajax'],'CPSV':['PSV Eindhoven','PSV'],'CFEY':['Feyenoord Rotterdam'],
 'CBOC':['Club Atlético Boca Juniors'],'CRIV':['Club Atlético River Plate','River Plate'],'CFLA':['CR Flamengo','Flamengo'],
 'CPAL':['SE Palmeiras','Palmeiras'],'CSAN':['Santos FC','Santos'],'CCOR':['SC Corinthians Paulista','Corinthians'],'CMIA':['Inter Miami CF','Inter Miami'],
 'CAME':['Club America','América'],'CZE':['Czechia','Czech Republic'],'KOR':['Korea Republic','South Korea'],'CPV':['Cabo Verde','Cape Verde'],
 'COD':['DR Congo','Democratic Republic of the Congo','Congo DR'],'CIV':["Côte d'Ivoire",'Ivory Coast'],'TUR':['Türkiye','Turkey'],
 'USA':['United States','United States of America','United States men']}
def club_rows(code,name):
    names=[name]+alias.get(code,[])
    for c in clubs:
        if c['has_squads'] and any(norm(c[k]) in set(map(norm,names)) for k in ['wikipedia_title','name_en','name_local','name_fr']):
            names.append(c['wikipedia_title'])
    candidates=[]
    for name in names: candidates.extend(clubidx.get(norm(name),[]))
    unique={ (r['season'],r['club'],r['player_qid'] or norm(r['player'])):r for r in candidates}
    groups=collections.defaultdict(list)
    for r in unique.values():
        if r['stint']!='left_mid' and r['player'] and r['position'] in ('GK','DF','MF','FW') and r.get('confidence')=='attested':
            groups[(r['season'],r['club'])].append(r)
    # Require a usable, unambiguous single club-season. Prefer the latest attested season.
    eligible=[(k,v) for k,v in groups.items() if len(v)>=11 and any(x['position']=='GK' for x in v)]
    if not eligible:return [],None
    key,rows=max(eligible,key=lambda kv:(kv[0][0],len(kv[1])))
    return rows,key[0]
def national_rows(code,name):
    for n in [name]+alias.get(code,[]):
        for suffix in [' national football team'," men's national soccer team"," men's national football team",' national soccer team','']:
            rows=nationalidx.get(norm(n+suffix),[])
            if len(rows)>=11 and any(x['position']=='GK' for x in rows):return rows, national_dates.get(rows[0]['title'],'')
    return [],None
def build(rows,national,season):
    role={'GK':'GK','DF':'DEF','MF':'MID','FW':'FWD'}
    out=[];seen=set()
    for r in rows:
        name=r.get('player_name') if national else r.get('player')
        if not name or r['position'] not in role:continue
        key=r.get('player_qid') or norm(name)
        if key in seen:continue
        seen.add(key)
        count=apps.get(key)
        caps=r.get('caps') if national else None
        # An explicitly non-official participation index, not an EA Sports skill score.
        evidence=max(count or 0,min(60,caps or 0))
        rating=min(90,60+round(evidence*0.5)) if count is not None or caps is not None else None
        out.append({'id':key,'name':name,'role':role[r['position']],'number':r['shirt_number'] if r['shirt_number'] and 0<r['shirt_number']<=99 else None,'rating':rating,'apps':count,'caps':caps})
    return sorted(out,key=lambda r:({'GK':0,'DEF':1,'MID':2,'FWD':3}[r['role']],-(r['rating'] or 0),r['name']))
result={};missing=[];coverage=[]
for national,key in [(False,'clubs'),(True,'nations')]:
    for code,name in mapping[key].items():
        rows,season=(national_rows if national else club_rows)(code,name)
        players=build(rows,national,season)
        if len(players)<11 or not any(p['role']=='GK' for p in players):missing.append(code)
        else:result[code]={'name':name,'season':season,'source':'OpenFootballBase data-1.46.1','players':players}
        coverage.append({'code':code,'team':name,'count':len(players),'season':season,'roles':dict(collections.Counter(p['role'] for p in players))})
overrides=json.loads(pathlib.Path(__file__).with_name('overrides.json').read_text())
for code,entry in overrides.items():
    result[code]=entry
    missing=[x for x in missing if x!=code]
    for row in coverage:
        if row['code']==code:
            row.update(count=len(entry['players']),season=entry['season'],roles=dict(collections.Counter(p['role'] for p in entry['players'])))
assert len(mapping['nations'])==54 and len(mapping['clubs'])==78
assert not set(mapping['nations']) & set(mapping['clubs'])
assert len(result)==132, f"Missing team rosters: {missing}"
OUT.mkdir(parents=True,exist_ok=True)
(OUT/'rosters.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
(OUT/'coverage.json').write_text(json.dumps({'teams':len(result),'players':sum(len(v['players']) for v in result.values()),'missing':missing,'coverage':coverage},ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'teams':len(result),'players':sum(len(v['players']) for v in result.values()),'missing':missing},ensure_ascii=False))
for row in coverage:
    if row['code'] in missing:print('MISSING',row)
