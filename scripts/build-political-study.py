"""Terrain-led national border proposal; reads no legacy territory geometry.

The native world mesh constrains geographic detail. Raster output is for smooth
shared borders and exact authored-coast clipping, not invented terrain detail.
"""
import sys, json, gzip, struct, zipfile, heapq, math, hashlib
from pathlib import Path
from xml.sax.saxutils import escape
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / '.tools/map-registration'))
import numpy as np
import cv2
from PIL import Image

OUT = ROOT / 'public/mapplus/political-study-v2'
OUT.mkdir(parents=True, exist_ok=True)
read = lambda p: json.loads(p.read_text(encoding='utf-8'))
meta = read(ROOT / 'public/mapplus/manifest.json')
archive = ROOT / ('public' + meta['atlasArchiveUrl'])
with zipfile.ZipFile(archive) as z:
    raw = gzip.decompress(z.read('parts/map.gz'))
nhead = struct.unpack_from('<I', raw, 8)[0]
world = json.loads(raw[12:12+nhead]); base = (12+nhead+7)//8*8
def arr(a):
    return np.frombuffer(raw, dtype={'F32':'<f4','I32':'<i4','U32':'<u4','U8':'u1','F64':'<f8'}[a['t']], count=a['n'], offset=base+a['o'])
mesh = world['mesh']; x=(arr(mesh['x'])-meta['sourceCentralMeridian']/360*2048)%2048; y=arr(mesh['y'])
water=arr(world['water']); land=water==0; elev=arr(world['elevation'])
temp=arr(world['temperature']); rain=arr(world['precipitation']); flux=arr(world['flux'])
adj=arr(mesh['adj']); starts=arr(mesh['adjStart']); xyz=arr(mesh['xyz']).reshape(-1,3)
tri=arr(mesh['triangles']).reshape(-1,3); count=len(x)
settlements=read(ROOT/'public/mapplus/political-study-v1/settlements-source.json')
constraints=read(ROOT/'design/political-study/constraints-v2.json')
(OUT/'settlements-source.json').write_text(json.dumps(settlements,ensure_ascii=False,indent=2),encoding='utf8')
(OUT/'constraints.json').write_text(json.dumps(constraints,ensure_ascii=False,indent=2),encoding='utf8')

# Only the identity/affiliation of existing places is inherited, never outlines.
names=['奥兰尼亚帝国','伊斯塔维拉王国','琥珀王国','琥珀共和国','海岸邦联','罗兰骑士团国','维洛戈里亚帝国','希斯伯尼亚','东方帝国','赫尔铎王国']
colors=['#a65e55','#c59347','#b78336','#6d91a0','#508a84','#8e83a8','#7d8b63','#b28090','#8b79a1','#678698']
rationales=[
 '保留奥兰尼亚本土、维斯廷及已记载殖民据点的归属。大陆内缘优先寻找山地阻隔；海外扩张范围限定在港口与城市支撑的腹地。维斯廷的文化差异不改变帝国主权。',
 '以洛雷迪亚和既有伊斯塔维拉城市群为核心，连接半岛河谷、农业腹地与属岛；北部交界依山地通行成本收束，避免切断既有城市归属。',
 '保留琥珀城、丽瓦绮澜、蓬泰科尔沃与马里纳比安卡的归属。与共和国之间采用山麓和河谷间的地形转折，保留同一文化圈分属两国的格局。',
 '以新琥珀城与现有共和国港口为核心组织北部腹地。香佩安市沿用地点归属记录，同时保留其自由市身份；这不代表另创一个国家。',
 '沿用商业邦联的港口体系，优先连接可达的沿海低地与城市腹地；山地内侧不因靠近港口就全部并入邦联。',
 '以瓦尔蒙城、圣奥班和恩典港确定晨曦岛领土，保留骑士团国家的宗教与护航设定。',
 '以利莫加德、北岬要塞和伏棱确定北方帝国的已知控制点；斯韦特洛加万单列为海外港口腹地。寒冷地区允许更大的交通成本，避免按气温机械截断领土。',
 '以查士赫里忒及明确属于其圣约体系的克里奥里亚孔为核心，沿南部河港与盆地形成腹地。其他希腊式地名只作为文化线索，不作为已确认国籍。',
 '以塞利米耶为核心，沿可达的盆地与沿海腹地展开，在高山及气候转折处提高边界权重。缺乏城市锚点的边缘仍属方案推定。',
 '现有设定记载北部峡湾王政，但没有已定位首都。北方峡湾核心位置为本次方案的暂定锚点，整段疆界需要优先复核。',
]
explicit={'斯韦特洛加万':'维洛戈里亚帝国','布拉德茅斯':'奥兰尼亚帝国','塞利米耶':'东方帝国','利莫加德':'维洛戈里亚帝国','北岬要塞':'维洛戈里亚帝国','伏棱':'维洛戈里亚帝国','查士赫里忒':'希斯伯尼亚','克里奥里亚孔':'希斯伯尼亚'}
landids=np.flatnonzero(land)
def nearest(px,py):
    dx=(x[landids]-px+1024)%2048-1024
    return int(landids[np.argmin((dx*max(.4,math.cos((py/1024-.5)*math.pi)))**2+(y[landids]-py)**2)])
