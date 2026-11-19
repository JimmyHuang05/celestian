"""Build terrain tiles from the preserved source before the parchment overlay."""
from pathlib import Path
from PIL import Image
import json
root=Path(__file__).resolve().parents[1]/'public/mapplus'
image=Image.new('RGB',(16384,8192))
for row in range(12):
 for col in range(24):
  x0=round(col*16384/24); y0=round(row*8192/12)
  x1=round((col+1)*16384/24); y1=round((row+1)*8192/12)
  bx=max(0,x0-2);by=max(0,y0-2)
  with Image.open(root/'tiles-terrain-seedvr2-4x'/f'{row}-{col}.webp') as tile:
   image.paste(tile.crop((x0-bx,y0-by,x1-bx,y1-by)),(x0,y0))
dest=root/'terrain-16k-clean-v1';dest.mkdir(exist_ok=True)
for z in range(7):
 w=16384//2**(6-z);h=w//2
 level=image if z==6 else image.resize((w,h),Image.Resampling.LANCZOS)
 for x in range((w+511)//512):
  directory=dest/str(z)/str(x);directory.mkdir(parents=True,exist_ok=True)
  for y in range((h+511)//512):
   tile=Image.new('RGB',(512,512),level.getpixel((min(x*512,w-1),min(y*512,h-1))))
   tile.paste(level.crop((x*512,y*512,min(w,(x+1)*512),min(h,(y+1)*512))),(0,0))
   tile.save(directory/f'{y}.webp',quality=94,method=3)
 print('Level',z,w,h,flush=True)
image.resize((1024,512),Image.Resampling.LANCZOS).save(dest/'overview.webp',quality=94)
p=root/'manifest.json';meta=json.loads(p.read_text(encoding='utf-8'))
meta['terrainPyramid']={'url':'/mapplus/terrain-16k-clean-v1/{z}/{x}/{y}.webp','previewUrl':'/mapplus/terrain-16k-clean-v1/overview.webp','width':16384,'height':8192,'tileSize':512,'minZoom':0,'maxZoom':6}
meta['geographicTiles']['baseVariant']='default-terrain-4x-w0-m0'
meta['geographicTiles']['detail']['url']='/mapplus/tiles-terrain-seedvr2-4x/{row}-{col}.webp'
p.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
