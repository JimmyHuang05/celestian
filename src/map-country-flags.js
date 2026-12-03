const NS = 'http://www.w3.org/2000/svg'
// Flag identity follows saved region IDs; display names may change freely.
export const COUNTRY_FLAGS = Object.freeze({
  'custom-region-69809':'/flags/kelovia-northern-dragon-v3.webp',
  'political-7':'/flags/velogoriya-white-bear-v15-75pct.webp',
  'custom-region-44930':'/flags/boravia-governorate-half-hoist-bold-v19.webp',
  'custom-region-55999':'/flags/arzania-dynastic-rosette-v2.webp',
  'custom-region-53260':'/flags/kartvelia-woven-cross-v2.webp',
  'custom-region-34341':'/flags/vardarija-red-black-fist-v3.webp',
  'custom-region-31013':'/flags/alberia-diagonal-eagle-v2.webp',
  'custom-region-34879':'/flags/velia-roman-gate-v2.webp',
  'custom-region-7878':'/flags/dalmerija-blue-white-lion-v2.webp',
  'custom-pannovia':'/flags/pannovia-republic-stag-local-v3.webp',
  'custom-tatria':'/flags/tatria-mountain-sun-v3.webp',
  'custom-region-58112':'/flags/montara-raised-torch-v3.webp',
  'custom-region-33599':'/flags/friula-golden-goat-v1.webp',
  'custom-region-42232':'/flags/dravija-crowned-marten-v1.webp',
  'custom-region-42338':'/flags/karnija-twelve-spoke-wheel-v2.webp',
  'custom-region-57007':'/flags/steiermark-governorate-half-hoist-v18.webp', // 利希玛帝国专员辖区
  'custom-region-60414':'/flags/valkonia-governorate-half-hoist-v18.webp', // 扎雷亚帝国专员辖区
  'custom-region-63066':'/flags/frienza-governorate-half-hoist-v18.webp', // 木罗尼军政管区
  'custom-region-64473':'/flags/feldkirch-governorate-half-hoist-v18.webp', // 格吕纳帝国专员辖区
  'custom-region-61881':'/flags/klavina-governorate-half-hoist-v18.webp', // 布雷加帝国专员辖区
  'custom-ciampiana':'/flags/ciampiana-spice-amphora-v1.webp', // 香佩安自由市
  'custom-1d92e13a-b16c-47e6-a8aa-4764e2a01136':'/flags/voronzo-imperial-colonial-v2.webp', // 沃龙佐边疆区
  'custom-a4b74f76-7439-4c19-941a-1ca12b73808c':'/flags/australand-crowned-shell-v2.webp', // 澳斯兰总督辖区
  'custom-0ee60450-6068-414c-922e-02d8b89ebab8':'/flags/providentia-colonial-v4.webp', // 普罗维登提亚联合拓殖区
  'custom-c037d371-0a4e-411b-99ab-e5133cc71dc8':'/flags/north-ingleton-colonial-v4.webp', // 英普顿殖民地
  'custom-4b691d1c-b1c3-4533-8432-044c260d391a':'/flags/clemeny-colonial-v4.webp', // 克莱蒙殖民地
  'custom-east-illyria':'/flags/siria-republic-olive-lion-v1.webp', // 迦玛勒共和国
  'custom-west-illyria':'/flags/siria-state-sword-lion-v1.webp', // 迦玛勒国
  'custom-hohentein':'/flags/hohentein-horizontal-black-white-gold-v5.webp', // 神圣的霍亨泰因帝国
  'custom-lindetal':'/flags/lindetal-dawn-swallow-v6.webp',
  'custom-isfar':'/flags/isfar-ivory-lion-v2.webp', // 伊士法尔崇高国
  'political-1':'/flags/alania-imperial-v3.webp', // 奥兰尼亚帝国
  'custom-long-bay':'/flags/long-bay-colonial-v1.webp',
  'political-2':'/flags/estavira-royal-tides-v2.webp', // 伊士达维拉王国
  'custom-san-vidal':'/flags/sayamara-rising-sun-v2.webp',
  'custom-sepalane':'/flags/sepalane-green-white-disc-v5.webp',
  'custom-albor':'/flags/albor-grain-scales-v1.webp',
  'custom-san-telmo':'/flags/san-madero-albatross-caravel-v5.webp',
  'political-3':'/flags/ambra-kingdom-pannovia-colors-v13.webp', // 拿威亚王国
  'political-4':'/flags/ambra-republic-pannovia-colors-v11.webp', // 威玛利自治公社
  'political-5':'/flags/coast-confederation-v2.webp', // 海岸邦联
  'political-6':'/flags/roland-lantern-v8.webp', // 圣兰德骑士团国
  'political-10':'/flags/herdor-crown-v4.webp', // 哈芬威王国
  'custom-d894a805-9988-44e3-9086-f8a305761d29':'/flags/hispernia-pegasus-v3.webp', // 希士伯尼亚
  'political-8':'/flags/hispernia-pegasus-v3.webp', // 希士伯尼亚
  'custom-38e5ee7b-44d1-42ec-bb8f-794a72e8b725':'/flags/tyrsenia-western-roman-v2.webp', // 提尔塞尼亚
  'custom-ionia':'/flags/ionia-dolphins-v2.webp', // 塞利都
  'custom-delos':'/flags/delos-balance-anchor-v2.webp', // 迈瑙斯
  'custom-pharos':'/flags/pharos-lighthouse-v2.webp', // 斐拉克斯
  'custom-valesia':'/flags/valesia-saltire-golden-bird-v2.webp', // 达梅拉同盟
  'custom-occitania':'/flags/occitania-knot-geometric-center-v4.webp', // 奥克塔尼亚联省共和国
  'custom-savaldia':'/flags/savaldia-ibex-gate-v2.webp', // 沙瓦大公国
  'custom-armorica':'/flags/brittonia-ermine-v2.webp', // 布列托尼亚公国
})

