"""Build small fallback images from the deployed 30-degree tiles (Pillow required)."""
from pathlib import Path
from PIL import Image
import json
ROOT=Path(__file__).resolve().parents[1]
p=ROOT/'public/mapplus/manifest.json';m=json.loads(p.read_text(encoding='utf-8'));g=m['geographicTiles']
base=g['url'].split('/{variant}/')[0];root=ROOT/'public'/base.lstrip('/');out=root/'overviews';out.mkdir(exist_ok=True)
w,h=g['sourceWidth'],g['sourceHeight'];bleed=g['bleedPixels']
for folder in root.iterdir():
 if not folder.is_dir() or not (folder/'0-0.webp').exists():continue
 canvas=Image.new('RGB',(w,h))
 for row in range(g['rows']):
  for col in range(g['columns']):
   x0,y0=round(col*w/g['columns']),round(row*h/g['rows']);x1,y1=round((col+1)*w/g['columns']),round((row+1)*h/g['rows'])
   left,top=min(bleed,x0),min(bleed,y0)
   with Image.open(folder/f'{row}-{col}.webp') as tile:canvas.paste(tile.crop((left,top,left+x1-x0,top+y1-y0)),(x0,y0))
 canvas.resize((1024,512),Image.Resampling.LANCZOS).save(out/(folder.name+'.webp'),quality=87,method=5)
g['previewUrl']=base+'/overviews/{variant}.webp';p.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Overview images updated; full-resolution tiles unchanged.')
