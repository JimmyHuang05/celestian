"""Split the original Atlas fonts into on-demand WOFF2 packs without changing glyphs."""
from pathlib import Path
import sys,json,re,hashlib
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT.parent/'.tools/font-optimization'))
from fontTools import subset
from fontTools.ttLib import TTFont
fonts=ROOT/'public/mapplus/fonts';out=fonts/'v2';out.mkdir(exist_ok=True)
labels=json.loads((ROOT/'public/map/world-240705-base-v2/labels-index.json').read_text(encoding='utf-8'))['data']
placements=(ROOT/'public/mapplus/placements.json').read_text(encoding='utf-8')
# Include placed names and all name overrides; other glyphs stay available on demand.
text=''.join(r['title'] for r in labels)+(ROOT/'src/map-label-overrides.js').read_text(encoding='utf-8')
# Ship all initial map lettering in one small priority pack. Route names and
# saved custom labels formerly triggered dozens of fallback shards on cold loads.
text+=placements
saved=ROOT.parent/'output/map-placement-backups/project-placements.json'
if saved.exists():text+=saved.read_text(encoding='utf-8')
for file in [ROOT/'public/map-cotton-study/routes.json',ROOT/'src/studies/route-labels.js']:
 if file.exists():text+=file.read_text(encoding='utf-8')
css=[];report=[]
def pack(path,family,points,name):
 f=TTFont(path,recalcTimestamp=False);opts=subset.Options();opts.flavor='woff2';s=subset.Subsetter(options=opts);s.populate(unicodes=points);s.subset(f);f.flavor='woff2';target=out/(name+'.woff2');f.save(target);data=target.read_bytes();digest=hashlib.sha256(data).hexdigest()[:12];dest=out/(name+'-'+digest+'.woff2');target.replace(dest)
 ranges=','.join('U+%X'%p for p in sorted(points))
 css.append('@font-face{font-family:'+family+';src:url("/mapplus/fonts/v2/'+dest.name+'") format("woff2");font-weight:400;font-display:swap;unicode-range:'+ranges+'}')
 report.append({'file':dest.name,'bytes':len(data),'glyphs':len(points)})
zh=fonts/'atlas-kangxi-full.ttf';cmap=set(TTFont(zh).getBestCmap());first=cmap.intersection(map(ord,text));pack(zh,'CelestianAtlasZh',first,'atlas-zh-names')
rest=sorted(cmap-first)
for i in range(0,len(rest),256):pack(zh,'CelestianAtlasZh',rest[i:i+256],f'atlas-zh-{i//256:02}')
en=fonts/'atlas-pirata-full.ttf';pack(en,'CelestianAtlasEn',set(TTFont(en).getBestCmap()),'atlas-en')
(ROOT/'src/fonts/atlas.css').write_text('\n'.join(css)+'\n',encoding='utf-8')
(out/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
assert len(first)+len(rest)==len(cmap)
print(json.dumps({'first':report[0],'english':report[-1],'packs':len(report),'coverage':len(cmap)}))