anchors=[]; unknown=[]
for s in settlements:
    country=explicit.get(s['title'],s.get('affiliation'))
    if country not in names:
        unknown.append({'title':s['title'],'position':s['position'],'reason':'现有资料没有明确国家归属'});continue
    px,py=s['position'][1],-s['position'][0]; ci=names.index(country)+1
    overseas=(ci==1 and (px>1100 or py>650)) or (ci==7 and px>1200)
    budget=90 if overseas else {1:165,2:125,3:105,4:100,5:105,6:58,7:245,8:135,9:280}.get(ci,130)
    anchors.append({'id':s['id'],'title':s['title'],'country':ci,'x':px,'y':py,'cell':nearest(px,py),'budget':budget,'basis':'城市资料明确归属' if s['title'] in explicit else '保留地点国家归属','overseas':overseas})
# A deliberately identified design assumption, not recovered legacy geometry.
anchors.append({'id':'herdor-proposal','title':'赫尔铎峡湾腹地（暂定）','country':10,'x':353,'y':98,'cell':nearest(353,98),'budget':235,'basis':'北部峡湾设定；位置待复核','overseas':False})
localUnits=constraints['localPolities']
rationales[0]='保留奥兰尼亚本土与既有海外据点。按用户修订收束东南国界；西侧维斯廷独立，边界西侧城市不再计入帝国。'
rationales[7]='按用户设定，希斯伯尼亚约占半岛陆地四分之一，仍是半岛最大的单一国家；其余约四分之三由另外四国分占。查士赫里忒、克里奥里亚孔和相连河谷构成核心腹地。阿克罗克雷姆保留同盟据点身份，不另计为独立国家。'
for unit in localUnits:
    names.append(unit['name']);colors.append(unit['color']);rationales.append(unit['basis'])
    px,py=unit['seed']
    anchors.append({'id':f'proposal-{len(names)}','title':unit['name']+'（方案核心）','country':len(names),'x':px,'y':py,'cell':nearest(px,py),'budget':unit['budget'],'basis':unit['basis'],'overseas':False,'designAnchor':True})

