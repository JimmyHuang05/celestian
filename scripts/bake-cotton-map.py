"""Bake unchanged parchment, water, coastline and white ice into whole images."""
from pathlib import Path
from PIL import Image, ImageChops, ImageOps
import gc
Image.MAX_IMAGE_PIXELS = 180_000_000
root = Path(__file__).resolve().parents[1] / 'public'
dest = root / 'map-cotton-study'
texture = Image.open(dest / 'handmade-cotton-paper-2k.jpg').convert('RGB')
water = Image.open(root / 'mapplus/natural-ridge-v2/waterways-hydrology-8k-shore-clipped.webp').convert('RGBA')

def paper(size):
    tile = texture.resize((size[0]//8, size[0]//8), Image.Resampling.LANCZOS)
    canvas = Image.new('RGB', size)
    for y in range(0,size[1],tile.height):
        for x in range(0,size[0],tile.width): canvas.paste(tile,(x,y))
    return canvas

def bake(style):
    default = style == 'default'
    base = Image.open(dest/'terrain-full.jpg' if default else root/f'mapplus/natural-ridge-v2/style-{style}.webp').convert('RGB')
    size = base.size
    ice = mask = None
    if default:
        # Match the previous southern-only ice filter, without a live SVG filter.
        top = round(size[1]*870/1024)
        original = base.crop((0,top,size[0],size[1]))
        mask = original.getchannel('B').point(lambda v: max(0,min(255,round(v*12-9.4*255))))
        ice = ImageOps.grayscale(original).convert('RGB')
        overlay = Image.open(dest/'coast-baked.png').convert('RGBA').resize(size,Image.Resampling.LANCZOS)
        base.paste(overlay,(0,0),overlay.getchannel('A'))
        del overlay,original
    tex = paper(size)
    hydro = water.resize(size,Image.Resampling.LANCZOS)
    for wet in [0,1]:
        result=base.copy()
        if wet: result.paste(hydro,(0,0),hydro.getchannel('A'))
        multiplied=ImageChops.multiply(result,tex)
        result=Image.blend(result,multiplied,.30)
        del multiplied
        if default: result.paste(ice,(0,top),mask)
        if default: result.save(dest/f'{style}-w{wet}-full.jpg',quality=95,subsampling=0)
        result.resize((4096,2048),Image.Resampling.LANCZOS).save(dest/f'{style}-w{wet}-overview.jpg',quality=94,subsampling=0)
        del result
    print(style,'baked',flush=True)
    del base,tex,hydro
    gc.collect()

for style in ['default','ecology','elevation','geo','temperature','precipitation','blank']: bake(style)
