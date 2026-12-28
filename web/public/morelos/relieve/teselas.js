// Written by scripts/zonas/relieve.py: terrain tiles changed under the archaeological zones
export const propias = new Set(["13/1836/3660", "14/3672/7320", "14/3673/7320", "15/7345/14640", "15/7346/14640", "15/7345/14641"])
export const FUENTE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'
export const relieve = clave => propias.has(clave) ? new URL(`./${clave}.png`, import.meta.url).href : `${FUENTE}${clave}.png`