edges=[[] for _ in range(count)]
threshold=max(1,float(world['riverThreshold']))
for i in landids:
    for j in adj[starts[i]:starts[i+1]]:
        if not land[j]:continue
        dx=((float(x[j]-x[i])+1024)%2048-1024)*max(.35,math.cos((float(y[i]+y[j])/2048-.5)*math.pi))
        distance=math.hypot(dx,float(y[j]-y[i]))
        # The cost of crossing relief, rather than simply altitude, preserves
        # contiguous valleys; climate transitions influence but never dictate borders.
        relief=abs(float(elev[i]-elev[j]))/480 + max(0,float(elev[i]+elev[j])/2-1400)/1800
        climate=abs(float(temp[i]-temp[j]))*.035+abs(math.log1p(max(0,float(rain[i])))-math.log1p(max(0,float(rain[j]))))*.18
        river=.18*math.log1p(max(float(flux[i]),float(flux[j]))/threshold)
        along=flux[i]>threshold and flux[j]>threshold
        cost=distance*(1+relief+climate+(0 if along else river))*(.82 if along else 1)
        edges[i].append((int(j),cost))

# The user's lines are broad corridors, not literal borders. Seek a physical
# route in each corridor, favouring high ground, rivers and climate transitions.
routeCache={}; routeAudit=[]
def physicalSegment(a,b):
    key=tuple(sorted((tuple(a),tuple(b))))
    if key in routeCache:
        path=routeCache[key]
        return path if tuple(a)==key[0] else list(reversed(path))
    a0,b0=np.array(key[0]),np.array(key[1]);v=b0-a0;vv=float(v@v)
    proj=np.clip(((x-a0[0])*v[0]+(y-a0[1])*v[1])/max(vv,.01),0,1)
    deviation=np.hypot(x-a0[0]-proj*v[0],y-a0[1]-proj*v[1])
    start=nearest(*a0);goal=nearest(*b0);path=None
    for corridor in [18,30,48]:
        allowed=(deviation<corridor)&land;allowed[start]=True;allowed[goal]=True
        d={start:0.};prev={};q=[(0.,start)]
        while q:
            distance,i=heapq.heappop(q)
            if distance!=d[i]:continue
            if i==goal:break
            for j,_ in edges[i]:
                if not allowed[j]:continue
                length=math.hypot(float(x[j]-x[i]),float(y[j]-y[i]))
                altitude=max(0,float(elev[i]+elev[j])/2)
                river=min(float(flux[i]),float(flux[j]))>threshold
                climate=abs(float(temp[i]-temp[j]))*.05+abs(math.log1p(max(0,float(rain[i])))-math.log1p(max(0,float(rain[j]))))*.3
                feature=min(.6+2.8/(1+altitude/700),.85 if river else 10)/(1+min(.6,climate))
                cost=length*feature*(1+(float(deviation[j])/20)**2)
                nd=distance+cost
                if nd<d.get(j,float('inf')):d[j]=nd;prev[j]=i;heapq.heappush(q,(nd,j))
        if goal in d:
            chain=[goal]
            while chain[-1]!=start:chain.append(prev[chain[-1]])
            path=[[float(x[i]),float(y[i])] for i in reversed(chain)]
            break
    if path is None:path=[a0.tolist(),b0.tolist()]
    # Keep only gentle sub-cell smoothing, with no decorative/random wiggles.
    if len(path)>2:
        points=np.array(path);out=[points[0].tolist()]
        for p,q in zip(points[:-1],points[1:]):out.extend(((.75*p+.25*q).tolist(),(.25*p+.75*q).tolist()))
        out.append(points[-1].tolist());path=out
    routeAudit.append({'guide':[list(key[0]),list(key[1])],'points':len(path),'terrainRouted':len(path)>2})
    routeCache[key]=path
    return path if tuple(a)==key[0] else list(reversed(path))
def physicalLine(points,closed=False):
    vertices=points+[points[0]] if closed else points
    result=[]
    for a,b in zip(vertices[:-1],vertices[1:]):result.extend(physicalSegment(a,b))
    return result
refined={key:physicalLine(constraints[key],key=='fragmentedHighlands') for key in ['fragmentedHighlands','empireEastSouth','westernSpur','easternNorth']}
(OUT/'terrain-routed-guides.json').write_text(json.dumps({'routes':refined,'audit':routeAudit},ensure_ascii=False,indent=2),encoding='utf8')

