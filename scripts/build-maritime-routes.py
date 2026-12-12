from pathlib import Path
import sys, json, gzip, struct, math, heapq, hashlib
R=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(R/'output/navigation-runtime'))
import numpy as np
from scipy.ndimage import distance_transform_edt, label
from scipy.spatial import cKDTree
from PIL import Image
OUT=R/'output/maritime-plan';OUT.mkdir(exist_ok=True)
PUB=R/'github/public/map-cotton-study'
W,H=2048,1024
S=2048/W
raw=gzip.open(R/'output/mapplus-natural-ridge-v2/world.snapshot.gz','rb').read()
n=struct.unpack_from('<I',raw,8)[0];head=json.loads(raw[12:12+n]);start=(12+n+7)//8*8
DT={'F32':'<f4','U8':'u1','I32':'<i4','U32':'<u4'}
def array(v):return np.frombuffer(raw,dtype=DT[v['t']],count=v['n'],offset=start+v['o'])
x=(array(head['mesh']['x'])-31.68515625/360*2048)%2048;y=array(head['mesh']['y'])
coords=np.column_stack([x,y]);tree=cKDTree(np.concatenate([coords+[-2048,0],coords,coords+[2048,0]]))
yy,xx=np.mgrid[:H,:W];_,idx=tree.query(np.column_stack([xx.ravel()*S,yy.ravel()*S]));idx%=len(x)
fields={key:array(head[key])[idx].reshape(H,W) for key in ['temperature','precipitation','seaIce','elevation','water']}
for key in ['u','v']:fields[key]=array(head['currents'][key])[idx].reshape(H,W)
# Geometry is rendered from the CURRENT coast, with all SVG definitions retained.
fine=np.asarray(Image.open(R/'output/route-land.png').convert('L'))>20
assert .1<fine.mean()<.8,'Empty or inverted land mask'
finedist=distance_transform_edt(~np.tile(fine,(1,3)))[:,2048:4096]
D=finedist[::int(S),::int(S)]/S
# Account for the line's half width (~0.52 source px) plus a clear buffer.
SEA=D>=1.1
SEA[:10]=False;SEA[-10:]=False
labels,count=label(np.tile(SEA,(1,3)));counts=np.bincount(labels.ravel());counts[0]=0
oceanlabels=set(np.unique(labels[:,W:2*W][labels[:,W:2*W]==counts.argmax()]))
# Three repeats connect both sides of the map; exclude enclosed lakes and isolated pixels.
SEA=labels[:,W:2*W]==counts.argmax()
cities={c['title']:c for c in json.loads((R/'output/navigation-cities.json').read_text(encoding='utf8'))}
ports={};portnotes=[]
def port(name):
 if name in ports:return ports[name]
 c=cities[name];cx,cy=np.array(c['point'])*[W,H]
 candidates=[]
 for b in range(max(11,int(cy)-60),min(H-11,int(cy)+61)):
  for a in range(int(cx)-60,int(cx)+61):
   if SEA[b,a%W] and D[b,a%W]>=2.0:candidates.append((math.hypot((a-cx)*math.cos(math.radians(90-cy/H*180)),b-cy),a,b))
 if not candidates:raise ValueError('No open sea approach '+name)
 _,a,b=min(candidates)
 if math.hypot(a-cx,b-cy)*S>25:raise ValueError('Port disconnected or misplaced: '+name)
 ports[name]=(a%W,b)
 field={k:round(float(fields[k][b,a%W]),2) for k in ['temperature','precipitation','seaIce','elevation']}
 portnotes.append({'name':name,'description':c['description'],'marker':c['point'],'approach':[a/W,b/H],'markerOffsetSourcePixels':round(math.hypot(a-cx,b-cy)*S,2),'latitude':round(90-cy/H*180,2),**field})
 return ports[name]
def winds(shift):
 lat=90-yy/H*180;lat=np.where((lat>=0)==(shift>0),lat-shift,lat) if shift else lat
 def sm(t):t=np.clip(t,0,1);return t*t*(3-2*t)
 a=np.abs(lat);ang=math.atan2(.4,-1)-math.pi*sm((a-25)/10)+math.pi*sm((a-55)/10)
 return np.cos(ang),np.sin(ang)*np.where(lat>=0,1,-1),(1-2*sm((a-25)/10))**2*(1-2*sm((a-55)/10))**2
