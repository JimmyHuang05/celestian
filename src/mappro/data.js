export async function mapData(path, signal, priority = 'low') {
  const response = await fetch('/mappro/' + path + '.json', { signal, priority })
  if (!response.ok) throw new Error(path + ': HTTP ' + response.status)
  return response.json()
}