scores=np.full((len(names),count),3000.,dtype=np.float32)
for ci,name in enumerate(names,1):
    d=scores[ci-1]; heap=[]
    for a in anchors:
        if a['country']==ci:
            seed=a['cell']; v=-a['budget']
            if v<d[seed]:d[seed]=v;heapq.heappush(heap,(v,seed))
    while heap:
        v,i=heapq.heappop(heap)
        if v>float(d[i])+1e-4:continue
        for j,cost in edges[i]:
            nv=v+cost
            if nv<d[j] and nv<(1600 if ci>10 or ci==8 else 50):
                d[j]=nv;heapq.heappush(heap,(float(d[j]),j))
    print('Solved',name,flush=True)
owner=np.where(scores.min(axis=0)<0,scores.argmin(axis=0)+1,0).astype(np.uint8)
owner[~land]=0
conflicts=[]
for a in anchors:
    if a['country']<=10 and owner[a['cell']]!=a['country']:
        conflicts.append({'title':a['title'],'competingCountry':names[owner[a['cell']]-1] if owner[a['cell']] else '待定','country':names[a['country']-1]})
    owner[a['cell']]=a['country']

# Original spherical mesh cell corners; no old political/province geometry.
centres=xyz[tri].sum(axis=1);centres/=np.linalg.norm(centres,axis=1)[:,None]
tx=((np.arctan2(centres[:,1],centres[:,0])+math.pi)/(2*math.pi)*2048-meta['sourceCentralMeridian']/360*2048)%2048
ty=(.5-np.arcsin(np.clip(centres[:,2],-1,1))/math.pi)*1024
corners=[[] for _ in range(count)]
for ti,ids in enumerate(tri):
    for i in ids:corners[i].append((float(tx[ti]),float(ty[ti])))
W,H,S=8192,4096,4
raster=np.zeros((H,W),np.uint8)
highRaster=np.zeros_like(raster);peninsulaRaster=np.zeros_like(raster);alternativeRaster=np.zeros_like(raster)
penLeft,penTop,penRight,penBottom=430*S,325*S,800*S,600*S
penFields=np.full((6,penBottom-penTop,penRight-penLeft),3000,dtype=np.float32)
# Interpolate geographic travel fields, not cell ownership: borders are not
# forced to follow Voronoi/hex edges. Extend coastal values into water only
# for clipping against the high-resolution, authored coastline afterwards.
renderScores=scores.copy()
for i in np.flatnonzero(~land):
    neighbors=adj[starts[i]:starts[i+1]]; neighbors=neighbors[land[neighbors]]
    if len(neighbors):renderScores[:,i]=scores[:,neighbors].mean(axis=1)
for ids in tri:
    values=renderScores[:,ids]
    if values.min()>=1600:continue
    vx=x[ids].astype(float);vy=y[ids].astype(float)
    vx=vx[0]+(vx-vx[0]+1024)%2048-1024
    for shift in [-2048,0,2048]:
        xx=(vx+shift)*S;yy=vy*S
        left=max(0,int(math.floor(xx.min())));right=min(W-1,int(math.ceil(xx.max())))
        top=max(0,int(math.floor(yy.min())));bottom=min(H-1,int(math.ceil(yy.max())))
        if right<left or bottom<top:continue
        den=(yy[1]-yy[2])*(xx[0]-xx[2])+(xx[2]-xx[1])*(yy[0]-yy[2])
        if abs(den)<1e-8:continue
        gx=np.arange(left,right+1,dtype=np.float32)[None,:]+.5
        gy=np.arange(top,bottom+1,dtype=np.float32)[:,None]+.5
        a=((yy[1]-yy[2])*(gx-xx[2])+(xx[2]-xx[1])*(gy-yy[2]))/den
        b=((yy[2]-yy[0])*(gx-xx[2])+(xx[0]-xx[2])*(gy-yy[2]))/den
        c=1-a-b;inside=(a>=-1e-5)&(b>=-1e-5)&(c>=-1e-5)
        field=values[:,0,None,None]*a+values[:,1,None,None]*b+values[:,2,None,None]*c
        labels=np.where(field[:10].min(axis=0)<0,field[:10].argmin(axis=0)+1,0).astype(np.uint8)
        view=raster[top:bottom+1,left:right+1];view[inside]=labels[inside]
        high=(field[10:19].argmin(axis=0)+11).astype(np.uint8)
        view=highRaster[top:bottom+1,left:right+1];view[inside]=high[inside]
        ids=np.array([7,19,20,21,22,23]);pen=(ids[field[ids].argmin(axis=0)]+1).astype(np.uint8)
        view=peninsulaRaster[top:bottom+1,left:right+1];view[inside]=pen[inside]
        l=max(left,penLeft);r=min(right+1,penRight);t=max(top,penTop);b=min(bottom+1,penBottom)
        if l<r and t<b:
            crop=inside[t-top:b-top,l-left:r-left]
            view=penFields[:,t-penTop:b-penTop,l-penLeft:r-penLeft]
            valuesCrop=field[ids,t-top:b-top,l-left:r-left]
            view[:,crop]=valuesCrop[:,crop]
        other=(field[1:10].argmin(axis=0)+2).astype(np.uint8)
        view=alternativeRaster[top:bottom+1,left:right+1];view[inside]=other[inside]
