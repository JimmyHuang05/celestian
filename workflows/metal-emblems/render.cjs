// Offline rasterizer for Celestian relief emblems. See README.md for the drawing conventions.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const output = path.resolve(__dirname, '../../output/metal-emblems');
const sizes = [192, 75, 53, 32];
const W = 480,
  size = W * W,
  px = W / 120;
const unit = x => Math.max(0, Math.min(1, x));
const raw = {
  width: W,
  height: W,
  channels: 1
};

// 固定种子，方便改稿时只比较图形差异。
let seed = 786594;
const rand = () => {
  seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
  return seed / 4294967296;
};
const noise = Float32Array.from({
  length: size
}, () => rand() - .5);
function grain(x, y, scale) {
  let u = x / scale,
    v = y / scale,
    X = u | 0,
    Y = v | 0,
    f = u - X,
    l = v - Y,
    p = X + Y * W;
  return ((1 - f) * noise[p] + f * noise[p + 1]) * (1 - l) + l * ((1 - f) * noise[p + W] + f * noise[p + W + 1]);
}
async function blur(buf, amt) {
  return sharp(buf, {
    raw
  }).greyscale().blur(amt * px).raw().toBuffer();
}
async function render(file) {
  // 暗色天灾压低反光和颗粒，保留冰洞、裂谷的暗部层次。
  const disaster = path.basename(file).startsWith('pollution-core-');
  const grainStrength = disaster ? .42 : .55;
  const gloss = disaster ? .72 : 1;
  const blackPoint = disaster ? 3 : 6;
  const image = sharp(file);
  const {
    width,
    height,
    format
  } = await image.metadata();
  if (format !== 'svg' || width !== W || height !== W) throw Error(file + ' 需要 480 × 480 SVG');
  const base = await image.toColourspace('srgb').ensureAlpha().raw().toBuffer();
  // 色阶控制浮雕高度，透明度独立决定外形。
  const heightMap = Buffer.alloc(size),
    alpha = Buffer.alloc(size);
  for (let i = 0; i < size; i++) {
    const p = i * 4,
      A = base[p + 3],
      v = .3 * base[p] + .59 * base[p + 1] + .11 * base[p + 2];
    alpha[i] = A;
    heightMap[i] = A * unit(.32 + v * .0022 + unit((v - 18) / 38) * .19);
  }
  // 两级倒角、环境遮蔽和两层投影。
  const [fine, broad, occlusion, shadowMap, edge] = await Promise.all([blur(heightMap, .67), blur(heightMap, 2.1), blur(heightMap, 4.2), blur(alpha, 2.65), blur(alpha, 1.05)]);
  if (!alpha.some(Boolean)) throw Error(file + " 没有可见图形");
  const out = Buffer.alloc(size * 4);
  for (let u = 4 * W; u < size - 4 * W; u++) {
    const x = u % W,
      Y = u / W | 0,
      p = u * 4,
      A = alpha[u] / 255;
    if (x < 4 || x > W - 5) continue;
    const shadow = unit(shadowMap[u - 7 * W - 4] / 255 * 1.38 + edge[u] / 255 * 2.25);
    out[p + 3] = 255 * (A + (1 - A) * shadow);
    if (!alpha[u]) continue;
    const fleck = grain(x, Y, 5) * .42 + grain(x, Y, 11) * .23 + grain(x, Y, 22) * .1 + noise[u] * .34;
    // 由局部高度差计算法线，叠加细微划痕和偏上方的高光。
    const diff = dx => (fine[u + dx] - fine[u - dx]) * .026 + (broad[u + dx] - broad[u - dx]) * .033;
    const dx = diff(3) + fleck * .19,
      dy = diff(3 * W) + fleck * .34;
    const norm = Math.hypot(dx, dy, 1),
      light = (-.51 * -dx + .73 * dy + .46) / norm;
    const spec = Math.pow(unit((.31 * dx + .46 * dy + .83) / norm), 10);
    const contrast = unit(.5 + Math.abs(heightMap[u] - occlusion[u]) / 55);
    const fall = 1.15 - Y / W * .33 - x / W * .105;
    const ambient = .85 + .5 * (light - .45) + .15 * unit((heightMap[u] - broad[u]) / 40) + fleck * grainStrength;
    const shade = Math.max(.12, ambient * fall);
    const polish = gloss * (spec * (55 + 85 * contrast) + Math.max(0, light - .77) * 80) * (.65 + fleck * .65) * unit((heightMap[u] - 70) / 65);
    const baseL = base[p] * .3 + base[p + 1] * .55 + base[p + 2] * .15;
    for (let f = 0; f < 3; f++) {
      let v = base[p + f] * .96 + baseL * .04;
      out[p + f] = Math.round(255 * unit(((v - blackPoint) * shade + polish + (f === 2 ? 2 : 0)) / 255) * A);
    }
  }
  return {
    data: out,
    raw: {
      width: W,
      height: W,
      channels: 4
    }
  };
}
async function main() {
  const args = process.argv.slice(2);
  const examples = path.join(__dirname, 'examples');
  const files = args.length ? args : fs.readdirSync(examples).filter(n => n.endsWith('.svg')).sort().map(n => path.join(examples, n));
  const names = files.map(file => path.parse(file).name);
  if (new Set(names.map(n => n.toLowerCase())).size !== files.length) throw Error('输入文件名重复，请使用不同名称');
  for (const dir of [...sizes, 'webp']) fs.mkdirSync(path.join(output, String(dir)), {
    recursive: true
  });
  const layers = [];
  const cols = Math.min(5, files.length);
  for (const [index, file] of files.entries()) {
    const name = names[index];
    const {
      data,
      raw
    } = await render(file);
    console.log(index + 1, name);
    for (const wh of sizes) {
      const png = await sharp(data, {
        raw
      }).resize(wh, wh, {
        kernel: 'lanczos3'
      }).sharpen({
        sigma: .55,
        m1: .4,
        m2: 1.15
      }).png().toBuffer();
      fs.writeFileSync(path.join(output, String(wh), name + '.png'), png);
      if (wh === 192) await sharp(png).webp({
        quality: 94,
        alphaQuality: 100,
        effort: 6,
        smartSubsample: true
      }).toFile(path.join(output, 'webp', name + '.webp'));
      const x = index % cols * 208,
        y = Math.floor(index / cols) * 300;
      const left = x + {
        192: 8,
        75: 13,
        53: 97,
        32: 164
      }[wh];
      const top = y + {
        192: 8,
        75: 210,
        53: 221,
        32: 231
      }[wh];
      if (wh === 53) layers.push({
        input: Buffer.from('<svg width="63" height="63" xmlns="http://www.w3.org/2000/svg"><circle cx="31.5" cy="31.5" r="31" fill="#f2efe6"/><circle cx="31.5" cy="31.5" r="26.5" fill="none" stroke="#b18b50"/></svg>'),
        left: left - 5,
        top: top - 5
      });
      layers.push({
        input: png,
        left,
        top
      });
    }
  }
  const create = {
    width: 208 * cols,
    height: 300 * Math.ceil(files.length / cols),
    channels: 3,
    background: '#223142'
  };
  await sharp({
    create
  }).composite(layers).png().toFile(path.join(output, 'proof.png'));
  console.log(output);
}
main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
