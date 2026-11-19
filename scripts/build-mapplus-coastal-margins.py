"""Build the raster margins behind the live MapPlus coastline SVG (Pillow)."""
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parents[1] / "public"
manifest = json.loads((ROOT / "mapplus/manifest.json").read_text(encoding="utf-8"))
grid = manifest["geographicTiles"]
width, height = grid["sourceWidth"], grid["sourceHeight"]
mask_path = ROOT / manifest["landColorMaskUrl"].lstrip("/")
land = Image.open(mask_path).getchannel("A").point(lambda alpha: 255 if alpha >= 128 else 0)
vector = Image.open(sys.argv[1]).convert("L").point(lambda value: 255 if value >= 128 else 0)
if vector.size != land.size:
    raise ValueError("The rendered SVG mask must match the geographic tile resolution")
if ImageChops.difference(vector, land).histogram()[255] > width * height * 0.01:
    raise ValueError("The rendered SVG mask does not align with the geographic land mask")

# The baked land tint fades farther inland than the shore ink extends out to sea.
sea = ImageChops.invert(land)
kernel = ImageFilter.MinFilter(3)
land_inner = land.filter(kernel).filter(kernel)
land_source = land_inner.filter(kernel).filter(kernel)
sea_source = sea.filter(kernel).filter(kernel)
core = ImageChops.lighter(
    ImageChops.invert(ImageChops.lighter(land_inner.filter(kernel), sea_source)),
    ImageChops.difference(vector, land),
)
# Feather only on the land side. Keep the offshore rings at their original contrast.
feather = ImageChops.subtract(land, land_source.filter(kernel)).point(lambda value: 96 if value else 0)
blend = ImageChops.lighter(core, feather)
band = blend.point(lambda value: 255 if value else 0)
offsets = sorted(
    ((dx, dy) for dx in range(-10, 11) for dy in range(-10, 11)),
    key=lambda offset: offset[0] ** 2 + offset[1] ** 2,
)


def assemble(variant):
    canvas = Image.new("RGB", (width, height))
    for row in range(grid["rows"]):
        for col in range(grid["columns"]):
            x0, x1 = [round(i * width / grid["columns"]) for i in (col, col + 1)]
            y0, y1 = [round(i * height / grid["rows"]) for i in (row, row + 1)]
            left, top = min(grid["bleedPixels"], x0), min(grid["bleedPixels"], y0)
            url = grid["url"].format(variant=variant, row=row, col=col)
            with Image.open(ROOT / url.lstrip("/")) as tile:
                canvas.paste(tile.crop((left, top, left + x1 - x0, top + y1 - y0)), (x0, y0))
    return canvas


def build_margin(canvas, side, clean, output):
    # A second pass can use narrow islands and channels lost by the erosion.
    clean_pixels, side_pixels = clean.load(), side.load()
    source = canvas.load()
    margin = Image.new("RGBA", canvas.size)
    pixels = margin.load()
    for index, value in enumerate(band.tobytes()):
        if not value:
            continue
        y, x = divmod(index, width)
        sample = (x, y)
        for candidates in (clean_pixels, side_pixels):
            match = next(
                (((x + dx) % width, y + dy) for dx, dy in offsets
                 if 0 <= y + dy < height and candidates[(x + dx) % width, y + dy]),
                None,
            )
            if match is not None:
                sample = match
                break
        pixels[x, y] = (*source[sample], 255)
    repaired = Image.composite(margin.convert("RGB"), canvas, blend)
    repaired.putalpha(band)
    repaired.save(output, lossless=True, method=4)


for water in (0, 1):
    canvas = assemble(f"default-w{water}-m0")
    build_margin(canvas, land, land_source, mask_path.with_name(f"coastal-land-w{water}.webp"))
    build_margin(canvas, sea, sea_source, mask_path.with_name(f"coastal-sea-w{water}.webp"))