export function countryFlagUrl(row) {
  const source = COUNTRY_FLAGS[row?.region_id] || COUNTRY_FLAGS[row?.sourceRegionId]
  return release?.flags?.[source] || source || null
}
let sequence = 0

// These overlays belong to the rendered map, never the editable geometry.
export function countryFlagHover(svg, before, onLoad) {
  const overlays = new Map()
  function show(path, row, visible) {
    const flag = countryFlagUrl(row)
    let overlay = overlays.get(path)
    if (!flag || !visible) {
      if (overlay) overlay.element.style.opacity = '0'
      return false
    }
    if (!overlay) {
      const box = path.getBBox()
      if (!(box.width > 0 && box.height > 0)) return false
      const id = `country-flag-pattern-${++sequence}`
      const defs = document.createElementNS(NS, 'defs')
      // Paint the flag into the country itself. A clipped image in a blended,
      // transformed SVG group can lose its clip on mobile compositors.
      const pattern = document.createElementNS(NS, 'pattern')
      pattern.id = id
      pattern.setAttribute('patternUnits', 'userSpaceOnUse')
      pattern.setAttribute('patternContentUnits', 'userSpaceOnUse')
      for (const key of ['x','y','width','height']) pattern.setAttribute(key, box[key])
      const shape = path.cloneNode(false)
      for (const attribute of [...shape.attributes]) {
        if (!['d','points','transform','fill-rule'].includes(attribute.name)) shape.removeAttribute(attribute.name)
      }
      shape.setAttribute('fill-rule', path.getAttribute('fill-rule') || 'evenodd')
      shape.setAttribute('fill', `url(#${id})`)
      shape.setAttribute('stroke', 'none')
      // Leaflet explicitly enables pointer events on descendant SVG paths,
      // overriding the group's inherited value. The decoration must not steal taps.
      shape.style.pointerEvents = 'none'
      const group = document.createElementNS(NS, 'g')
      overlay = { element: group, loaded: false }
      group.classList.add('map-country-flag')
      group.setAttribute('aria-hidden', 'true')
      const transforms = []
      for (let parent = path.parentElement; parent && parent !== svg; parent = parent.parentElement) {
        if (parent.hasAttribute('transform')) transforms.unshift(parent.getAttribute('transform'))
      }
      if (transforms.length) group.setAttribute('transform', transforms.join(' '))
      group.style.opacity = '0'
      group.style.pointerEvents = 'none'
      const image = document.createElementNS(NS, 'image')
      image.style.pointerEvents = 'none'
      image.addEventListener('load', () => {
        overlay.loaded = true
        if (path.isConnected) onLoad(path)
      }, { once: true })
      image.setAttribute('href', flag)
      // Pattern content starts at the tile origin, not at the country's world
      // coordinates. Reusing box.x/y here shifts distant countries out of view.
      image.setAttribute('x', '0')
      image.setAttribute('y', '0')
      for (const key of ['width','height']) image.setAttribute(key, box[key])
      image.setAttribute('preserveAspectRatio', 'xMidYMid slice')
      pattern.append(image)
      defs.append(pattern)
      svg.append(defs)
      group.append(shape)
      svg.insertBefore(group, before)
      overlays.set(path, overlay)
      // Establish the initial transparent frame before the first fade-in.
      group.getBoundingClientRect()
    }
    overlay.element.style.opacity = overlay.loaded ? '.14' : '0'
    return overlay.loaded
  }
  return {show}
}
import release from './mapplus-release-data.js'

