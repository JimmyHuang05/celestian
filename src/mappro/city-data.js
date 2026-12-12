// Array order is the stable type ID in cities/index.json.
export const cityTypes = [
  { label: '首都', skin: 'capital', level: 0 },
  { label: '主要城市', skin: 'major', level: 1 },
  { label: '城市', skin: 'city', level: 2 },
  { label: '要塞', skin: 'fort', level: 1 },
  { label: '基地', skin: 'base', level: 2 },
  { label: '据点', skin: 'outpost', level: 2 },
]

export function cityDetailGroup(x, y) {
  return `${Math.min(3, Math.floor(x / 512))}-${Math.min(1, Math.floor(y / 512))}`
}
