"""Validate generated ownership against coast, city affiliations and coordinates."""
import json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT.parent/'.tools/map-registration'))
import numpy as np
import cv2
from PIL import Image
read=lambda p:json.loads(p.read_text(encoding='utf8'))
p=ROOT/'public/mapplus/political-study-v2'
meta=read(ROOT/'public/mapplus/manifest.json');data=read(p/'countries.json');audit=read(p/'audit.json')
assert data['coordinateSystemSha256']==meta['coordinateSystemSha256']
ownership=np.array(Image.open(p/'ownership.png'));h,w=ownership.shape
mask=np.array(Image.open(ROOT/('public'+meta['landColorMaskUrl'])).getchannel('A'))
mask=cv2.resize(mask,(w,h),interpolation=cv2.INTER_LINEAR)>127
assert not np.any(ownership[~mask]),'Political land ownership spills into sea or lakes'
assert len(data['data'])==25 and len({r['region_id'] for r in data['data']})==25
for i in range(1,26):assert np.count_nonzero(ownership==i)>0
coastal=[]
for a in audit['anchors']:
    if a.get('designAnchor'):continue
    x=min(w-1,round(a['x']*w/2048));y=min(h-1,round(a['y']*h/1024))
    expected=25 if any(r['id']==a['id'] and r['to']=='维斯廷' for r in audit['cityBoundaryChanges']) else a['country']
    if ownership[y,x]==expected:continue
    assert not mask[y,x],f'Affiliated city assigned incorrectly: {a["title"]}'
    r=40
    patch=ownership[max(0,y-r):min(h,y+r+1),max(0,x-r):min(w,x+r+1)]
    assert np.any(patch==a['country']),f'Coastal city has no affiliated nearby coast: {a["title"]}'
    coastal.append(a['title'])
assert not audit['anchorCompetition'],'Competing country overrides a fixed city anchor'
assert len(audit['cityBoundaryChanges'])==9 and all(r['to']=='维斯廷' for r in audit['cityBoundaryChanges'])
assert audit['peninsulaAreas']['希斯伯尼亚']==max(audit['peninsulaAreas'].values())
assert .24<=audit['peninsulaShares']['希斯伯尼亚']<=.26
assert sum(audit['peninsulaShares'][name]>.05 for name in ['罗塞塔城邦','蓝铜矿城邦','北湾小邦','西岬领主领'])==4
disputes=np.array(Image.open(p/'disputed.png'))
assert np.any(disputes) and not np.any(disputes[~mask])
source=read(p/'settlements-source.json');positions=read(ROOT/'public/mapplus/placements.json')['celestian-placement-new-estra-20cbce0ed04d']
assert all(s['position']==positions[s['id']] for s in source),'An existing city position changed'
print(json.dumps({'politicalUnits':25,'preservedCityPositions':len(source),'vestinCities':9,'hispaniaLargestOnPeninsula':True,'anchors':len(audit['anchors']),
  'noOwnershipOverWater':True,'coastalMarkers':coastal,'unassignedNationalities':len(audit['unassignedSettlements'])},ensure_ascii=False))
