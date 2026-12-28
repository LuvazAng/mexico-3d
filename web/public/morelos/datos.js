// The map and the city worker read the same .pmtiles, often the same tile at the same moment.
// Every range goes through here, so it is downloaded once.
/* global pmtiles */
const pedidos = new Map(), MAX = 160
window.leerRango = (url, inicio, largo) => {
  const clave = url + '|' + inicio + '|' + largo
  let p = pedidos.get(clave)
  if (p) { pedidos.delete(clave); pedidos.set(clave, p); return p }
  p = fetch(url, { headers: { Range: `bytes=${inicio}-${inicio + largo - 1}` } }).then(async r => {
    if (r.status !== 206 && !r.ok) throw new Error('tiles ' + r.status)
    const data = await r.arrayBuffer()
    // a server without ranges sends the whole file
    return { data: r.status === 206 ? data : data.slice(inicio, inicio + largo), etag: r.headers.get('ETag') || undefined }
  })
  pedidos.set(clave, p)
  p.catch(() => pedidos.delete(clave))
  if (pedidos.size > MAX) pedidos.delete(pedidos.keys().next().value)
  return p
}
window.archivoTeselas = url => new pmtiles.PMTiles({ getKey: () => url, getBytes: (inicio, largo) => window.leerRango(url, inicio, largo) })
