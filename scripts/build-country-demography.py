"""Export terrain/climate settlement weights from the active world archive.

These are worldbuilding estimates, not measured population. Country boundaries
are applied live by the map; no user draft is changed by this script.
"""
import json, gzip, struct, zipfile, math
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'.tools/map-registration'))
import numpy as np
root=Path(__file__).resolve().parents[1]
meta=json.loads((root/'public/mapplus/manifest.json').read_text(encoding='utf8'))
with zipfile.ZipFile(root/('public'+meta['atlasArchiveUrl'])) as z:
    raw=gzip.decompress(z.read('parts/map.gz'))
n=struct.unpack_from('<I',raw,8)[0]
world=json.loads(raw[12:12+n]);base=(12+n+7)//8*8
def arr(a):
    return np.frombuffer(raw,dtype={'F32':'<f4','F64':'<f8','I32':'<i4','U32':'<u4','U8':'u1'}[a['t']],count=a['n'],offset=base+a['o'])
mesh=world['mesh'];x=(arr(mesh['x'])-meta['sourceCentralMeridian']/360*2048)%2048;y=arr(mesh['y'])
height=arr(world['elevation']);temp=arr(world['temperature']);rain=arr(world['precipitation']);land=arr(world['water'])==0
xyz=arr(mesh['xyz']).reshape(-1,3);tri=arr(mesh['triangles']).reshape(-1,3)
area=np.linalg.norm(np.cross(xyz[tri[:,1]]-xyz[tri[:,0]],xyz[tri[:,2]]-xyz[tri[:,0]]),axis=1)/6
weights=np.zeros(len(x))
for k in range(3): np.add.at(weights,tri[:,k],area)
adj=arr(mesh['adj']);starts=arr(mesh['adjStart'])
samples=[]
for i in np.flatnonzero(land):
    neighbors=adj[starts[i]:starts[i+1]] if i+1<len(starts) else adj[starts[i]:]
    relief=float(np.mean(np.abs(height[neighbors]-height[i]))) if len(neighbors) else 0
    # Temperate, adequately watered lowlands support more people. Cold, dry,
    # very wet, high and rugged terrain reduce carrying capacity continuously.
    warmth=max(.025,math.exp(-((float(temp[i])-17)/17)**2))
    moisture=max(.04,min(1,float(rain[i])/750))*min(1,2500/max(1,float(rain[i])))
    terrain=1/(1+(max(0,float(height[i]))/1200)**1.5)/(1+relief/350)
    samples.append([round(float(x[i]),3),round(float(y[i]),3),round(float(weights[i]),9),round(warmth*moisture*terrain,5)])
out={'coordinateSystemSha256':meta['coordinateSystemSha256'],'source':meta['atlasArchiveUrl'],'method':'temperature optimum 17C; precipitation optimum 750–2500mm; altitude and local relief penalties; spherical mesh area weights; calibrated to Alania 137 million on 9.5 million km²','samples':samples}
(root/'public/mapplus/country-demography.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf8')
print(f'Exported {len(samples)} land samples; temperature range {temp[land].min():.1f}..{temp[land].max():.1f}, precipitation {rain[land].min():.1f}..{rain[land].max():.1f}')
