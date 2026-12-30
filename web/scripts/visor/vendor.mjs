// Copies the libraries of the Morelos viewer into web/public/morelos/vendor, so the page opens without other servers.
// Run it after changing a version in package.json:  node web/scripts/visor/vendor.mjs
import { copyFileSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'

const WEB = fileURLToPath(new URL('../../', import.meta.url)), MOD = WEB + 'node_modules/', SAL = WEB + 'public/morelos/vendor/', LIC = WEB + 'public/licenses/'
mkdirSync(SAL, { recursive: true })
for (const [de, a] of [
  ['three/build/three.module.min.js', 'three.js'],
  ['maplibre-gl/dist/maplibre-gl.js', 'maplibre-gl.js'],
  ['maplibre-gl/dist/maplibre-gl.css', 'maplibre-gl.css'],
  ['pmtiles/dist/pmtiles.js', 'pmtiles.js'],
  ['meshoptimizer/meshopt_decoder.mjs', 'meshopt_decoder.js'],
  ['@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2', 'manrope.woff2'],
]) {
  // the source maps are not published
  if (a.endsWith('.js')) writeFileSync(SAL + a, readFileSync(MOD + de, 'utf8').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n'))
  else copyFileSync(MOD + de, SAL + a)
}
// what ciudad-worker.js needs, in one file
const entrada = WEB + 'scripts/visor/.obrero.mjs'
writeFileSync(entrada, "export { PMTiles } from 'pmtiles'\nexport { VectorTile } from '@mapbox/vector-tile'\nexport { default as Pbf } from 'pbf'\nexport { default as earcut } from 'earcut'\n")
const obra = await rolldown({ input: entrada })
await obra.write({ file: SAL + 'obrero.js', format: 'esm', minify: true })
await obra.close()
rmSync(entrada)
const texto = [['three.js', 'three'], ['PMTiles', 'pmtiles'], ['vector-tile-js', '@mapbox/vector-tile'], ['point-geometry', '@mapbox/point-geometry'], ['pbf', 'pbf'], ['earcut', 'earcut'], ['fflate', 'fflate'], ['meshoptimizer', 'meshoptimizer']].map(([n, p]) => {
  const { version, license } = JSON.parse(readFileSync(MOD + p + '/package.json'))
  let t = p === 'pmtiles' ? readFileSync(new URL('./licencia-pmtiles.txt', import.meta.url), 'utf8').trim() : '' // its package comes without the text
  if (!t) for (const f of ['LICENSE', 'LICENSE.txt', 'LICENSE.md']) try { t = readFileSync(MOD + p + '/' + f, 'utf8').trim(); break } catch { /* next name */ }
  if (!t) throw new Error('no license text for ' + p)
  return `${n} ${version} (${license})\n\n${t}\n`
})
writeFileSync(LIC + 'morelos-vendor.txt', texto.join('\n' + '-'.repeat(72) + '\n\n'))
