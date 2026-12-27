// Atmosphere and movement on top of the map. Trees and cars are illustrative, not surveyed data.
/* global map, maplibregl */
map.on('load', async () => {
  map.setSky({
    'sky-color': '#8ec3ee', 'horizon-color': '#f3e3c8', 'fog-color': '#e7ddc8',
    'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85,
  })

  // tileable images drawn in code, so there are no third party textures
  const paint = (size, draw) => {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const g = c.getContext('2d')
    draw(g, size)
    return g.getImageData(0, 0, size, size)
  }
  const water = t => paint(64, (g, n) => {
    g.fillStyle = '#6fa9c9'
    g.fillRect(0, 0, n, n)
    g.strokeStyle = 'rgba(255,255,255,.45)'
    g.lineWidth = 2
    for (let row = 0; row < 4; row++) {
      g.beginPath()
      for (let x = 0; x <= n; x += 4) {
        const y = row * 16 + 8 + 3 * Math.sin((x / n + t + row * 0.27) * Math.PI * 2)
        if (x) g.lineTo(x, y)
        else g.moveTo(x, y)
      }
      g.stroke()
    }
  })
  map.addImage('olas', water(0), { pixelRatio: 2 })
  map.setPaintProperty('agua', 'fill-pattern', 'olas')

  const facade = wall => paint(32, (g, n) => {
    g.fillStyle = wall
    g.fillRect(0, 0, n, n)
    g.fillStyle = '#4b5a68'
    g.fillRect(9, 8, 14, 16)
    g.fillStyle = 'rgba(255,255,255,.35)'
    g.fillRect(9, 8, 14, 3)
  })
  const walls = ['#d9c3a3', '#e3d2bd', '#cdb59a', '#d8a98c', '#c9c2b4']
  walls.forEach((hex, i) => map.addImage('muro' + i, facade(hex), { pixelRatio: 4 }))
  map.addImage('muro-escuela', facade('#8fb0d6'), { pixelRatio: 4 })
  map.addImage('muro-salud', facade('#d98a8e'), { pixelRatio: 4 })
  // the roof layer covers the top face, so the pattern only shows on walls
  map.addLayer({
    id: 'volumen-muros', type: 'fill-extrusion', source: 'morelos', 'source-layer': 'edificios', minzoom: 16,
    paint: {
      'fill-extrusion-pattern': ['match', ['get', 'tipo'], 'escuela', 'muro-escuela', 'salud', 'muro-salud',
        ['step', ['get', 'height'], 'muro2', 6.5, 'muro0', 7, 'muro1', 9, 'muro4']],
      'fill-extrusion-height': ['get', 'height'],
    },
  }, 'volumen-techo')
  map.setLayerZoomRange('volumen', 0, 16)

  let phase = 0, last = 0
  const ripple = now => {
    if (now - last > 90 && map.getZoom() >= 11) {
      last = now
      phase = (phase + 0.04) % 1
      map.updateImage('olas', water(phase))
    }
    requestAnimationFrame(ripple)
  }
  requestAnimationFrame(ripple)

  const THREE = await import('https://esm.sh/three@0.170.0')
  const scene = new THREE.Scene(), camera = new THREE.Camera()
  const sun = new THREE.DirectionalLight(0xffffff, 1.8)
  sun.position.set(-1, 2, 1)
  scene.add(sun, new THREE.AmbientLight(0xffffff, 1.5))
  const instanced = (geometry, max) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial(), max)
    mesh.count = 0
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  }
  const MAX_TREES = 6000, MAX_CARS = 220
  const trunks = instanced(new THREE.CylinderGeometry(0.25, 0.35, 2.4, 5).translate(0, 1.2, 0), MAX_TREES)
  const crowns = instanced(new THREE.IcosahedronGeometry(2.2, 0).translate(0, 4, 0), MAX_TREES)
  const bodies = instanced(new THREE.BoxGeometry(4.2, 1.1, 1.9).translate(0, 0.9, 0), MAX_CARS)
  const cabins = instanced(new THREE.BoxGeometry(2.2, 0.8, 1.75).translate(-0.3, 1.85, 0), MAX_CARS)

  const dummy = new THREE.Object3D(), color = new THREE.Color()
  let origin, unit, routes = [], cars = [], renderer

  const local = ([lng, lat]) => {
    const m = maplibregl.MercatorCoordinate.fromLngLat([lng, lat])
    return [(m.x - origin.x) / unit, (m.y - origin.y) / unit]
  }
  const height = ll => map.queryTerrainElevation(ll) ?? 0
  const place = (mesh, i, x, y, z, angle, scale, hex) => {
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, angle, 0)
    dummy.scale.setScalar(scale)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, color.set(hex))
  }
  const commit = (mesh, count) => {
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  const inside = (x, y, rings) => {
    let hit = false
    for (const r of rings) {
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit
      }
    }
    return hit
  }
  // same spot gives the same tree every time the view is rebuilt
  const noise = (a, b) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
    return v - Math.floor(v)
  }

  const rebuild = () => {
    if (map.getZoom() < 15.2) return
    const c = map.getCenter()
    origin = maplibregl.MercatorCoordinate.fromLngLat(c)
    unit = origin.meterInMercatorCoordinateUnits()

    let trees = 0
    const taken = new Set()
    const greens = map.querySourceFeatures('morelos', { sourceLayer: 'areas', filter: ['in', ['get', 'tipo'], ['literal', ['verde', 'bosque', 'panteon']]] })
    const step = 0.00009, reach = 0.006
    for (const f of greens) {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
      for (const rings of polys) {
        const xs = rings[0].map(p => p[0]), ys = rings[0].map(p => p[1])
        const x0 = Math.max(Math.min(...xs), c.lng - reach), x1 = Math.min(Math.max(...xs), c.lng + reach)
        const y0 = Math.max(Math.min(...ys), c.lat - reach), y1 = Math.min(Math.max(...ys), c.lat + reach)
        for (let i = Math.ceil(x0 / step); i * step <= x1 && trees < MAX_TREES; i++) {
          for (let j = Math.ceil(y0 / step); j * step <= y1 && trees < MAX_TREES; j++) {
            const lng = (i + noise(i, j) - 0.5) * step, lat = (j + noise(j, i) - 0.5) * step
            const key = i + ',' + j
            if (taken.has(key) || !inside(lng, lat, rings)) continue
            taken.add(key)
            const [x, z] = local([lng, lat]), y = height([lng, lat]), s = 0.7 + noise(i + 7, j) * 0.8
            place(trunks, trees, x, y, z, 0, s, '#6b4a32')
            place(crowns, trees, x, y, z, noise(i, j) * 6, s, ['#4f7d3a', '#629446', '#3f6b35', '#7aa34f'][Math.floor(noise(j, i + 3) * 4)])
            trees++
          }
        }
      }
    }
    commit(trunks, trees)
    commit(crowns, trees)

    routes = []
    const roads = map.querySourceFeatures('morelos', { sourceLayer: 'calles', filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'residential']]] })
    for (const f of roads) {
      const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates
      for (const line of lines) {
        if (Math.abs(line[0][0] - c.lng) > reach || Math.abs(line[0][1] - c.lat) > reach) continue
        const points = line.map(p => [...local(p), height(p)])
        const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]))
        const total = lengths.reduce((a, b) => a + b, 0)
        if (total > 40) routes.push({ points, lengths, total, main: f.properties.class !== 'residential' })
      }
    }
    routes.sort((a, b) => b.main - a.main || b.total - a.total)
    cars = routes.slice(0, MAX_CARS).map((route, i) => ({
      route, at: noise(i, 3) * route.total, speed: (route.main ? 11 : 6) * (0.8 + noise(i, 5) * 0.4),
      way: i % 2 ? 1 : -1, hex: ['#b8303a', '#f2f2f0', '#2f4f7f', '#3a3d40', '#d7a21e', '#8a8f94'][i % 6],
    }))
  }

  const drive = dt => {
    cars.forEach((car, n) => {
      const { points, lengths, total } = car.route
      car.at = (car.at + car.speed * dt * car.way + total) % total
      let d = car.at, i = 0
      while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++]
      const a = points[i], b = points[i + 1], k = lengths[i] ? d / lengths[i] : 0
      const dx = (b[0] - a[0]) * car.way, dz = (b[1] - a[1]) * car.way, len = Math.hypot(dx, dz) || 1
      const x = a[0] + (b[0] - a[0]) * k - (dz / len) * 1.6, z = a[1] + (b[1] - a[1]) * k + (dx / len) * 1.6
      const y = a[2] + (b[2] - a[2]) * k, angle = Math.atan2(-dz, dx)
      place(bodies, n, x, y, z, angle, 1, car.hex)
      place(cabins, n, x, y, z, angle, 1, '#33404d')
    })
    commit(bodies, cars.length)
    commit(cabins, cars.length)
  }

  let previous = 0
  const moving = document.querySelector('#movimiento')
  map.addLayer({
    id: 'movimiento', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) {
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl })
      renderer.autoClear = false
    },
    render(gl, args) {
      if (map.getZoom() < 15.2 || !origin) return
      const now = performance.now()
      drive(moving.checked ? Math.min((now - previous) / 1000, 0.1) : 0)
      previous = now
      camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(
        new THREE.Matrix4().makeTranslation(origin.x, origin.y, 0).scale(new THREE.Vector3(unit, -unit, unit)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)))
      renderer.resetState()
      renderer.render(scene, camera)
      if (moving.checked) map.triggerRepaint()
    },
  })
  map.on('moveend', () => map.once('idle', rebuild))
  map.once('idle', rebuild)
})

