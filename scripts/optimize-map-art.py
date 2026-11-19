from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from io import BytesIO
import re,json
root=Path(__file__).resolve().parents[1];report=[]
dest=root/'public/map-ships/optimized-v1';dest.mkdir(exist_ok=True)
for p in sorted((root/'public/map-ships').glob('ship-*.svg')):
 text=p.read_text(encoding='utf-8')
 compact=re.sub(r'<\?xml.*?\?>|<!--.*?-->','',text,flags=re.S)
 def path_data(m):
  value=m[1]
  value=re.sub(r'(?<![\d.])(-?)0\.(\d+)',r'\1.\2',value)
  value=re.sub(r'\s*([MmZzLlHhVvCcSsQqTtAa])\s*',r'\1',value)
  value=re.sub(r'\s+(-)',r'\1',value)
  return 'd="'+value.strip()+'"'
 compact=re.sub(r'\bd="([^"]*)"',path_data,compact)
 compact=re.sub(r'>\s+<','><',compact).strip()
 target=dest/p.name;target.write_text(compact,encoding='utf-8')
 report.append({'source':str(p.relative_to(root/'public')),'target':str(target.relative_to(root/'public')),'before':p.stat().st_size,'after':target.stat().st_size})
def webp(source,target,quality):
 p=root/'public'/source;im=Image.open(p);out=root/'public'/target
 im.save(out,'WEBP',quality=quality,method=6)
 decoded=Image.open(out).convert(im.mode)
 if im.mode=='RGBA':
  assert ImageChops.difference(im.getchannel('A'),decoded.getchannel('A')).getbbox() is None
  bg=Image.new('RGBA',im.size,'#e5d9bb');a=Image.alpha_composite(bg,im).convert('RGB');b=Image.alpha_composite(bg,decoded).convert('RGB')
 else:a=im;b=decoded
 diff=ImageChops.difference(a,b)
 report.append({'source':source,'target':target,'before':p.stat().st_size,'after':out.stat().st_size,'quality':quality,'dimensions':im.size,'rms':ImageStat.Stat(diff).rms})
webp('map-cotton-study/handmade-cotton-paper-2k.jpg','map-cotton-study/handmade-cotton-paper-2k-q88-v1.webp',88)
webp('mapplus/natural-ridge-v2/ocean-depth-parchment-v8.webp','mapplus/natural-ridge-v2/ocean-depth-parchment-v8-q98-v1.webp',98)
out=root.parent/'output/map-speed-optimization';out.mkdir(exist_ok=True)
(out/'art-manifest.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'files':len(report),'before':sum(r['before'] for r in report),'after':sum(r['after'] for r in report),'backgrounds':report[-2:]},ensure_ascii=False))