WINDS=[winds(s) for s in [-6,6]]
coslat=np.maximum(.18,np.cos(np.radians(90-np.arange(H)/H*180)))
# Relative costs, not knots. Ocean mode allows offing; coastal mode favors a broad coast corridor.
DIR=[(1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)]
def gridpath(a,b,mode):
 q=[(0.,0.,a)];cost={a:0.};prev={};visited=0
 def heuristic(p):dx=min(abs(p[0]-b[0]),W-abs(p[0]-b[0]));return .10*math.hypot(dx,p[1]-b[1])
 while q:
  _,g,p=heapq.heappop(q)
  if g!=cost[p]:continue
  if p==b:break
  x,y=p;visited+=1
  for dx,dy in DIR:
   nx,ny=(x+dx)%W,y+dy
   if not(10<=ny<H-10) or not SEA[ny,nx] or not SEA[y,nx] or not SEA[ny,x]:continue
   length=math.hypot(dx*coslat[y],dy);norm=length
   windcost=[]
   for wx,wy,strength in WINDS:
    dot=(dx*coslat[y]*wx[y,x]+dy*wy[y,x])/norm
    # Headwind corridors require beating/waiting; no fictional ability to sail straight into wind.
    windcost.append((1+3*max(0,-dot)**2+.5*(1-strength[y,x])) if mode=='ocean' else (1+.65*max(0,-dot)**2))
   wind=sum(windcost)/2+.12*abs(windcost[0]-windcost[1])
   flow=(dx*coslat[y]*fields['u'][y,x]+dy*fields['v'][y,x])/norm
   cur=max(.8,min(1.2,1-.18*flow))
   near=2/max(1,D[ny,nx])
   coast=.035*max(0,D[ny,nx]-9) if mode=='coastal' else 0
   ice=8*fields['seaIce'][ny,nx]
   cold=.05*max(0,5-fields['temperature'][ny,nx])
   # No regular polar shortcut, even where the model leaves a gap in ice.
   polar=.12*max(0,abs(90-ny/H*180)-60)**1.4
   ng=g+length*(wind*cur+near+coast+ice+cold+polar)
   npair=(nx,ny)
   if ng<cost.get(npair,1e99):cost[npair]=ng;prev[npair]=p;heapq.heappush(q,(ng+heuristic(npair),ng,npair))
 else:raise ValueError('No route '+str((a,b)))
 p=[b]
 while p[-1]!=a:p.append(prev[p[-1]])
 p.reverse();out=[np.array(p[0],float)*S]
 for v in p[1:]:
  x,y=np.array(v,float)*S;x+=round((out[-1][0]-x)/2048)*2048;out.append(np.array([x,y]))
 return out,g

def clear(points,buffer=1.1):
 a=np.asarray(points);ix=np.rint(a[:,0]).astype(int)%2048;iy=np.rint(a[:,1]).astype(int)
 return bool(np.all((iy>=0)&(iy<1024)) and np.all(finedist[iy,ix]>=buffer))
def line(a,b,spacing=.4):
 n=max(2,math.ceil(np.linalg.norm(b-a)/spacing));return np.linspace(a,b,n+1)
def simplifypath(raw):
 p=[raw[0]];i=0
 while i<len(raw)-1:
  # Avoid shortcutting a deliberately chosen wind corridor or entire bays.
  j=min(i+40,len(raw)-1)
  while j>i+1 and not clear(line(raw[i],raw[j]),1.6):j-=1
  p.append(raw[j]);i=j
 for _ in range(12):
  nxt=p.copy()
  for i in range(1,len(p)-1):
   c=.5*p[i]+.25*(p[i-1]+p[i+1])
   if clear(np.concatenate([line(p[i-1],c),line(c,p[i+1])]),1.6):nxt[i]=c
  p=nxt
 return p

def cubic(c):
 n=max(12,math.ceil(sum(np.linalg.norm(c[i+1]-c[i]) for i in range(3))/.2));t=np.linspace(0,1,n+1)[:,None];u=1-t
 return u**3*c[0]+3*u*u*t*c[1]+3*u*t*t*c[2]+t**3*c[3]
def curves(p):
 # Rounded-polyline construction never overshoots an unchecked global spline.
 out=[];last=p[0]
 for i in range(1,len(p)-1):
  a,b,c=p[i-1:i+2];v=b-a;w=c-b;lv=np.linalg.norm(v);lw=np.linalg.norm(w)
  if min(lv,lw)<.01:continue
  trim=min(22,lv*.42,lw*.42)
  for _ in range(12):
   entry=b-v/lv*trim;leave=b+w/lw*trim
   curve=np.array([entry,entry+(b-entry)*2/3,leave+(b-leave)*2/3,leave])
   if clear(cubic(curve),1.1) and clear(line(last,entry),1.1):break
   trim*=.65
  else:raise ValueError('Cannot smooth coast safely')
  out.append(np.array([last,last+(entry-last)/3,last+2*(entry-last)/3,entry]));out.append(curve);last=leave
 end=p[-1];out.append(np.array([last,last+(end-last)/3,last+2*(end-last)/3,end]))
 assert all(clear(cubic(c)) for c in out)
 return out