mask=np.array(Image.open(ROOT/('public'+meta['landColorMaskUrl'])).getchannel('A'))
mask=cv2.resize(mask,(W,H),interpolation=cv2.INTER_LINEAR)>127
def polygon(points):
    result=np.zeros((H,W),np.uint8)
    cv2.fillPoly(result,[np.rint(np.array(points)*S).astype(np.int32)],1)
    return result.astype(bool)
highZone=polygon(refined['fragmentedHighlands'])&mask
penNorth=physicalLine([[470,350]]+constraints['hispaniaPeninsula'][:6])
penZone=polygon(penNorth+[[800,355],[800,600],[430,600],[430,350]])&mask
# Keep the contiguous peninsula, excluding offshore islands and the knight state.
penCrop=penZone[penTop:penBottom,penLeft:penRight].astype(np.uint8)
_,components=cv2.connectedComponents(penCrop)
main=components[round(455.4*S)-penTop,round(677.8*S)-penLeft]
enclaveComponent=components[round(372.6151*S)-penTop,round(698.893*S)-penLeft]
enclaveZone=np.zeros_like(penZone)
if enclaveComponent and enclaveComponent!=main:
    enclaveZone[penTop:penBottom,penLeft:penRight]=components==enclaveComponent
penZone[penTop:penBottom,penLeft:penRight]=components==main
penZone &= mask & (raster!=6)
# Balance geographic influence fields, not rectangular/straight-line area cuts.
# Spherical area weights correct the equirectangular projection's distortion.
pm=penZone[penTop:penBottom,penLeft:penRight]
weights=np.cos(((np.arange(penTop,penBottom)+.5)/S/1024-.5)*math.pi)[:,None]*np.ones(pm.shape)
targets=np.array([.25,.22,.21,.18,.14]);bias=np.zeros(5)
sample=penFields[:5,::4,::4];sm=pm[::4,::4];sw=weights[::4,::4][sm]
costs=sample[:,sm]
for iteration in range(180):
    for i in range(5):
        other=np.delete(costs+bias[:,None],i,axis=0).min(axis=0)
        thresholdValues=other-costs[i]
        order=np.argsort(-thresholdValues)
        k=min(len(order)-1,int(np.searchsorted(np.cumsum(sw[order]),targets[i]*sw.sum())))
        bias[i]=.5*bias[i]+.5*thresholdValues[order[k]]
    bias-=bias.mean()
    selected=(costs+bias[:,None]).argmin(axis=0)
    shares=np.bincount(selected,weights=sw,minlength=5)/sw.sum()
    if max(abs(shares-targets))<.0015:break
