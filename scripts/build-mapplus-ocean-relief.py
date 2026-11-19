"""Bake a quiet parchment ocean wash from Atlas's aligned map renders.

Requires Pillow, numpy and opencv-python. No tiles or random noise are generated.
Geography alone supplies the basin/shelf bands, recolored to pale parchment.
The output uses normal alpha compositing, not a multiply/darkening wash.
These are visual proxies from rendered maps, not quantitative bathymetry.
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageChops


ROOT = Path(__file__).resolve().parents[1] / "public"
SOURCE = ROOT / "mapplus/natural-ridge-v2"


def blur(field, sigma):
    # Longitude wraps; latitude does not. Keep the world seam continuous.
    pad = int(np.ceil(sigma * 3)) + 1
    wrapped = np.pad(field, ((0, 0), (pad, pad)), mode="wrap")
    return cv2.GaussianBlur(wrapped, (0, 0), sigma, borderType=cv2.BORDER_REFLECT)[:, pad:-pad]


def read_rgb(path):
    return np.asarray(Image.open(path).convert("RGB"), dtype=np.float32) / 255


def smoothstep(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def bake(destination):
    geo = read_rgb(SOURCE / "style-geo.webp")
    h, w = geo.shape[:2]
    land = np.asarray(Image.open(ROOT / "map-cotton-study/route-land-mask.png")
                      .convert("L").resize((w, h), Image.Resampling.BILINEAR), dtype=np.float32) / 255
    # Exclude inland lakes as well as land; the ocean is the largest water body.
    _, components, stats, _ = cv2.connectedComponentsWithStats((land < .03).astype(np.uint8), 8)
    ocean = (components == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.float32)
    # Pale neutral geography pixels are ice. Slight inset also protects coast art.
    ice_free = smoothstep(.055, .16, geo[:, :, 2] - geo[:, :, 0])
    distance = cv2.distanceTransform(ocean.astype(np.uint8), cv2.DIST_L2, 5)
    coverage = ocean * ice_free * smoothstep(0, 5, distance)
    valid = ocean * (ice_free > .5)

    def sea_blur(field, sigma):
        weight = blur(valid, sigma)
        return blur(field * valid, sigma) / np.maximum(weight, 1e-5)

    luminance = np.array([.2126, .7152, .0722], dtype=np.float32)
    geo_luma = geo @ luminance
    # Retain the source's depth bands. Soften only their raster edges (1.2px),
    # without broad blur, additional elevation shadows or climatic tint.
    depth = np.clip((.88 - sea_blur(geo_luma, 1.2)) / .48, 0, 1)
    # Balance shallow highlights against pale, low-chroma deep water instead
    # of multiplying brown into every depth. Keep the depth field unchanged.
    stops = [0, .5, 1]
    palette = np.array([[232, 221, 198], [224, 213, 190], [208, 198, 176]])
    ink = np.stack([np.interp(depth, stops, palette[:, c]) for c in range(3)], axis=-1)
    # Leave the existing fine coastal rings readable beneath the color layer.
    alpha = .88 * coverage * smoothstep(4, 28, distance)
    rgba = np.dstack([ink, np.rint(alpha * 255)]).clip(0, 255).astype(np.uint8)
    overlay = Image.fromarray(rgba, "RGBA")
    destination.mkdir(parents=True, exist_ok=True)
    asset = destination / "ocean-depth-parchment-v8.webp"
    # Lossless alpha prevents faint halos on the protected land/ice pixels.
    overlay.save(asset, lossless=True, method=4)
    visible = coverage > .99
    report = {
        "sources": ["style-geo.webp"],
        "size": [w, h], "bytes": asset.stat().st_size,
        "geographicDepthWeight": 1, "edgeSofteningPixels": 1.2,
        "blendMode": "normal", "palette": palette.tolist(),
        "alphaPercentiles": np.percentile(alpha[visible], [5, 50, 95]).round(4).tolist(),
        "landPixelsWithInk": int(np.count_nonzero(rgba[:, :, 3][land > .5])),
        "icePixelsWithInk": int(np.count_nonzero(rgba[:, :, 3][ice_free == 0])),
    }
    assert report["landPixelsWithInk"] == report["icePixelsWithInk"] == 0
    (destination / "ocean-depth-parchment-v8.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report), flush=True)
    return overlay, geo, land


def preview(destination, overlay, geo, land):
    # Match the current base pyramid and 30% cotton layer for art review.
    base = Image.new("RGB", overlay.size)
    for x in range(8):
        for y in range(4):
            base.paste(Image.open(ROOT / f"mapplus/terrain-16k-clean-v1/4/{x}/{y}.webp"), (512*x, 512*y))
    coast_path = destination / "coast-preview.png"
    coast = Image.open(coast_path).convert("RGBA").resize(base.size, Image.Resampling.LANCZOS) if coast_path.exists() else None
    base_float = np.asarray(base, dtype=np.float32) / 255
    texture = Image.open(ROOT / "map-cotton-study/handmade-cotton-paper-2k.jpg").convert("RGB")
    texture = texture.resize((512, 512), Image.Resampling.LANCZOS)
    paper = Image.new("RGB", base.size)
    for x in range(8):
        for y in range(4):
            paper.paste(texture, (512*x, 512*y))

    def finish(pixels, name, coast_on_top=True):
        image = Image.fromarray(np.rint(np.clip(pixels, 0, 1)*255).astype(np.uint8))
        if coast_on_top and coast is not None:
            image.paste(coast, (0, 0), coast)
        image = Image.blend(image, ImageChops.multiply(image, paper), .3)
        image.save(destination / f"{name}-full.jpg", quality=94, subsampling=0)
        image.resize((1600, 800), Image.Resampling.LANCZOS).save(destination / f"{name}.jpg", quality=94)
        return image

    rgba = np.asarray(overlay, dtype=np.float32) / 255
    after = finish(base_float * (1-rgba[:, :, 3:4]) + rgba[:, :, :3]*rgba[:, :, 3:4], "ocean-relief-after")
    old = np.asarray(Image.open(SOURCE / 'ocean-depth-parchment-v7.webp'), dtype=np.float32)/255
    before = finish(base_float * (1-old[:, :, 3:4]) + old[:, :, :3]*old[:, :, 3:4], "ocean-relief-before")
    crop = (1300, 440, 2780, 1360)
    comparison = Image.new("RGB", (1480, 1840))
    comparison.paste(before.crop(crop), (0, 0))
    comparison.paste(after.crop(crop), (0, 920))
    comparison.save(destination / "ocean-relief-comparison.jpg", quality=94)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=SOURCE)
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args()
    result = bake(args.output)
    if args.preview:
        preview(args.output, *result)
