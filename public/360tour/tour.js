// Keep Pano2VR's generated skin and all relative media paths together.
(() => {
  const frame = window.frameElement
  const host = frame ? frame.ownerDocument : document
  const stage = frame || document.documentElement
  const station = document.querySelector('#station')
  const launch = document.querySelector('#launch')
  const size = document.querySelector('#size')
  const back = document.querySelector('#back')
  const message = document.querySelector('#message')
  const options = Array.from(station.options, o => o.value)
  let pano
  let expanded = false

  back.hidden = !!frame
  launch.hidden = !frame
  const active = () => host.fullscreenElement === stage || host.webkitFullscreenElement === stage
  function syncSize() {
    const full = active() || expanded
    size.setAttribute('aria-pressed', String(full))
    size.querySelector('span').textContent = full ? 'Window size' : 'Full screen'
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
  }
  function fillPage(on) {
    expanded = on
    stage.classList.toggle('expandedTour', on)
    syncSize()
  }
  async function toggle() {
    if (expanded) return fillPage(false)
    if (active()) {
      try { await (host.exitFullscreen || host.webkitExitFullscreen).call(host) }
      catch { syncSize() }
      return
    }
    const enter = stage.requestFullscreen || stage.webkitRequestFullscreen
    try {
      if (!enter) return fillPage(true)
      await enter.call(stage)
    } catch { fillPage(true) } // Mobile browsers may only support fullscreen video.
  }
  function escape(e) {
    if (e.key === 'Escape' && expanded) fillPage(false)
  }
  size.addEventListener('click', toggle)
  host.addEventListener('fullscreenchange', syncSize)
  host.addEventListener('webkitfullscreenchange', syncSize)
  host.addEventListener('keydown', escape)
  if (frame) document.addEventListener('keydown', escape)
  window.addEventListener('pagehide', () => {
    if (expanded) fillPage(false)
    host.removeEventListener('fullscreenchange', syncSize)
    host.removeEventListener('webkitfullscreenchange', syncSize)
    host.removeEventListener('keydown', escape)
  })
  function reflectLocation() {
    const node = pano.getCurrentNode()
    if (!options.includes(node)) return
    station.value = node
    station.disabled = false
    message.hidden = true
    launch.href = './?station=' + node
  }
  launch.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    // Keep a normal link as fallback for browsers that don't create popups.
    const next = window.open('about:blank', '_blank', 'popup=yes,width=1280,height=820,resizable=yes')
    if (!next) return
    e.preventDefault()
    next.opener = null
    next.location.replace(launch.href)
    if (active() || expanded) void toggle()
  })
  station.addEventListener('change', () => {
    if (options.includes(station.value)) pano.openNext('{' + station.value + '}', '')
  })

  function failed() {
    message.hidden = false
    message.querySelector('span').textContent = 'The 360° tour could not load. Check your connection or try a quick view.'
    document.querySelector('#retry').hidden = false
    document.querySelector('#quick').hidden = false
  }
  async function start() {
    const res = await fetch('./pano.xml', {signal: AbortSignal.timeout(30000)})
    if (!res.ok) throw Error('Configuration unavailable')
    const xml = await res.text()
    if (!xml.includes('<tour ')) throw Error('Invalid configuration')
    pano = window.pano = new pano2vrPlayer('container')
    window.skin = new pano2vrSkin(pano)
    const node = new URLSearchParams(location.search).get('station')
    if (options.includes(node)) pano.startNode = node
    pano.on('changenode', reflectLocation)
    // Keep the location picker and the return control visible in fullscreen.
    pano.toggleFullscreen = toggle
    pano.readConfigString(xml)
    pano.setVariableValue('opt_fullscreen', false)
    reflectLocation()
  }
  start().catch(failed)
})()
