// Static localization for Morelos 3D (es-MX, nhe, en-US, pt-BR).
(() => {
  const STORAGE_KEY = 'morelos3d-lang'

  const LANGS = {
    es: { code: 'es', htmlLang: 'es-MX', numberLocale: 'es-MX', short: 'ES', label: 'Español' },
    nhe: { code: 'nhe', htmlLang: 'nhe', numberLocale: 'es-MX', short: 'NAH', label: 'Nahuatl (Huasteca)' },
    en: { code: 'en', htmlLang: 'en-US', numberLocale: 'en-US', short: 'EN', label: 'English' },
    pt: { code: 'pt', htmlLang: 'pt-BR', numberLocale: 'pt-BR', short: 'PT', label: 'Português (Brasil)' },
  }

  const ALIASES = {
    es: 'es', 'es-mx': 'es', 'es-419': 'es',
    nhe: 'nhe', nah: 'nhe', nahuatl: 'nhe',
    en: 'en', 'en-us': 'en', 'en-gb': 'en',
    pt: 'pt', 'pt-br': 'pt', 'pt-pt': 'pt',
  }

  const STRINGS = {
    es: {
      pageTitle: 'Morelos 3D · México 3D',
      metaDescription: 'Visor 3D abierto del estado de Morelos: edificios y calles de sus 36 municipios sobre relieve real.',
      loading: 'Cargando Morelos en 3D…',
      headerTitle: 'Morelos, México',
      headerSubtitle: '36 municipios · visor 3D abierto',
      langSwitcherAria: 'Idioma',
      legendHeading: 'Atlas de Morelos',
      legendIntro: 'Edificios y calles de los 36 municipios sobre relieve real. Acércate o elige un municipio para ver los edificios.',
      layerVerde: 'Parques y bosques',
      layerAgua: 'Agua',
      layerLetreros: 'Letreros de monumentos',
      timeHeading: 'Hora del día',
      timeNext: 'Cambiar la hora del día',
      time_ahora: 'Ahora',
      time_amanecer: 'Amanecer',
      time_mediodia: 'Mediodía',
      time_atardecer: 'Atardecer',
      time_noche: 'Noche',
      layerLugar: 'Otros lugares',
      layerVolumen: 'Edificios',
      movingCars: 'Autos en movimiento (simulados)',
      tipo_escuela: 'Escuelas',
      tipo_salud: 'Salud',
      tipo_culto: 'Templos',
      tipo_gobierno: 'Gobierno',
      tipo_cultura: 'Cultura e historia',
      tipo_mercado: 'Mercados',
      tipo_comercio: 'Comercio',
      tipo_transporte: 'Transporte',
      tipo_industria: 'Industria',
      tipo_verde: 'Parques y áreas verdes',
      tipo_bosque: 'Bosque',
      tipo_deporte: 'Canchas',
      tipo_panteon: 'Panteones',
      tipo_plaza: 'Plazas',
      tipo_agua: 'Agua',
      tipo_montana: 'Cerros y cuevas',
      disclaimer: 'Los monumentos son modelos propios hechos a partir de fotografías y de la planta de OpenStreetMap; salvo donde se indica, sus alturas son estimadas. En los parques, los andadores, las fuentes y los árboles registrados salen de OpenStreetMap; donde no hay registro, los árboles son ilustrativos. Los personajes son inventados, pero cada dato que cuentan lleva su fuente. Las calles, sus sentidos, los puentes y los cruces peatonales salen de OpenStreetMap; las alturas y rampas de los puentes son estimadas. La luz sigue la posición real del sol; la luna, las luces y los faroles son ambientación, igual que setos, flores, autos, ventanas, colores de casas y tinacos.',
      sourceData: 'Datos: © {osm} (ODbL) y {overture} (incluye huellas de Microsoft y Google Open Buildings)',
      sourceOsmLink: 'colaboradores de OpenStreetMap',
      sourceTerrain: 'relieve: {joerd} (dominio público / CC-BY)',
      sourceGithubLink: 'código en GitHub',
      statsBuildings: 'edificios',
      statsWithHeight: 'con altura registrada',
      popupBuilding: 'Edificio',
      popupEstimatedHeight: 'Altura estimada:',
      popupRecordedHeight: 'Altura registrada:',
      popupPlace: 'Lugar',
      searchPlaceholder: 'Buscar escuela, parque, iglesia…',
      searchAriaLabel: 'Buscar lugar',
      freeEnter: 'Modo libre: camina y platica',
      freeUnavailable: 'Modo libre no disponible',
      freeExit: 'Salir',
      freeArriving: 'Llegando…',
      monumentsHeading: 'Monumentos de Morelos',
      charactersHeading: 'Personajes con datos curiosos',
      charactersShort: 'Personajes',
      countOf: '{n} de {total}',
      helpWalk: 'o flechas para caminar,',
      helpRun: 'para correr,',
      helpTalk: 'para platicar. Arrastra para mirar y usa la rueda para acercarte.',
      helpTouch: 'Palanca para caminar, arrastra para mirar.',
      talkWith: 'Platicar con {name}',
      talkFirst: 'Cuéntame un dato',
      talkNext: 'Otro dato',
      talkBye: 'Gracias, adiós',
      talkClose: 'Cerrar',
      pausedText: 'El celular pausó la ciudad para liberar memoria.',
      pausedOpen: 'Abrir de nuevo',
      talkSource: 'Fuente:',
      factOf: 'Dato {n} de {total}',
      panelsHide: 'Ocultar paneles (H)',
      panelsShow: 'Mostrar paneles (H)',
      seeAll: 'Ver todo Morelos',
      popupPublishedHeight: 'Altura publicada:',
    },
    nhe: {
      pageTitle: 'Morelos 3D · México 3D',
      metaDescription: 'Xitlapo 3D tlen nopa estado tlen Morelos: kali uan ojtli tlen 36 municipios ipan tlali tlen melauak.',
      loading: 'Ti tlapojtok nopa 3D mapa tlen Morelos…',
      headerTitle: 'Morelos, México',
      headerSubtitle: '36 municipios · tlapojtok 3D tlachialistli',
      langSwitcherAria: 'Tlajtoli',
      legendHeading: 'Atlas tlen Morelos',
      legendIntro: 'Nopa kali uan ojtli tlen nopa 36 municipios tlen mosentlalijtokej ipan nopa tlali tlen melauak. Xijtlachili o xijtlapejpeni se municipio para tikitas nopa kalmej.',
      layerVerde: 'Parques uan cuatitlamitl',
      layerAgua: 'Atl',
      layerLugar: 'Miekaan',
      layerVolumen: 'Kalmej',
      movingCars: 'Carros tlen nejnemij (simulado)',
      tipo_escuela: 'Tlamachtiloyan',
      tipo_salud: 'Chikaulistli',
      tipo_culto: 'Teokali',
      tipo_gobierno: 'Tepachiolistli',
      tipo_cultura: 'Historia uan cultura',
      tipo_mercado: 'Tiankistli',
      tipo_comercio: 'Tlasemananki',
      tipo_transporte: 'Aniuaya',
      tipo_industria: 'Industria',
      tipo_verde: 'Parques uan tlali tlen xoxouik',
      tipo_bosque: 'Cuatitlamitl',
      tipo_deporte: 'Tlali kampa tlauisokij',
      tipo_panteon: 'Panteones',
      tipo_plaza: 'Plazas tlen altepetl',
      tipo_agua: 'Atl',
      tipo_montana: 'Tepeme uan teostotl',
      // disclaimer, free mode, landmarks and characters: pending, shown in Spanish until a speaker translates them
      sourceData: 'Tlajtoli tlen mapa: © {osm} (ODbL) uan {overture} (kipiya tlachijchiuali tlen Microsoft uan Google Open Buildings)',
      sourceOsmLink: 'OpenStreetMap tlapaleuiani',
      sourceTerrain: 'Relieve: {joerd} (san tlaxtlaua para nochi / CC-BY)',
      sourceGithubLink: 'código ipan GitHub',
      statsBuildings: 'kalmej',
      statsWithHeight: 'ika iuejkaka kali tlen kiyejyekojkej',
      popupBuilding: 'Tlachichiuali',
      popupEstimatedHeight: 'Kemantika iuejkaka nopa kali:',
      popupRecordedHeight: 'Iuejkaka kali tlen ijkuilijtok:',
      popupPlace: 'Kampeka',
      searchPlaceholder: 'Xijtemo se escuela, se parque, se teokali…',
      searchAriaLabel: 'Xijtemo se tlali',
    },
    en: {
      pageTitle: 'Morelos 3D · México 3D',
      metaDescription: 'Open 3D viewer of the state of Morelos: buildings and streets across its 36 municipalities on real terrain.',
      loading: 'Loading Morelos in 3D…',
      headerTitle: 'Morelos, Mexico',
      headerSubtitle: '36 municipalities · open 3D viewer',
      langSwitcherAria: 'Language',
      legendHeading: 'Morelos Atlas',
      legendIntro: 'Buildings and streets across the 36 municipalities on real terrain. Zoom in or choose a municipality to see the buildings.',
      layerVerde: 'Parks and forests',
      layerAgua: 'Water',
      layerLetreros: 'Landmark labels',
      timeHeading: 'Time of day',
      timeNext: 'Change the time of day',
      time_ahora: 'Now',
      time_amanecer: 'Sunrise',
      time_mediodia: 'Midday',
      time_atardecer: 'Sunset',
      time_noche: 'Night',
      layerLugar: 'Other places',
      layerVolumen: 'Buildings',
      movingCars: 'Moving cars (simulated)',
      tipo_escuela: 'Schools',
      tipo_salud: 'Health',
      tipo_culto: 'Places of worship',
      tipo_gobierno: 'Government',
      tipo_cultura: 'Culture & history',
      tipo_mercado: 'Markets',
      tipo_comercio: 'Commerce',
      tipo_transporte: 'Transportation',
      tipo_industria: 'Industry',
      tipo_verde: 'Parks and green areas',
      tipo_bosque: 'Forest',
      tipo_deporte: 'Sports fields',
      tipo_panteon: 'Cemeteries',
      tipo_plaza: 'Plazas',
      tipo_agua: 'Water',
      tipo_montana: 'Hills and caves',
      disclaimer: 'The landmarks are our own models, made from photographs and OpenStreetMap footprints; unless noted, their heights are estimated. In the parks, walks, fountains and recorded trees come from OpenStreetMap; where there is no record, trees are illustrative. The characters are fictional, but every fact they tell cites its source. Streets, their directions, bridges and pedestrian crossings come from OpenStreetMap; bridge heights and ramps are estimated. The light follows the real position of the sun; the moon, the lights and the street lamps are set dressing, and so are hedges, flowers, cars, windows, house colors and water tanks.',
      sourceData: 'Data: © {osm} (ODbL) and {overture} (includes building footprints from Microsoft and Google Open Buildings)',
      sourceOsmLink: 'OpenStreetMap contributors',
      sourceTerrain: 'terrain: {joerd} (public domain / CC-BY)',
      sourceGithubLink: 'code on GitHub',
      statsBuildings: 'buildings',
      statsWithHeight: 'with recorded height',
      popupBuilding: 'Building',
      popupEstimatedHeight: 'Estimated height:',
      popupRecordedHeight: 'Recorded height:',
      popupPlace: 'Place',
      searchPlaceholder: 'Search for a school, park, church…',
      searchAriaLabel: 'Search for a place',
      freeEnter: 'Free mode: walk and chat',
      freeUnavailable: 'Free mode unavailable',
      freeExit: 'Exit',
      freeArriving: 'Arriving…',
      monumentsHeading: 'Landmarks of Morelos',
      charactersHeading: 'Characters with fun facts (in Spanish)',
      charactersShort: 'Characters',
      countOf: '{n} of {total}',
      helpWalk: 'or arrow keys to walk,',
      helpRun: 'to run,',
      helpTalk: 'to chat. Drag to look around and use the wheel to get closer.',
      helpTouch: 'Use the stick to walk, drag to look around.',
      talkWith: 'Chat with {name}',
      talkFirst: 'Tell me a fact',
      talkNext: 'Another fact',
      talkBye: 'Thanks, bye',
      talkClose: 'Close',
      pausedText: 'Your phone paused the city to free up memory.',
      pausedOpen: 'Open again',
      talkSource: 'Source:',
      factOf: 'Fact {n} of {total}',
      panelsHide: 'Hide panels (H)',
      panelsShow: 'Show panels (H)',
      seeAll: 'See all of Morelos',
      popupPublishedHeight: 'Published height:',
    },
    pt: {
      pageTitle: 'Morelos 3D · México 3D',
      metaDescription: 'Visualizador 3D aberto do estado de Morelos: edifícios e ruas de seus 36 municípios sobre relevo real.',
      loading: 'Carregando Morelos em 3D…',
      headerTitle: 'Morelos, México',
      headerSubtitle: '36 municípios · visualizador 3D aberto',
      langSwitcherAria: 'Idioma',
      legendHeading: 'Atlas de Morelos',
      legendIntro: 'Edifícios e ruas dos 36 municípios sobre relevo real. Aproxime ou escolha um município para ver os edifícios.',
      layerVerde: 'Parques e florestas',
      layerAgua: 'Água',
      layerLetreros: 'Rótulos dos monumentos',
      timeHeading: 'Hora do dia',
      timeNext: 'Mudar a hora do dia',
      time_ahora: 'Agora',
      time_amanecer: 'Amanhecer',
      time_mediodia: 'Meio-dia',
      time_atardecer: 'Entardecer',
      time_noche: 'Noite',
      layerLugar: 'Outros lugares',
      layerVolumen: 'Edifícios',
      movingCars: 'Carros em movimento (simulados)',
      tipo_escuela: 'Escolas',
      tipo_salud: 'Saúde',
      tipo_culto: 'Templos',
      tipo_gobierno: 'Governo',
      tipo_cultura: 'Cultura e história',
      tipo_mercado: 'Mercados',
      tipo_comercio: 'Comércio',
      tipo_transporte: 'Transporte',
      tipo_industria: 'Indústria',
      tipo_verde: 'Parques e áreas verdes',
      tipo_bosque: 'Floresta',
      tipo_deporte: 'Quadras esportivas',
      tipo_panteon: 'Cemitérios',
      tipo_plaza: 'Praças',
      tipo_agua: 'Água',
      tipo_montana: 'Morros e cavernas',
      disclaimer: 'Os monumentos são modelos próprios feitos a partir de fotografias e da planta do OpenStreetMap; salvo indicação, suas alturas são estimadas. Nos parques, os caminhos, as fontes e as árvores registradas vêm do OpenStreetMap; onde não há registro, as árvores são ilustrativas. Os personagens são inventados, mas cada dado que contam traz sua fonte. As ruas, seus sentidos, as pontes e as faixas de pedestres vêm do OpenStreetMap; as alturas e rampas das pontes são estimadas. A luz segue a posição real do sol; a lua, as luzes e os postes são ambientação, assim como cercas vivas, flores, carros, janelas, cores das casas e caixas-d’água.',
      sourceData: 'Dados: © {osm} (ODbL) e {overture} (inclui contornos de edifícios da Microsoft e Google Open Buildings)',
      sourceOsmLink: 'colaboradores do OpenStreetMap',
      sourceTerrain: 'relevo: {joerd} (domínio público / CC-BY)',
      sourceGithubLink: 'código no GitHub',
      statsBuildings: 'edifícios',
      statsWithHeight: 'com altura registrada',
      popupBuilding: 'Edifício',
      popupEstimatedHeight: 'Altura estimada:',
      popupRecordedHeight: 'Altura registrada:',
      popupPlace: 'Lugar',
      searchPlaceholder: 'Buscar escola, parque, igreja…',
      searchAriaLabel: 'Buscar lugar',
      freeEnter: 'Modo livre: caminhe e converse',
      freeUnavailable: 'Modo livre indisponível',
      freeExit: 'Sair',
      freeArriving: 'Chegando…',
      monumentsHeading: 'Monumentos de Morelos',
      charactersHeading: 'Personagens com curiosidades (em espanhol)',
      charactersShort: 'Personagens',
      countOf: '{n} de {total}',
      helpWalk: 'ou setas para caminhar,',
      helpRun: 'para correr,',
      helpTalk: 'para conversar. Arraste para olhar e use a roda para se aproximar.',
      helpTouch: 'Use o controle para caminhar, arraste para olhar.',
      talkWith: 'Conversar com {name}',
      talkFirst: 'Conte uma curiosidade',
      talkNext: 'Outra curiosidade',
      talkBye: 'Obrigado, tchau',
      talkClose: 'Fechar',
      pausedText: 'O celular pausou a cidade para liberar memória.',
      pausedOpen: 'Abrir de novo',
      talkSource: 'Fonte:',
      factOf: 'Curiosidade {n} de {total}',
      panelsHide: 'Ocultar painéis (H)',
      panelsShow: 'Mostrar painéis (H)',
      seeAll: 'Ver todo Morelos',
      popupPublishedHeight: 'Altura publicada:',
    },
  }

  const normalize = (raw) => {
    if (!raw || typeof raw !== 'string') return null
    const key = raw.trim().toLowerCase()
    return ALIASES[key] || null
  }

  const detectInitialLang = () => {
    try {
      const fromUrl = normalize(new URLSearchParams(location.search).get('lang'))
      if (fromUrl) return fromUrl
    } catch { /* ignore */ }
    try {
      const fromStorage = normalize(localStorage.getItem(STORAGE_KEY))
      if (fromStorage) return fromStorage
    } catch { /* ignore */ }
    return 'es'
  }

  let current = detectInitialLang()
  const listeners = new Set()

  const t = (key) => STRINGS[current]?.[key] ?? STRINGS.es[key] ?? key
  const tipoLabel = (tipo) => (tipo ? (STRINGS[current]?.['tipo_' + tipo] ?? STRINGS.es['tipo_' + tipo] ?? '') : '')
  const formatNumber = (n) => Number(n).toLocaleString(LANGS[current].numberLocale)

  const appendTemplateWithLinks = (container, template, links) => {
    const parts = template.split(/(\{[a-z]+\})/g)
    for (const part of parts) {
      const match = part.match(/^\{([a-z]+)\}$/)
      if (match && links[match[1]]) {
        const { href, text } = links[match[1]]
        const a = document.createElement('a')
        a.href = href
        a.textContent = text
        container.append(a)
      } else if (part) {
        container.append(document.createTextNode(part))
      }
    }
  }

  const renderSource = () => {
    const el = document.querySelector('#legend .source')
    if (!el) return
    el.replaceChildren()
    appendTemplateWithLinks(el, t('sourceData'), {
      osm: { href: 'https://www.openstreetmap.org/copyright', text: t('sourceOsmLink') },
      overture: { href: 'https://docs.overturemaps.org/attribution/', text: 'Overture Maps Foundation' },
    })
    el.append(document.createTextNode(' · '))
    appendTemplateWithLinks(el, t('sourceTerrain'), {
      joerd: { href: 'https://github.com/tilezen/joerd', text: 'Tilezen Joerd' },
    })
    el.append(document.createTextNode(' · '))
    const gh = document.createElement('a')
    gh.href = 'https://github.com/LuvazAng/mexico-3d'
    gh.textContent = t('sourceGithubLink')
    el.append(gh)
  }

  const applyStaticDom = () => {
    const meta = LANGS[current]
    document.documentElement.lang = meta.htmlLang
    document.title = t('pageTitle')
    const desc = document.querySelector('meta[name="description"]')
    if (desc) desc.setAttribute('content', t('metaDescription'))

    for (const el of document.querySelectorAll('[data-i18n]')) {
      el.textContent = t(el.dataset.i18n)
    }
    for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
      el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder))
    }
    for (const el of document.querySelectorAll('[data-i18n-aria-label]')) {
      el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel))
    }

    const nav = document.querySelector('#lang-switcher')
    if (nav) {
      nav.setAttribute('aria-label', t('langSwitcherAria'))
      for (const btn of nav.querySelectorAll('button[data-lang]')) {
        const active = btn.dataset.lang === current
        btn.classList.toggle('active', active)
        btn.setAttribute('aria-pressed', active ? 'true' : 'false')
      }
    }

    renderSource()
  }

  const setLang = (raw, { syncUrl = true } = {}) => {
    const next = normalize(raw) || 'es'
    current = next
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch { /* ignore */ }
    if (syncUrl) {
      try {
        const url = new URL(location.href)
        url.searchParams.set('lang', next)
        history.replaceState(null, '', url)
      } catch { /* ignore */ }
    }
    applyStaticDom()
    for (const fn of listeners) fn(next)
  }

  const bindSwitcher = () => {
    const nav = document.querySelector('#lang-switcher')
    if (!nav) return
    nav.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-lang]')
      if (!btn) return
      setLang(btn.dataset.lang, { syncUrl: true })
    })
  }

  // Persist URL-chosen language on initial load if ?lang= was supplied
  try {
    const fromUrl = normalize(new URLSearchParams(location.search).get('lang'))
    if (fromUrl) localStorage.setItem(STORAGE_KEY, fromUrl)
  } catch { /* ignore */ }

  window.morelosI18n = {
    LANGS,
    getLang: () => current,
    t,
    tipoLabel,
    formatNumber,
    setLang,
    apply: applyStaticDom,
    onChange: (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }

  const init = () => {
    bindSwitcher()
    applyStaticDom()
  }

  if (document.querySelector('#lang-switcher')) {
    init()
  } else {
    document.addEventListener('DOMContentLoaded', init)
  }
})()
