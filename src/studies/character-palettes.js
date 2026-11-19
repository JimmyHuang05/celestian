// Shared pigments for the doorway and each card's blue ink. Gold stays untouched.
export const characterPalettes = [
  { name: '墨靛', ink: '#303b61' },
  { name: '钢蓝', ink: '#465e6d' },
  { name: '灰绿', ink: '#637063' },
  { name: '海青', ink: '#326772' },
  { name: '炭灰', ink: '#42454a' },
  { name: '灰紫', ink: '#6b587d' },
]

// A selective SVG ink filter: recolor only blue-dominant pixels of the shared frame.
// Preserve the original alpha, printed light/dark detail, ivory and gold ornament.
export function mountCardPigments() {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.position = 'absolute'
  svg.innerHTML = `<defs>${characterPalettes.map(({ ink }, i) => {
    const rgb = [1, 3, 5].map(n => parseInt(ink.slice(n, n + 2), 16) / 145)
    return `<filter id="card-pigment-${i}" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" result="blue" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -4 0 4 0 -.15"/>
      <feComposite in="blue" in2="SourceGraphic" operator="in" result="mask"/>
      <feColorMatrix in="SourceGraphic" result="pigment" type="matrix" values="0 0 ${rgb[0]} 0 0  0 0 ${rgb[1]} 0 0  0 0 ${rgb[2]} 0 0  0 0 0 1 0"/>
      <feComposite in="pigment" in2="mask" operator="in" result="tinted"/>
      <feComposite in="SourceGraphic" in2="mask" operator="out" result="rest"/>
      <feComposite in="tinted" in2="rest" operator="arithmetic" k2="1" k3="1"/>
    </filter>`
  }).join('')}</defs>`
  document.body.append(svg)
  return () => svg.remove()
}
