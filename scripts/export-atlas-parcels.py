"""Extract authored Atlas land cells and province IDs; never regenerate terrain.

Cell corners use the spherical triangle centroids used by Atlas's area overlays.
Coordinates match mapplus's equirectangular map and central meridian.
"""
import gzip
import hashlib
import json
import math
import struct
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
meta = json.loads((ROOT / 'public/mapplus/manifest.json').read_text(encoding='utf-8'))
archive = ROOT / ('public' + meta['atlasArchiveUrl'])

def read_part(z, name):
    b = gzip.decompress(z.read(f'parts/{name}.gz'))
    assert b[:8] == b'CIVSNAP1'
    size = struct.unpack_from('<I', b, 8)[0]
    head = json.loads(b[12:12 + size])
    offset = (12 + size + 7) // 8 * 8
    def array(a):
        formats = {'F32': 'f', 'I32': 'i', 'U32': 'I', 'U8': 'B'}
        return struct.unpack_from('<' + str(a['n']) + formats[a['t']], b, offset + a['o'])
    return head, array

with zipfile.ZipFile(archive) as z:
    world, wa = read_part(z, 'map')
    civ, ca = read_part(z, 'civ')
mesh = world['mesh']
x, y, xyz, tri, water = [wa(a) for a in [mesh['x'], mesh['y'], mesh['xyz'], mesh['triangles'], world['water']]]
province = ca(civ['regions']['of'])
shift = meta['sourceCentralMeridian'] / 360 * 2048
corners = [[] for _ in x]
for t in range(0, len(tri), 3):
    ids = tri[t:t + 3]
    a, b, c = [sum(xyz[3 * i + axis] for i in ids) for axis in range(3)]
    length = math.sqrt(a*a + b*b + c*c)
    px = ((math.atan2(b, a) + math.pi) / (2 * math.pi) * 2048 - shift) % 2048
    py = (0.5 - math.asin(max(-1, min(1, c / length))) / math.pi) * 1024
    for i in ids:
        corners[i].append((px, py))
cells = []
for i in range(len(x)):
    if water[i] != 0:
        continue
    cx = (x[i] - shift) % 2048
    points = [(cx + (px-cx+1024) % 2048 - 1024, py) for px, py in corners[i]]
    points.sort(key=lambda p: math.atan2(p[1]-y[i], p[0]-cx))
    if len(points) < 3:
        continue
    cells.append({'id': i, 'province': province[i], 'center': [round(cx, 4), round(y[i], 4)],
                  'polygon': [[round(px, 4), round(py, 4)] for px, py in points]})
result = {'version': 1, 'worldId': meta['worldId'], 'worldCheck': meta['worldCheck'],
          'archiveSha256': hashlib.sha256(archive.read_bytes()).hexdigest(),
          'centralMeridian': meta['sourceCentralMeridian'], 'width': 2048, 'height': 1024,
          'source': 'Civ Atlas', 'sourceUrl': meta['sourceUrl'], 'cells': cells,
          'provinces': [{'id': i, 'name': name or f'州 {i + 1}'} for i, name in enumerate(civ['regions']['name'])]}
target = ROOT / 'public/mapplus/parcels/cells.json'
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(f'Exported {len(cells)} land cells, {len(result["provinces"])} provinces; {target.stat().st_size} bytes')