print('Peninsula balance',shares.tolist(),'iterations',iteration,flush=True)
ids=np.array([8,20,21,22,23],dtype=np.uint8)
balanced=ids[(penFields[:5]+bias[:,None,None]).argmin(axis=0)]
view=peninsulaRaster[penTop:penBottom,penLeft:penRight];view[pm]=balanced[pm]
empire=polygon([[0,0],[317.73,0]]+refined['empireEastSouth']+[[0,391.55]])
revision=polygon([[0,150],[470,150],[470,395],[0,395]])&mask
raster[revision & empire & np.isin(raster,[0,1,2,3,4])]=1
cut=revision & ~empire & (raster==1)
raster[cut]=alternativeRaster[cut]
vestin=polygon([[0,285.73]]+refined['westernSpur']+physicalLine([[211.97,335.29],[190.55,339.31],[151.73,391.55]])+[[0,391.55]])&mask
raster[vestin]=25
# The eastern empire's northern edge follows the user's revised line.
eastNorth=refined['easternNorth']
eastSouth=polygon(eastNorth+[[1000,520],[640,520]])
eastArea=polygon([[550,0],[1050,0],[1050,520],[550,520]])&mask
raster[eastArea & eastSouth & np.isin(raster,[0,7,9])]=9
raster[eastArea & ~eastSouth & (raster==9)]=7
raster[highZone]=highRaster[highZone]
raster[(raster==8)&~penZone]=0
raster[penZone]=peninsulaRaster[penZone]
raster[enclaveZone&mask]=24
# Smooth shared ownership once; independent polygon smoothing would create gaps.
best=np.zeros((H,W),np.float32); smooth=np.zeros_like(raster)
for ci in range(len(names)+1):
    value=cv2.GaussianBlur((raster==ci).astype(np.float32),(0,0),3.2)
    win=value>best; smooth[win]=ci;best[win]=value[win]
# Guarantee all existing affiliated settlements retain a small contiguous home area.
for a in anchors:
    if a.get('designAnchor'):continue
    px,py=round(a['x']*S),round(a['y']*S)
    # The user's independence decision takes precedence over legacy affiliation.
    target=25 if vestin[min(H-1,py),min(W-1,px)] else a['country']
    cv2.circle(smooth,(px,py),8,target,-1)
smooth[~mask]=0
Image.fromarray(smooth).save(OUT/'ownership.png')

# Disputed corridors sit across adjoining jurisdictions rather than becoming
# uniform new states. They are an additional, non-owning cartographic overlay.
disputed=np.zeros((H,W),np.uint8)
kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(23,23))
for left,right in [(13,16),(15,18),(8,21)]:
    meet=cv2.dilate((smooth==left).astype(np.uint8),kernel)&cv2.dilate((smooth==right).astype(np.uint8),kernel)
    disputed|=meet
disputed&=mask.astype(np.uint8)
Image.fromarray(disputed*255).save(OUT/'disputed.png')
disputePaths=[]
for contour in cv2.findContours(disputed,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)[0]:
    if cv2.contourArea(contour)<8:continue
    pts=cv2.approxPolyDP(contour,.6,True)[:,0,:]/S
    disputePaths.append('M'+'L'.join(f'{px:.2f} {py:.2f}' for px,py in pts)+'Z')