families=[
 {'id':'spice','name':'香料与鸢尾花沿岸线','mode':'coastal','stops':['耶希尔港','阿克罗克雷姆','瓦尔蒙城','香佩安市','国王城','圣特尔莫','布鲁马港','灰岛港','奥伦河畔德拉文顿','维多利亚港']},
 {'id':'amber','name':'塞雷诺海分拨线','mode':'coastal','stops':['香佩安市','欧佩里亚','马里纳比安卡']},
 {'id':'victoria','name':'维多利亚洲际线','mode':'ocean','stops':['维多利亚港','摩尔茅斯','滨海艾恩德'],'returnLeg':['滨海艾恩德','摩尔茅斯']},
 {'id':'colonial','name':'新大陆粮材集运线','mode':'coastal','stops':['滨海艾恩德','哈伯里港','普雷斯科特']},
 {'id':'north','name':'北洋与东方接续线','mode':'coastal','stops':['莱文特里','北港','北岬要塞','伏棱','斯韦特洛加万']},
 {'id':'south','name':'南方殖民地补给线','mode':'ocean','stops':['国王城','贝拉港','威廉明娜港','布拉德茅斯']},
]
if not (OUT/'routes-before-planning.json').exists(): (OUT/'routes-before-planning.json').write_bytes((PUB/'routes.json').read_bytes())
routes=[];checks=[];seen={}
for family in families:
 pairs=list(zip(family['stops'],family['stops'][1:]))
 if family.get('returnLeg'):pairs.append(tuple(family['returnLeg']))
 for k,(a,b) in enumerate(pairs):
  key='|'.join(sorted([a,b])) if family['id']!='victoria' else a+'>'+b
  if key in seen:continue
  seen[key]=True
  mode=family['mode']
  if family['id']=='victoria' and k==0:mode='coastal'
  if family['id']=='south' and k==2:mode='coastal'
  raw,cost=gridpath(port(a),port(b),mode);p=simplifypath(raw);cs=curves(p);sample=np.concatenate([cubic(c) for c in cs]);fineidx=np.rint(sample).astype(int)
  norm=np.array([2048,1024]);coords=(sample[::max(1,math.ceil(len(sample)/250))]/norm).tolist()
  coords=[[x%1,y] for x,y in coords]
  route={'id':family['id']+'-'+str(k),'name':family['name']+'：'+a+'—'+b,'points':coords,'smooth':1,'curves':[(c/norm).tolist() for c in cs],'family':family['id'],'from':a,'to':b,'mode':mode,'seasonal':family['id']=='north','direction':'eastbound-return' if family['id']=='victoria' and k==2 else 'outbound' if family['id']=='victoria' and k==1 else 'service-corridor'}
  routes.append(route)
  stats={'id':route['id'],'from':a,'to':b,'samples':len(sample),'minimumClearanceSourcePixels':round(float(finedist[fineidx[:,1],fineidx[:,0]%2048].min()),2),'relativeCost':round(cost,2),'controlPoints':len(p),'wrapsMapEdge':bool(sample[:,0].min()<0 or sample[:,0].max()>2048)}
  checks.append(stats);print(a,'->',b,stats,flush=True)
result={'version':1,'routes':routes,'planning':{'era':'1850–1870 analogue; sail-led cargo, sail-assisted coastal steam where facilities support it','sourceSnapshotSha256':hashlib.sha256(raw if isinstance(raw,bytes) else gzip.open(R/'output/mapplus-natural-ridge-v2/world.snapshot.gz','rb').read()).hexdigest(),'families':families,'limitations':['No monthly weather or calibrated speed','No harbor soundings/tides/coaling inventories','Winter/summer wind belts, not a resolved regional monsoon','Directions are inferred trade corridors; not exact historical facts']}}
(OUT/'routes-candidate.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
(OUT/'validation.json').write_text(json.dumps({'landFraction':float(fine.mean()),'ports':portnotes,'routes':checks},ensure_ascii=False,indent=2),encoding='utf8')
print('Candidate complete:',len(routes),'unique legs')
