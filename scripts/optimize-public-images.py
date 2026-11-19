"""Convert referenced large originals; never recompress WebP or replace originals."""
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from io import BytesIO
import re,json
root=Path(__file__).resolve().parents[1]
refs=set()
for p in (root/'src').rglob('*'):
 if p.suffix in ['.js','.jsx','.css','.json']:
  refs.update(re.findall(r'''["'(](/[^\s"'<>?#)]+\.(?:png|jpg|jpeg))''',p.read_text(encoding='utf-8')))
report=[]
for url in sorted(refs):
 p=root/'public'/url.lstrip('/')
 if not p.is_file() or p.stat().st_size<200000:continue
 target=p.with_suffix('.webp');im=Image.open(p);im.load()
 if im.mode not in ['RGB','RGBA']:im=im.convert('RGBA' if 'transparency' in im.info else 'RGB')
 if target.exists():
  if Image.open(target).size!=im.size:raise ValueError('Existing WebP dimensions differ: '+url)
  mode='existing-skipped'
 else:
  # PNG flag and transparent art: exact pixels, no chroma subsampling artifacts.
  opts={'lossless':True,'quality':100,'method':6,'exact':True} if p.suffix.lower()=='.png' else {'quality':95,'method':6}
  data=BytesIO();im.save(data,format='WEBP',**opts)
  if len(data.getvalue())>=p.stat().st_size:continue
  target.write_bytes(data.getvalue());mode='lossless' if opts.get('lossless') else 'quality95'
 decoded=Image.open(target).convert(im.mode)
 diff=ImageChops.difference(im,decoded)
 extrema=diff.getextrema();maximum=max(v[1] for v in extrema)
 if mode=='lossless' and maximum!=0:raise ValueError('Lossless mismatch: '+url)
 report.append({'source':url,'webp':url.rsplit('.',1)[0]+'.webp','originalBytes':p.stat().st_size,'webpBytes':target.stat().st_size,'size':im.size,'mode':mode,'maxChannelDifference':maximum,'rms':ImageStat.Stat(diff).rms})
out=root.parent/'output/image-optimization-20261113';out.mkdir(exist_ok=True)
(out/'manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'files':len(report),'before':sum(x['originalBytes'] for x in report),'after':sum(x['webpBytes'] for x in report),'lossless':sum(x['mode']=='lossless' for x in report),'manifest':str(out/'manifest.json')},ensure_ascii=False),flush=True)