paths=[]; records=[]; vertices=0
for ci,name in enumerate(names,1):
    contours,_=cv2.findContours((smooth==ci).astype(np.uint8),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
    commands=[]
    for contour in contours:
        if cv2.contourArea(contour)<4:continue
        pts=cv2.approxPolyDP(contour,.65,True)[:,0,:]/S
        vertices+=len(pts)
        commands.append('M'+'L'.join(f'{px:.2f} {py:.2f}' for px,py in pts)+'Z')
    path=''.join(commands)
    small=cv2.resize((smooth==ci).astype(np.uint8),(2048,1024),interpolation=cv2.INTER_NEAREST)
    distance=cv2.distanceTransform(small,cv2.DIST_L2,5)
    ly,lx=np.unravel_index(distance.argmax(),distance.shape)
    paths.append(f'<path data-region-id="political-{ci}" fill="{colors[ci-1]}" fill-rule="evenodd" d="{path}"><title>{escape(name)}</title></path>')
    records.append({'region_id':f'political-{ci}','title':name,'group_id':name,'is_primary':True,'politicalColor':colors[ci-1],
      'description':'【国界设计草案】'+rationales[ci-1]+' 此版仅为国家级划界；未着色陆地表示归属或控制范围尚未确定，不表示无主地。',
      'anchorCount':sum(a['country']==ci for a in anchors),'provisional':ci==10,
      'draftName':10<ci<25,'scope':localUnits[ci-11]['zone'] if ci>10 else 'established',
      'labelPosition':[int(lx),int(ly)],
      'kind':localUnits[ci-11].get('kind','polity') if ci>10 else 'country'})
defs='<defs><pattern id="political-disputed-hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V3" stroke="#69513d" stroke-width=".65"/></pattern></defs>'
disputes='<g data-political-disputes="true" pointer-events="none"><path fill="url(#political-disputed-hatch)" opacity=".7" d="'+''.join(disputePaths)+'"/></g>'
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024" preserveAspectRatio="none">'+defs+''.join(paths)+disputes+'</svg>'
(OUT/'territories.svg').write_text(svg,encoding='utf8')
(OUT/'countries.json').write_text(json.dumps({'coordinateSystemSha256':meta['coordinateSystemSha256'],'sourceArchiveSha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'data':records},ensure_ascii=False,indent=2),encoding='utf8')
boundaryChanges=[]
for a in anchors:
    if a.get('designAnchor'):continue
    actual=int(smooth[min(H-1,round(a['y']*S)),min(W-1,round(a['x']*S))])
    if actual!=a['country']:boundaryChanges.append({'id':a['id'],'title':a['title'],'from':names[a['country']-1],'to':names[actual-1] if actual else '待定','reason':'用户指定维斯廷独立' if actual==25 else '边界待核对'})
peninsulaAreas={names[i-1]:int(np.count_nonzero(penZone&(smooth==i))) for i in [8,20,21,22,23,24]}
landWeights=np.cos(((np.arange(H)+.5)/S/1024-.5)*math.pi)[:,None]
weighted={names[i-1]:float(np.sum((penZone&(smooth==i))*landWeights)) for i in [8,20,21,22,23,24]}
peninsulaShares={name:round(area/sum(weighted.values()),5) for name,area in weighted.items()}
assert weighted['希斯伯尼亚']==max(weighted.values()),f'Hispania must be largest: {peninsulaShares}'
assert .24<=peninsulaShares['希斯伯尼亚']<=.26,f'Quarter-share target missed: {peninsulaShares}'
audit={'version':2,'status':'proposal','nativeCells':count,'rasterSize':[W,H],'boundaryVertices':vertices,
 'cityBoundaryChanges':boundaryChanges,'peninsulaAreas':peninsulaAreas,'peninsulaShares':peninsulaShares,'disputedPixels':int(disputed.sum()),
 'countries':len(names),'anchors':anchors,'unassignedSettlements':unknown,'anchorCompetition':conflicts,
 'limitations':['地形依据来自原始网格；8K 输出只改善边界绘制，不增加地形实测精度。','赫尔铎缺少已定位城市，峡湾核心为暂定位置。','灰岛港的地点归属为琥珀王国，但区域预设将灰岛列为伊斯塔维拉；本次保留地点记录，需复核。','香佩安市保留共和国归属和自由市身份。','气候与地形是设计约束，不能独立证明历史国界。','空白陆地为归属待定；未绘制领海或海上国界。']}
(OUT/'audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'countries':len(names),'anchors':len(anchors),'vertices':vertices,'unassignedSettlements':len(unknown),'anchorCompetition':len(conflicts)}),flush=True)