// street mode: stand in the street and walk with the arrow keys or WASD
const street = document.querySelector('#calle')
let walking = false
const updateStreetLabel = () => {
  const i18n = window.morelosI18n
  street.textContent = i18n
    ? i18n.t(walking ? 'streetExit' : 'streetEnter')
    : (walking ? 'Salir de modo calle' : 'Modo calle')
}
if (window.morelosI18n) window.morelosI18n.onChange(updateStreetLabel)
updateStreetLabel()
street.onclick = () => {
  walking = !walking
  updateStreetLabel()
  map.keyboard[walking ? 'disable' : 'enable']()
  map.setMaxPitch(walking ? 85 : 75)
  map.easeTo(walking ? { zoom: 18.8, pitch: 82, duration: 1500 } : { zoom: 16, pitch: 55, duration: 1000 })
}
addEventListener('keydown', e => {
  if (!walking || e.target.tagName === 'INPUT') return
  const key = e.key.toLowerCase()
  const turn = { arrowleft: -8, a: -8, arrowright: 8, d: 8 }[key]
  const go = { arrowup: 1, w: 1, arrowdown: -1, s: -1 }[key]
  if (turn) map.easeTo({ bearing: map.getBearing() + turn, duration: 120 })
  else if (go) map.panBy([0, -60 * go], { duration: 120 })
  else return
  e.preventDefault()
})
