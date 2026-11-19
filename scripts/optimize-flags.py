"""Encode flags from PNG originals, targeting 100 KB without forcing coarse quality."""
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from io import BytesIO
import json,math
root=Path(__file__).resolve().parents[1]
report_file=root.parent/'output/image-optimization-20261113/manifest.json'
report=json.loads(report_file.read_text(encoding='utf-8'))
for item in report:
 if not item['source'].startswith('/flags/'):continue
 im=Image.open(root/'public'/item['source'].lstrip('/')).convert('RGB')
 def encode(q):
  b=BytesIO();im.save(b,'WEBP',quality=q,method=6);return b.getvalue()
 selected=None
 for q in [96,94,92,90,88]:
  data=encode(q)
  if len(data)<=100000:selected=(q,data);break
 if selected is None:selected=(92,encode(92))
 q,data=selected
 if len(data)>300000:
  for q in [90,88,86,84]:
   data=encode(q)
   if len(data)<=300000:break
 if len(data)>300000:raise ValueError('Cannot meet 300 KB safely: '+item['source'])
 decoded=Image.open(BytesIO(data)).convert('RGB');diff=ImageChops.difference(im,decoded)
 item.update(webpBytes=len(data),mode='high-quality-webp',quality=q,maxChannelDifference=max(x[1] for x in diff.getextrema()),rms=ImageStat.Stat(diff).rms)
 (root/'public'/item['webp'].lstrip('/')).write_bytes(data)
 print(item['webp'],len(data),'quality',q,flush=True)
report_file.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
flags=[r for r in report if r['source'].startswith('/flags/')]
print(json.dumps({'flags':len(flags),'under100KB':sum(r['webpBytes']<=100000 for r in flags),'largestBytes':max(r['webpBytes'] for r in flags),'before':sum(r['originalBytes'] for r in flags),'after':sum(r['webpBytes'] for r in flags)}),flush=True)
# Native-resolution center details for visual QA; originals remain untouched.
names=['alania-imperial-v3','hohentein-gold-field-v2','roland-lantern-v8']
sheet=Image.new('RGB',(960,420*len(names)),(240,240,240))
from PIL import ImageDraw
draw=ImageDraw.Draw(sheet)
for i,name in enumerate(names):
 for j,ext in enumerate(['png','webp']):
  im=Image.open(root/'public/flags'/(name+'.'+ext)).convert('RGB')
  sheet.paste(im.crop((528,312,1008,712)),(j*480,i*420+20))
  draw.text((j*480+8,i*420+4),name+' '+ext,fill=(0,0,0))
sheet.save(report_file.parent/'flag-details-comparison.png')
