'use strict';

// Gestión admite el origen sin www. Conservá la sección elegida y la consulta.
if (location.hostname === 'www.apostoles.ar') {
  location.replace('https://apostoles.ar' + location.pathname + location.search + location.hash);
}

const api = ['localhost', '127.0.0.1'].includes(location.hostname)
  ? 'http://127.0.0.1:8187/api/citizen-intake'
  : (location.hostname === 'apostoles.ar' ? 'https://gestion.apostoles.ar/api/citizen-intake' : '/api/citizen-intake');
const byId = (id) => document.getElementById(id);
// Small, consistent line icons for controls. Keep labels in the DOM for assistive technology.
const controlPaths = {
  add: 'M12 5v14M5 12h14',
  bulb: 'M9 18v-2a7 7 0 1 1 6 0v2zM10 21h4M12 17v-6m-2-1 2 2 2-2',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a8 5 0 0 1 16 0v2',
  gps: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 2v3m0 14v3M2 12h3m14 0h3M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  expand: 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  back: 'M4 10h10a6 6 0 1 1 0 12h-3M10 4l-6 6 6 6',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  close: 'm6 6 12 12M6 18 18 6',
  map: 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15',
  link: 'M10 14l4-4M7 11l-3 3a5 5 0 0 0 7 7l3-3m3-5 3-3a5 5 0 0 0-7-7l-3 3',
  share: 'M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 10.5l6-4m-6 7 6 4',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  image: 'M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2zM3 17l5-5 4 4 4-4 5 5M16 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  whatsapp: 'M3 21l1.4-5A9.5 9.5 0 1 1 8 19.6Z M8 7q-2 2 1 6t7 3l1-2-3-1.5-1.2 1.2q-2.4-1-3-3L11 9.5 9.5 7Z',
  facebook: 'M14 22v-9h3l.5-3.5H14V7c0-1 .4-2 2-2h2V2h-3q-5 0-5 5v2.5H7V13h3v9Z',
  x: 'M3 3h5l13 18h-5ZM3 21l7.4-8.4M21 3l-7.4 8.4',
};
function uiIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('class','ui-icon');
  svg.setAttribute('aria-hidden','true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', controlPaths[name]);
  if (name === 'facebook') path.setAttribute('fill', 'currentColor');
  svg.append(path);
  return svg;
}

const categories = new Map([
  ['Calles', 'M3 21 8 3M21 21 16 3M12 4v3m0 4v3m0 4v3'],
  ['Baches', 'M2 9h5l3 5h5l3-5h4M4 17h16M10 5l2 2 2-2'],
  ['Veredas', 'M3 4h18v16H3zM3 12h18M12 4v8m-5 0v8m10-8v8'],
  ['Alumbrado', 'M9 17v-2a7 7 0 1 1 6 0v2zM10 21h4M12 17V9'],
  ['Postes', 'M12 3v18M4 7h16M6 4v3m12-3v3M7 7l5 6 5-6'],
  ['Basura', 'M3 6h18M9 6V3h6v3M5 6l2 15h10l2-15M10 10v7m4-7v7'],
  ['Espacios verdes', 'M12 21v-6M6 16a4 4 0 0 1 0-8 6 6 0 0 1 12 0 4 4 0 0 1 0 8zM7 21h10'],
  ['Poda', 'M4 21 17 8M7 17Q1 4 21 3q-1 19-14 14M12 13V8m0 5h5'],
  ['Agua potable', 'M12 2Q5 11 5 14a7 7 0 0 0 14 0q0-3-7-12M9 14q0 3 3 3'],
  ['Cloacas', 'M3 5h9q7 0 7 7v7h-7v-5q0-2-2-2H3zM3 3v11m7 5h11'],
  ['Desagües', 'M3 5h18v9H3zM7 5v9m5-9v9m5-9v9M3 19q2-2 5 0t5 0 5 0 3 0'],
  ['Tránsito', 'M12 2 2 21h20zM12 9v5m0 3v.3'],
  ['Animales sueltos', 'M5 15q7-11 14 0t-7 4q-11 4-7-4M3 8v2m6-7v3m6-3v3m6 2v2'],
  ['Otros', 'M12 3a9 9 0 1 0 .01 0M8 12h.1m4 0h.1m4 0h.1'],
]);
for (const name of categories.keys()) byId('category').add(new Option(name, name));

function categoryIcon(name, tone) {
  const badge = document.createElement('span');
  badge.className = 'category-icon ' + tone;
  badge.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', categories.get(name) || categories.get('Otros'));
  svg.append(path);
  badge.append(svg);
  return badge;
}

const modes = { problem: 'send', published: 'published', lookup: 'lookup', idea: 'idea-send', private: 'private' };
const hashes = { problem: '#reclamo', idea: '#idea', published: '#mapa', lookup: '#consulta', private: '#mis-pedidos' };
const lastReceiptButton = byId('last-receipt');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const sharedRequest = byId('shared-request');
const sharedPoint = sharedRequest?.dataset.lat ? [+sharedRequest.dataset.lat, +sharedRequest.dataset.lng] : null;
const sharedExact = sharedRequest?.dataset.exact === '1';
const center = [-27.914, -55.754];
const latitude = byId('latitude');
const longitude = byId('longitude');
const gpsStatus = byId('gps-status');
const result = byId('result');
const error = byId('error');
const receipt = byId('receipt');
const receiptButton = byId('check-receipt');
const copyReceipt = byId('copy-receipt');
const copyStatus = byId('copy-status');
const newReceipt = byId('new-receipt');
const privateThread = byId('private-thread');
const publicUpdate = byId('public-update');
const publicUpdateText = byId('public-update-text');
let activeMode;
let lastReceipt;
let privateToken;
let otpChallenge;
let requestId;
let privatePage = 0;
let dashboardRevision = 0;
let privateProfile;
let pendingLinkCode;
let pickingPoint = false;
let pin;
let publicMap;
let coverage;
let coverageRequest;
let publicMarkers;
const mapAreas = new Map();
let pageNumber = 0;
let selectionRevision = 0;

let loadingPublic = false;
let publicFilter = '';
let publicRevision = 0;
const mapFilters = [...document.querySelectorAll('[data-map-status]')];

function clearFeedback() {
  result.hidden = true;
  error.hidden = true;
  error.textContent = '';
  publicUpdate.hidden = true;
  publicUpdateText.textContent = '';
  receipt.hidden = true;
  receipt.textContent = '';
  receiptButton.hidden = true;
  copyReceipt.hidden = true;
  newReceipt.hidden = true;
  copyStatus.textContent = '';
  byId('link-receipt').hidden = true;
}

function linkedChat() {
  const match = /^#mis-pedidos\/([1-9][0-9]{0,14})$/.exec(location.hash);
  return match ? Number(match[1]) : null;
}

function modeFromHash() {
  if (linkedChat()) return 'private';
  return Object.keys(hashes).find((mode) => hashes[mode] === location.hash) ?? 'published';
}

function chooseMode(mode, jumpToPanel = false, fromLocation = false) {
  if (!fromLocation && location.hash !== hashes[mode]) {
    history.pushState(null, '', hashes[mode]);
  }
  if (jumpToPanel && mode === activeMode && !receipt.hidden) {
    focusResult();
    return;
  }
  const focusedPanel = fromLocation && activeMode && byId('portal-grid').contains(document.activeElement);
  activeMode = mode;
  clearFeedback();
  clearPrivateThread();
  const privateView = mode === 'private';
  const panelMode = mode;
  byId('task-panel').hidden = mode === 'published';
  byId('portal-grid').classList.toggle('panel-open', mode !== 'published' && !privateView);
  if (mode !== 'published') setPicking(false);
  if (mode !== 'problem') closeWebcam();
  for (const [key, id] of Object.entries(modes)) {
    byId(id).hidden = key === 'published' ? privateView : key !== panelMode;
  }
  byId('public-intro').hidden = privateView;
  byId('private-intro').hidden = !privateView;
  byId('portal-nav').hidden = privateView;
  byId('open-private').hidden = privateView;
  byId('private-nav').hidden = !privateView;
  byId('portal-grid').classList.toggle('single', privateView);
  modeButtons.forEach((button) => {
    if (button.tagName === 'BUTTON') button.setAttribute('aria-pressed', String(button.dataset.mode === panelMode));
  });
  reportLayout(mode === 'problem');
  if (!privateView) {
    showPublicMap();
    if (!sharedRequest && pageNumber === 0) loadPublished();
  }
  if (mode === 'problem') {
    byId('problem-follow-up').textContent = privateToken
      ? 'Se guardará en Mis pedidos. Gestión podrá contactarte por tu WhatsApp verificado.'
      : 'Podés dejar tu celular con código de área para que Gestión te escriba por WhatsApp. Para guardar el reclamo en Mis pedidos, ingresá con tu celular y vinculalo con el código de seguimiento.';
    byId('contact-phone').disabled = Boolean(privateToken);
    byId('contact-phone').parentElement.hidden = Boolean(privateToken);
  }
  if (mode === 'idea') {
    byId('idea-follow-up').textContent = privateToken
      ? 'Como ingresaste a Mis pedidos, esta idea quedará vinculada a tu celular verificado.'
      : 'Tu idea llega a Gestión. Cuando la envíes, vas a recibir un código para seguirla.';
  }
  if (mode === 'private') {
    if (privateToken) openPrivateDestination();
    else openPrivateAccess();
  }
  if (jumpToPanel || focusedPanel) {
    const heading = byId(modes[mode]).querySelector('h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    if (jumpToPanel && matchMedia('(max-width: 47.5rem)').matches && !privateView && mode !== 'published') {
      byId('task-panel').scrollIntoView({ block: 'start' });
    } else if (jumpToPanel) {
      heading.scrollIntoView({ block: 'nearest' });
    }
  }
}

modeButtons.forEach((control) => control.addEventListener('click', (event) => {
  if (control.tagName === 'A') {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
  }
  chooseMode(control.dataset.mode, true);
}));
for (const link of document.querySelectorAll('.wordmark, [data-home]')) {
  if (sharedRequest) continue;
  link.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    chooseMode('published');
    byId('contenido').focus();
  });
}
document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  byId('contenido').focus();
});
window.addEventListener('hashchange', () => {
  if (location.hash && !linkedChat() && !Object.values(hashes).includes(location.hash)) return;
  const mode = modeFromHash();
  if (mode !== activeMode || mode === 'private') chooseMode(mode, false, true);
});

const mapStage = document.querySelector('.map-stage');
const mapHome = mapStage.parentNode;
let reportStep = 0;
const steps = [...document.querySelectorAll('#send .report-step')];
const titles = ['¿Dónde está el problema?', '¿Qué pasó?', 'Fotos, videos y envío'];
function reportLayout(active) {
  byId('portal-grid').classList.toggle('reporting', active);
  if (active) {
    if (mapStage.parentNode !== byId('map-slot')) byId('map-slot').append(mapStage);
    publicMap?.closePopup();
  }
  else if (mapStage.parentNode !== mapHome) mapHome.querySelector('.map-legend').before(mapStage);
  if (publicMap && publicMarkers) {
    if (active) publicMarkers.remove();
    else if (!publicMap.hasLayer(publicMarkers)) publicMarkers.addTo(publicMap);
  }
  if (publicMap && (!active || reportStep === 0)) requestAnimationFrame(() => {
    publicMap.invalidateSize({animate:false});
    if (active && latitude.value) publicMap.panTo([+latitude.value, +longitude.value], {animate:false});
  });
}
function showStep(index, focus = true) {
  reportStep = index;
  selectionRevision++;
  if (index !== 2) closeWebcam();
  steps.forEach((step, i) => { step.hidden = index !== i; });
  document.querySelectorAll('.progress-steps li').forEach((item, i) => {
    if (i === index) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
    item.classList.toggle('done', i < index);
  });
  byId('step-back').hidden = index === 0;
  byId('step-next').hidden = index === 2;
  byId('step-submit').hidden = index !== 2;
  const heading = byId('step-title');
  heading.textContent = titles[index];
  if (activeMode === 'problem') reportLayout(true);
  if (focus) {
    error.hidden = true;
    heading.focus({preventScroll:true});
    byId('task-panel').scrollIntoView({block:'start'});
  }
}
function validStep(index) {
  if (!index && (!latitude.value || !longitude.value)) {
    showStep(0);
    locationMessage('Elegí tu ubicación o tocá el mapa para continuar.');
    byId('draft-location').focus({preventScroll:true});
    byId('draft-map').scrollIntoView({block:'center'});
    return false;
  }
  byId('description').setCustomValidity(byId('description').value.trim() ? '' : 'Describí el problema.');
  const invalid = steps[index].querySelector(':invalid');
  if (invalid) {
    if (index !== reportStep) showStep(index);
    invalid.reportValidity();
    return false;
  }
  return true;
}
byId('step-back').onclick = () => showStep(reportStep - 1);
byId('step-next').onclick = () => {
  if (validStep(reportStep)) showStep(reportStep + 1);
};
byId('send').addEventListener('submit', (event) => {
  if (reportStep !== 2) {
    event.preventDefault();
    event.stopImmediatePropagation();
    byId('step-next').click();
    return;
  }
  if (photosBusy || ![0,1,2].every(validStep)) {
    event.preventDefault();
    event.stopImmediatePropagation();

  }
});
byId('draft-gps').onclick = () => byId('gps').click();
byId('draft-gps').prepend(uiIcon('gps'));
let photoReader;
function loadPhotoReader() {
  photoReader ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/exifr@7.1.3/dist/mini.umd.js';
    script.integrity = 'sha384-0QOBhT/qrOU2h/qiOsOuWYxmcKh4WYgAA8tPdAnwn6TN9aMCqcyveMZOjmBRyoYX';
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve(window.exifr);
    script.onerror = reject;
    document.head.append(script);
  });
  return photoReader;
}

byId('location-photo').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  removePoint();
  const revision = selectionRevision;
  locationMessage('Buscando el punto de la foto…');
  try {
    const [reader] = await Promise.all([loadPhotoReader(),loadCoverage()]);
    const point = await reader.gps(file);
    if (revision !== selectionRevision || activeMode !== 'problem') return;
    if (!Number.isFinite(point?.latitude) || !Number.isFinite(point?.longitude)) throw new Error();
    draftAt({lat:point.latitude,lng:point.longitude}, 'Ubicación de la foto.');
  } catch {
    if (revision === selectionRevision) locationMessage('No pudimos leer el GPS de esa foto. Marcá el punto en el mapa.');
  }
};
const addressInput = byId('street-search');
const results = byId('street-results');
let streetIndex;
const normalizedStreet = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/\bav\.?\s/g,'avenida ').replace(/[^a-z0-9]+/g,' ').trim();
async function searchStreet() {
  const query = normalizedStreet(addressInput.value);
  if (query.length < 3) {
    results.textContent = 'Escribí al menos tres caracteres.';
    return;
  }
  results.textContent = 'Buscando en Apóstoles…';
  try {
    await loadCoverage();
    if (!streetIndex) {
      const response = await fetch('/participa/direcciones.json');
      if (!response.ok) throw new Error();
      const {entries} = await response.json();
      streetIndex = entries.filter(([,lat,lng]) => inCoverage({lat,lng}))
        .map(([label,lat,lng]) => ({label,lat,lng,key:normalizedStreet(label)}));
    }
    if (normalizedStreet(addressInput.value) !== query) return;
    const words = query.split(' ').filter(word => word !== 'y');
    const match = (key,word) => /^\d+$/.test(word) ? key.split(' ').includes(word) : key.includes(word);
    const hits = streetIndex.filter(({key}) => words.every(word => match(key,word)));
    if (!hits.length && / \d+$/.test(query)) {
      hits.push(...streetIndex.filter(({key}) => key.endsWith('zona aproximada') && key.includes(query.replace(/ \d+$/,''))));
    }
    const rank = ({key}) => key === query ? 0 : key.endsWith('zona aproximada') ? 1 : key.includes(' y ') ? 2 : 3;
    results.replaceChildren();
    const seen = new Set();
    for (const hit of hits.sort((a,b) => rank(a)-rank(b))) {
      if (seen.has(hit.label)) continue;
      seen.add(hit.label);
      const option = document.createElement('button');
      option.type = 'button';
      option.textContent = hit.label;
      option.onclick = () => {
        results.replaceChildren();
        addressInput.value = hit.label;
        if (!publicMap) return locationMessage('No se pudo cargar el mapa. Usá el GPS para marcar el punto.');
        publicMap.setView([hit.lat,hit.lng],17,{animate:false});
        removePoint();
        locationMessage('Confirmá el lugar tocando el mapa o marcando su centro.');
        byId('draft-map').scrollIntoView({block:'center'});
      };
      results.append(option);
      if (seen.size === 8) break;
    }
    if (!seen.size) results.textContent = 'Sin coincidencias. Probá otra calle o marcá el lugar en el mapa.';
  } catch {
    results.textContent = 'No se pudo buscar. Marcá el lugar en el mapa o usá el GPS.';
  }
}
addressInput.oninput = () => results.replaceChildren();
addressInput.onkeydown = event => {
  if (event.key === 'Enter') { event.preventDefault(); searchStreet(); }
};
byId('find-street').onclick = searchStreet;
async function markDraft(point) {
  const revision = ++selectionRevision;
  try {
    await loadCoverage();
    if (revision !== selectionRevision || activeMode !== 'problem') return;
    if (!choosePoint(point,'Punto marcado.')) {
      removePoint();
      locationMessage('El punto queda fuera del municipio. Elegí otro lugar en Apóstoles.');
    }
  } catch {
    locationMessage('No se pudo validar el punto. Volvé a intentar.');
  }
}

function setPicking(active) {
  pickingPoint = active;
  byId('open-pin').setAttribute('aria-pressed', String(active));
  byId('public-map').classList.toggle('choosing-point', active);
  byId('map-center').hidden = !active;
  byId('map-crosshair').hidden = !active;
  if (active) {
    gpsStatus.textContent = 'Tocá un punto, o mové el mapa con las flechas y elegí «Marcar el centro».';
  } else if (gpsStatus.textContent.startsWith('Tocá un punto')) {
    gpsStatus.textContent = '';
  }
}

function focusMap() {
  const map = byId('public-map');
  map.focus({ preventScroll: true });
  map.scrollIntoView({ block: 'nearest' });
}

function ringIncludes({ lat, lng }, ring) {
  let inside = false;
  const epsilon = 1e-9;
  for (let i = 1; i < ring.length; i++) {
    const [x1, y1] = ring[i - 1];
    const [x2, y2] = ring[i];
    const cross = (lng - x1) * (y2 - y1) - (lat - y1) * (x2 - x1);
    if (Math.abs(cross) <= epsilon * Math.hypot(x2 - x1, y2 - y1)
        && lng >= Math.min(x1, x2) - epsilon && lng <= Math.max(x1, x2) + epsilon
        && lat >= Math.min(y1, y2) - epsilon && lat <= Math.max(y1, y2) + epsilon) return true;
    if ((y1 > lat) !== (y2 > lat) && lng < x1 + (lat - y1) * (x2 - x1) / (y2 - y1)) inside = !inside;
  }
  return inside;
}

function inCoverage({ lat, lng }) {
  const point = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
  return coverage?.coordinates.some(([outside, ...holes]) =>
    ringIncludes(point, outside) && !holes.some((ring) => ringIncludes(point, ring)));
}

function loadCoverage() {
  coverageRequest ??= request('/coverage').then((geometry) => {
    coverage = geometry;
    return coverage;
  }).catch((failure) => {
    coverageRequest = undefined;
    throw failure;
  });
  return coverageRequest;
}

function locationMessage(message) {
  gpsStatus.textContent = message;
  if (!latitude.value || activeMode === 'problem') {
    byId('draft-location').classList.remove('marked');
    byId('draft-location').textContent = message;
    byId('draft-location').hidden = false;
  }
}

function showDraftPin(point) {
  if (!publicMap) return;
  if (!pin) {
    pin = L.marker(point, {
      icon: L.divIcon({ className: 'draft-pin', html: '<span aria-hidden="true">+</span>', iconSize: [31, 31], iconAnchor: [15, 15] }),
      draggable: true, zIndexOffset: 1000, alt: 'Punto de tu borrador', title: 'Punto privado de tu borrador',
    }).addTo(publicMap);
    pin.on('dragend', () => {
      if (!choosePoint(pin.getLatLng(), 'Punto ajustado.')) {
        pin.setLatLng([Number(latitude.value), Number(longitude.value)]);
      }
    });
  } else {
    pin.setLatLng(point);
  }
}

function choosePoint(point, description) {
  if (!inCoverage(point)) {
    locationMessage(coverage ? 'Ese punto queda fuera del municipio de Apóstoles.' : 'Todavía no pudimos cargar el límite. Intentá de nuevo.');
    return false;
  }
  selectionRevision++;
  latitude.value = point.lat.toFixed(6);
  longitude.value = point.lng.toFixed(6);
  byId('remove-pin').hidden = false;
  const draftLocation = byId('draft-location');
  draftLocation.textContent = 'Punto privado marcado. Podés ajustarlo en el mapa.';
  draftLocation.hidden = false;
  draftLocation.classList.add('marked');
  gpsStatus.textContent = description;
  showDraftPin(point);
  return true;
}

function draftAt(point, description) {
  if (!choosePoint(point, description)) return;
  setPicking(false);
  publicMap?.closePopup();
  showStep(0, false);
  chooseMode('problem', true);
  publicMap?.setView(point, 17, {animate:false});
}

function offerReclamo(point, focus = false) {
  if (!inCoverage(point)) {
    const message = coverage ? 'Ese punto queda fuera del municipio de Apóstoles.' : 'Todavía no pudimos cargar el límite. Intentá de nuevo.';
    locationMessage(message);
    L.popup().setLatLng(point).setContent(message).openOn(publicMap);
    if (!coverage) loadCoverage().then(applyCoverageToMap).catch(() => {});
    return;
  }
  const content = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = '¿Hay un problema acá?';
  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'primary start-reclamo';
  action.textContent = sharedRequest ? 'Hacer otro reclamo acá' : 'Hacer un reclamo';
  action.addEventListener('click', () => draftAt(point, 'Punto elegido en el mapa.'));
  action.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    publicMap.closePopup();
    focusMap();
  });
  content.append(title, action);
  L.popup({ className: 'draft-popup', minWidth: 168 }).setLatLng(point).setContent(content).openOn(publicMap);
  if (focus) action.focus({ preventScroll: true });
}

function startPicking() {
  if (!publicMap) {
    chooseMode('problem', true);
    gpsStatus.textContent = 'El mapa no está disponible. Podés usar tu ubicación si estás en el lugar del problema.';
    return;
  }
  chooseMode('published');
  publicMap.closePopup();
  setPicking(true);
  focusMap();
}

byId('open-pin').addEventListener('click', () => {
  if (pickingPoint) {
    setPicking(false);
    publicMap?.closePopup();
  } else {
    startPicking();
  }
});
byId('pick-from-form').onclick = () => {
  if (publicMap) markDraft(publicMap.getCenter());
  else locationMessage('Mapa no disponible. Usá tu ubicación actual.');
};
byId('close-panel').addEventListener('click', () => chooseMode('published', true));
byId('map-center').addEventListener('click', () => offerReclamo(publicMap.getCenter(), true));

byId('gps').addEventListener('click', () => {
  if (!navigator.geolocation) {
    locationMessage('GPS no disponible. Elegí un punto en el mapa.');
    return;
  }
  const gps = byId('gps');
  if (activeMode === 'problem') removePoint();
  const revision = ++selectionRevision;
  const gpsMode = activeMode;
  const limit = loadCoverage().catch(() => null);
  byId('draft-gps').disabled = gps.disabled = true;
  locationMessage('Buscando ubicación…');
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    await limit;
    byId('draft-gps').disabled = gps.disabled = false;
    if (revision !== selectionRevision || activeMode !== gpsMode) return;
    draftAt({ lat: coords.latitude, lng: coords.longitude }, 'Ubicación GPS agregada.');
  }, () => {
    byId('draft-gps').disabled = gps.disabled = false;
    if (revision === selectionRevision) locationMessage('No pudimos obtener el GPS. Elegí el punto en el mapa.');
  }, { timeout: 10000 });
});

function removePoint(restoreFocus = false) {
  selectionRevision++;
  latitude.value = '';
  longitude.value = '';
  gpsStatus.textContent = '';
  byId('draft-location').classList.remove('marked');
  byId('draft-location').textContent = 'Falta marcar el punto del reclamo.';
  byId('remove-pin').hidden = true;
  pin?.remove();
  pin = undefined;
  if (restoreFocus) byId('open-pin').focus();
}

byId('remove-pin').addEventListener('click', () => removePoint(true));

const previewUrls = {};
const photoPicker = byId('photo');
const cameraPicker = byId('photo-camera');
const webcamPanel = byId('webcam-panel');
const webcamOpen = byId('webcam-open');
const webcamPreview = byId('webcam-preview');
const webcamCapture = byId('webcam-capture');
const webcamStatus = byId('webcam-status');
let webcamAttempt = 0;

function closeWebcam() {
  webcamAttempt++;
  webcamPreview.srcObject?.getTracks().forEach((track) => track.stop());
  webcamPreview.srcObject = null;
  webcamPreview.hidden = true;
  webcamPanel.hidden = true;
  webcamCapture.disabled = true;
  webcamStatus.textContent = '';
  webcamOpen.setAttribute('aria-expanded', 'false');
}

webcamOpen.hidden = !navigator.mediaDevices?.getUserMedia;
webcamOpen.addEventListener('click', async () => {
  if (!webcamPanel.hidden) {
    closeWebcam();
    return;
  }
  webcamPanel.hidden = false;
  webcamOpen.setAttribute('aria-expanded', 'true');
  webcamStatus.textContent = 'Esperando acceso a la cámara…';
  const attempt = ++webcamAttempt;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    if (attempt !== webcamAttempt) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    webcamPreview.srcObject = stream;
    webcamPreview.hidden = false;
    await webcamPreview.play();
    if (attempt === webcamAttempt) webcamStatus.textContent = '';
  } catch {
    if (attempt === webcamAttempt) {
      closeWebcam();
      webcamPanel.hidden = false;
      webcamOpen.setAttribute('aria-expanded', 'true');
      webcamStatus.textContent = 'No se pudo abrir la cámara. Revisá el permiso en tu navegador o elegí una foto.';
    }
  }
});

webcamPreview.addEventListener('loadeddata', () => {
  if (webcamPreview.srcObject && webcamPreview.videoWidth) webcamCapture.disabled = false;
});

webcamCapture.addEventListener('click', () => {
  const { videoWidth: width, videoHeight: height } = webcamPreview;
  if (!webcamPreview.srcObject || !width || !height) return;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const drawing = canvas.getContext('2d');
  if (!drawing) return;
  drawing.drawImage(webcamPreview, 0, 0);
  const attempt = webcamAttempt;
  webcamCapture.disabled = true;
  canvas.toBlob((blob) => {
    if (attempt !== webcamAttempt) return;
    if (!blob) {
      webcamStatus.textContent = 'No se pudo guardar la foto. Volvé a intentar.';
      webcamCapture.disabled = false;
      return;
    }
    closeWebcam();
    addPhotos([new File([blob], 'foto-camara.jpg', {type:'image/jpeg'})]);
  }, 'image/jpeg', 0.88);
});

byId('webcam-close').addEventListener('click', () => {
  closeWebcam();
  webcamOpen.focus();
});
window.addEventListener('pagehide', closeWebcam);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) closeWebcam();
});

const photos = [];
let photosBusy = false;
const photoFeedback = byId('photo-feedback');
function renderPhotos() {
  const list = byId('photo-list');
  list.replaceChildren();
  byId('photo-count').textContent = 'Fotos · ' + photos.length + ' de 3';
  document.querySelector('.photo-tools').hidden = photos.length >= 3;
  photos.forEach(({url,file,name}, i) => {
    const row = document.createElement('div');
    row.className = 'photo-row';
    const image = document.createElement('img');
    image.alt = 'Foto ' + (i+1);
    image.src = url;
    const info = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = name;
    const size = document.createElement('small');
    size.textContent = Math.ceil(file.size/1024) + ' KB';
    const actions = document.createElement('div');
    for (const action of ['Cambiar','Quitar']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = action;
      button.setAttribute('aria-label',action + ' foto ' + (i+1));
      button.disabled = photosBusy;
      button.onclick = () => {
        if (action === 'Cambiar') {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = photoPicker.accept;
          input.onchange = () => { if (input.files.length) addPhotos([...input.files],i); };
          input.click();
        } else {
          URL.revokeObjectURL(photos.splice(i,1)[0].url);
          photoFeedback.textContent = '';
          renderPhotos();
          photoPicker.focus();
        }
      };
      actions.append(button);
    }
    info.append(label,size,actions);
    row.append(image,info);
    list.append(row);
  });
}
async function addPhotos(files, replaceIndex) {
  if (photosBusy || !files.length) return;
  if (replaceIndex === undefined && files.length + photos.length > 3) {
    photoFeedback.textContent = 'Podés adjuntar hasta 3 fotos. Elegí hasta ' + (3-photos.length) + ' más.';
    return;
  }
  photosBusy = true;
  photoFeedback.textContent = 'Preparando las fotos…';
  renderPhotos();
  const controls = [photoPicker,cameraPicker,webcamOpen,byId('step-submit')];
  controls.forEach(button => { button.disabled = true; });
  const failures = [];
  try {
    for (const file of files) {
      try {
        if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Elegí JPG, PNG o WebP.');
        const compressed = await compressPhoto(file);
        const item = {name:file.name,file:compressed,url:URL.createObjectURL(compressed)};
        if (replaceIndex === undefined) photos.push(item);
        else URL.revokeObjectURL(photos.splice(replaceIndex,1,item)[0].url);
      } catch (failure) { failures.push(file.name + ' · ' + failure.message); }
    }
  } finally {
    photosBusy = false;
    controls.forEach(button => { button.disabled = false; });
    photoFeedback.textContent = failures.join(' ');
    renderPhotos();
  }
}
for (const input of [photoPicker,cameraPicker]) input.onchange = () => {
  const files = [...input.files];
  input.value = '';
  closeWebcam();
  addPhotos(files);
};
function updatePdfPreview() {
  const file = byId('pdf').files[0];
  if (previewUrls.pdf) URL.revokeObjectURL(previewUrls.pdf);
  byId('pdf-frame').removeAttribute('src');
  byId('pdf-open').removeAttribute('href');
  byId('pdf-details').open = false;
  byId('pdf-preview').hidden = !file;
  if (!file) return;
  byId('pdf-name').textContent = file.name + ' · ' + (file.size / 1048576).toFixed(1) + ' MB';
  if (file.type === 'application/pdf') {
    previewUrls.pdf = URL.createObjectURL(file);
    byId('pdf-frame').src = previewUrls.pdf;
    byId('pdf-open').href = previewUrls.pdf;
  }
}
function showVideoName() {
  const video = byId('video').files[0];
  byId('video-preview').hidden = !video;
  byId('video-name').textContent = video ? video.name + ' · ' + (video.size / 1048576).toFixed(1) + ' MB' : '';
}
byId('video').addEventListener('change', showVideoName);
byId('remove-video').addEventListener('click', () => {
  byId('video').value = '';
  showVideoName();
  byId('video').focus();
});
byId('pdf').addEventListener('change', () => updatePdfPreview());
byId('remove-pdf').addEventListener('click', () => {
  byId('pdf').value = '';
  updatePdfPreview();
  byId('pdf').focus();
});

async function compressPhoto(photo) {
  if (photo.size > 20 * 1024 * 1024) throw new Error('Elegí una foto de hasta 20 MB para reducirla.');
  const url = URL.createObjectURL(photo);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const compressed = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    canvas.width = canvas.height = 0;
    if (!compressed || compressed.size > 4 * 1048576) throw new Error();
    return new File([compressed], 'foto.jpg', { type: 'image/jpeg' });
  } catch {
    throw new Error('No se pudo preparar esta imagen. Probá con otra.');
  } finally {
    URL.revokeObjectURL(url);
    image.removeAttribute('src');
  }
}

async function request(path, body, authenticated = false) {
  let response;
  try {
    response = await fetch(api + path, {
      method: body ? 'POST' : 'GET', body, credentials: 'same-origin',
      headers: { Accept: 'application/json', ...(authenticated ? { Authorization: 'Bearer ' + privateToken } : {}) },
    });
  } catch {
    throw new Error('No hay conexión con Gestión. Volvé a intentar.');
  }
  if (response.status === 204) return;
  if (response.status === 401 && authenticated) {
    localLogout(true);
    throw new Error('La sesión terminó. Pedí un código nuevo para volver a entrar.');
  }
  const errors = {
    403: 'Este acceso no está disponible desde esta página.',
    404: path === '/lookup' ? 'No encontramos ese código. Revisalo e intentá de nuevo.'
      : 'No encontramos el pedido o el código indicado.',
    413: 'Los adjuntos superan el tamaño admitido.',
    429: 'Hubo varios intentos seguidos. Esperá unos minutos y volvé a intentar.',
    409: 'Completá tu perfil antes de enviar una idea.',
    503: path === '/private/start' ? 'El acceso por WhatsApp no está disponible en este momento.'
      : 'Gestión no está disponible en este momento.',
  };
  if (response.status === 422) {
    const payload = await response.json();
    const fields = {
      photo: 'Elegí una foto en JPG, PNG o WebP de hasta 4 MB.',
      pdf: 'Elegí un PDF válido de hasta 5 MB.',
      longitude: 'Marcá dónde ocurre el problema en Apóstoles.',
      phone: 'Indicá el celular con los diez dígitos nacionales, incluido el código de área.',
      code: 'Revisá los 32 caracteres del código.',
      otp: 'El código temporal es incorrecto, venció o ya fue usado.',
    };
    const field = Object.keys(payload.errors ?? {})[0];
    if (path === '/submissions') {
      if (['latitude','longitude'].includes(field)) showStep(0);
      if (['category','description'].includes(field)) showStep(1);
      if (field?.startsWith('photos')) throw new Error('Revisá las fotos. Se admiten hasta tres imágenes válidas.');
    }
    const locationError = field === 'latitude' ? payload.errors.latitude[0] : null;
    throw new Error(locationError || fields[field] || 'Revisá los datos e intentá de nuevo.');
  }
  if (!response.ok) throw new Error(errors[response.status] || 'No pudimos completar la solicitud. Volvé a intentar.');
  return response.json();
}

function formSubmit(id, label, handler) {
  const form = byId(id);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    if (button.disabled) return;
    const original = [...button.childNodes];
    const controls = [...modeButtons.filter((control) => control.tagName === 'BUTTON'), button, byId('close-private'), byId('logout')];
    if (id === 'send') form.inert = true;
    controls.forEach((control) => { control.disabled = true; });
    button.textContent = label;
    if (id === 'idea-message') {
      error.hidden = true;
    } else {
      clearFeedback();
    }
    try {
      await handler(new FormData(form));
    } catch (failure) {
      error.hidden = false;
      error.textContent = failure.message;
      error.focus();
    } finally {
      controls.forEach((control) => { control.disabled = false; });
      if (id === 'send') form.inert = false;
      button.replaceChildren(...original);
    }
  });
}

function focusResult() {
  result.hidden = false;
  result.focus();
}

function saveReceipt(text, code, mode) {
  lastReceipt = { text, code, mode };
  lastReceiptButton.hidden = false;
  if (activeMode === mode) showReceipt();
}

function showReceipt() {
  clearFeedback();
  const { text, code, mode } = lastReceipt;
  if (activeMode === mode) byId(modes[mode]).hidden = true;
  newReceipt.textContent = mode === 'problem' ? 'Hacer otro reclamo' : 'Proponer otra idea';
  newReceipt.hidden = false;
  byId('message').textContent = text;
  receipt.textContent = code;
  receipt.hidden = false;
  receiptButton.textContent = 'Consultar con este código';
  receiptButton.hidden = false;
  copyReceipt.hidden = !navigator.clipboard;
  focusResult();
  if (privateToken) {
    byId('link-receipt').hidden = false;
  } else {
    request('/private/availability').then(({ available }) => {
      if (!receipt.hidden && lastReceipt.code === code) byId('link-receipt').hidden = !available;
    }).catch(() => {});
  }
}

function renderStatus({ status, days_elapsed: days, public_update: update }) {
  byId('message').textContent = status + ' · ' + days + (days === 1 ? ' día transcurrido' : ' días transcurridos');
  if (update) {
    publicUpdateText.textContent = update;
    publicUpdate.hidden = false;
  }
  focusResult();
}

formSubmit('send', 'Enviando…', async (data) => {
  if (!latitude.value || !longitude.value) throw new Error('Para enviar el reclamo, marcá un punto dentro del municipio de Apóstoles.');
  closeWebcam();
  photos.forEach(({file},i) => data.append('photos[]',file,'foto-' + (i+1) + '.jpg'));
  const video = data.get('video');
  if (video?.size > 10 * 1024 * 1024) throw new Error('El video supera los 10 MB.');
  if (!video?.size) data.delete('video');
  const pdf = data.get('pdf');
  if (pdf.size > 5 * 1024 * 1024) throw new Error('El PDF supera los 5 MB.');
  if (!pdf.size) data.delete('pdf');

  const contact = ['contact_phone', 'contact_email'].map((field) => (data.get(field) || '').trim()).filter(Boolean);
  for (const field of ['contact_phone', 'contact_email']) data.delete(field);
  if (contact.length) data.set('contact', contact.join(' · '));
  const authenticated = Boolean(privateToken);
  if (authenticated) data.set('linked', '1');
  const { code } = await request('/submissions', data, authenticated);
  byId('send').reset();
  showVideoName();
  photos.splice(0).forEach(({url}) => URL.revokeObjectURL(url));
  renderPhotos();
  photoFeedback.textContent = '';
  results.replaceChildren();
  removePoint();
  showStep(0, false);
  updatePdfPreview();
  if (authenticated) {
    chooseMode('private');
    byId('message').textContent = 'Recibimos tu reclamo. Podés seguirlo y conversar con Gestión desde Mis pedidos.';
    result.hidden = false;
    return;
  }
  saveReceipt('Recibimos tu reclamo. Guardá este código de seguimiento.', code, 'problem');
});

formSubmit('lookup', 'Consultando…', async (data) => {
  data.set('code', data.get('code').trim());
  const status = await request('/lookup', data);
  if (activeMode === 'lookup') renderStatus(status);
});

function renderThread(messages) {
  const list = byId('thread-messages');
  list.replaceChildren();
  if (!messages.length) {
    const empty = document.createElement('li');
    empty.textContent = 'Todavía no hay mensajes.';
    list.append(empty);
  }
  for (const entry of messages) {
    const item = document.createElement('li');
    const label = document.createElement('small');
    const body = document.createElement('p');
    const staff = entry.from === 'team';
    item.classList.toggle('from-team', staff);
    label.textContent = (staff ? 'Gestión' : 'Vos') + ' · ' + entry.date;
    body.textContent = entry.body;
    item.append(label, body);
    list.append(item);
  }
  privateThread.hidden = false;
}

function showPublicActions(record) {
  const actions = byId('public-actions');
  if (!actions) return;
  const url = record?.public_url;
  actions.hidden = !url;
  byId('not-published').hidden = record?.type !== 'problem' || Boolean(url);
  const link = byId('view-public');
  link.removeAttribute('href');
  const button = byId('share-public');
  button.onclick = null;
  const feedback = byId('share-feedback');
  feedback.textContent = '';
  if (!url) return;
  link.href = url;
  button.replaceChildren(uiIcon('share'), ' Compartir pedido');
  feedback.textContent = 'Solo se comparte la ficha pública. El chat sigue siendo privado.';
  button.onclick = async () => {
    try {
      if (navigator.share) {
        await navigator.share({url});
        return;
      }
      await navigator.clipboard.writeText(url);
      if (link.href === url) feedback.textContent = 'Enlace público copiado. Ya podés pegarlo en WhatsApp o en tus redes.';
    } catch (error) {
      if (error.name !== 'AbortError' && link.href === url) {
        feedback.textContent = 'Copiá el enlace público para compartirlo: ' + url;
      }
    }
  };
}

function clearPrivateThread() {
  showPublicActions(null);
  requestId = undefined;
  privateThread.hidden = true;
  byId('thread-messages').replaceChildren();
  byId('request-history').replaceChildren();
  for (const id of ['thread-title', 'request-date', 'request-status', 'request-description', 'request-update', 'request-review']) {
    byId(id).textContent = '';
  }
  byId('idea-message').reset();
}

const loginReason = byId('login-reason').textContent;
async function openPrivateAccess() {
  byId('login-reason').textContent = linkedChat()
    ? 'Ingresá con el celular del pedido para abrir directamente la conversación con Gestión.'
    : loginReason;
  if (otpChallenge) {
    privatePanel('otp-verify');
    return;
  }
  privatePanel('access-unavailable');
  const status = byId('access-status');
  const alternative = byId('lookup-instead');
  status.textContent = 'Comprobando el acceso…';
  alternative.hidden = true;
  try {
    const { available } = await request('/private/availability');
    if (byId('private').hidden || privateToken) return;
    if (available) {
      privatePanel('otp-start');
      return;
    }
    status.textContent = 'Mis pedidos no está disponible por ahora. Podés consultar un envío con el código que recibiste.';
  } catch {
    if (byId('private').hidden || privateToken) return;
    status.textContent = 'No pudimos habilitar el ingreso. Podés intentar de nuevo o consultar un envío por código.';
  }
  alternative.hidden = false;
}

byId('lookup-instead').addEventListener('click', () => chooseMode('lookup', true));

function privatePanel(id) {
  for (const name of ['access-unavailable', 'otp-start', 'otp-verify', 'dashboard', 'profile-form']) {
    byId(name).hidden = name !== id;
  }
  byId('logout').hidden = !privateToken;
}

function localLogout(keepChat = false) {
  privateToken = undefined;
  privateProfile = undefined;
  otpChallenge = undefined;
  clearPrivateThread();
  byId('private-list').replaceChildren();
  pendingLinkCode = undefined;
  byId('link-request').reset();
  byId('otp-start').reset();
  byId('profile-form').reset();
  byId('otp-verify').reset();
  chooseMode('private', false, keepChat && Boolean(linkedChat()));
}

async function startOtp(data) {
  const payload = await request('/private/start', data);
  otpChallenge = payload.challenge;
  byId('otp').value = '';
  byId('otp-hint').textContent = payload.demo_code
    ? 'Prueba local. Código de demostración: ' + payload.demo_code + '.'
    : 'Revisá WhatsApp. El código vence en cinco minutos.';
  privatePanel('otp-verify');
  byId('otp').focus();
}

formSubmit('otp-start', 'Solicitando…', startOtp);
byId('otp-resend').addEventListener('click', async () => {
  const button = byId('otp-resend');
  button.disabled = true;
  error.hidden = true;
  try {
    await startOtp(new FormData(byId('otp-start')));
  } catch (failure) {
    error.hidden = false;
    error.textContent = failure.message;
  } finally {
    button.disabled = false;
  }
});
byId('otp-edit').addEventListener('click', () => {
  otpChallenge = undefined;
  byId('otp-hint').textContent = '';
  byId('otp-verify').reset();
  privatePanel('otp-start');
  byId('private-phone').focus();
});

formSubmit('otp-verify', 'Verificando…', async (data) => {
  data.set('challenge', otpChallenge);
  const payload = await request('/private/verify', data);
  privateToken = payload.token;
  privateProfile = payload.profile;
  otpChallenge = undefined;
  byId('otp-hint').textContent = '';
  byId('otp-verify').reset();
  await openPrivateDestination();
});

function openProfile() {
  const form = byId('profile-form');
  for (const name of ['first_name', 'last_name', 'neighborhood', 'address']) {
    form.elements.namedItem(name).value = privateProfile?.[name] || '';
  }
  privatePanel('profile-form');
}

byId('new-problem').addEventListener('click', () => chooseMode('problem'));
byId('new-idea').addEventListener('click', () => chooseMode('idea'));
byId('edit-profile').addEventListener('click', openProfile);

formSubmit('profile-form', 'Guardando…', async (data) => {
  const payload = await request('/private/profile', data, true);
  privateProfile = payload.profile;
  await showDashboard();
});

formSubmit('idea-send', 'Enviando…', async (data) => {
  const authenticated = Boolean(privateToken);
  const payload = await request(authenticated ? '/ideas' : '/submissions', data, authenticated);
  byId('idea-send').reset();
  if (!authenticated) {
    saveReceipt('Recibimos tu propuesta. Guardá este código de seguimiento.', payload.code, 'idea');
    return;
  }
  chooseMode('private');
  byId('message').textContent = 'Recibimos tu propuesta. Podés seguirla en Mis pedidos.';
  result.hidden = false;
});

formSubmit('link-request', 'Vinculando…', async (data) => {
  data.set('code', data.get('code').trim());
  await request('/private/link', data, true);
  byId('link-request').reset();
  await showDashboard();
  byId('message').textContent = 'El envío quedó vinculado a tu cuenta.';
  result.hidden = false;
});

async function showDashboard(append = false) {
  if (!privateToken) return;
  const currentToken = privateToken;
  const revision = ++dashboardRevision;
  privatePanel('dashboard');
  if (pendingLinkCode) {
    byId('link-code').value = pendingLinkCode;
    pendingLinkCode = undefined;
  }
  const state = byId('dashboard-status');
  const list = byId('private-list');
  const more = byId('more-private');
  if (!append) {
    privatePage = 0;
    list.replaceChildren();
  }
  more.disabled = true;
  state.textContent = 'Cargando pedidos…';
  try {
    const payload = await request('/private/dashboard?page=' + (privatePage + 1), undefined, true);
    if (privateToken !== currentToken || revision !== dashboardRevision) return;
    privateProfile = payload.profile;
    privatePage++;
    for (const entry of payload.requests) {
      const item = document.createElement('li');
      const title = document.createElement('h3');
      const status = document.createElement('p');
      const button = document.createElement('button');
      title.textContent = entry.title;
      status.textContent = entry.status + ' · ' + entry.days_elapsed + (entry.days_elapsed === 1 ? ' día' : ' días');
      button.type = 'button';
      button.textContent = 'Ver estado y conversación';
      button.addEventListener('click', () => openRequest(entry.id, button));
      item.append(title, status, button);
      list.append(item);
    }
    more.hidden = !payload.has_more;
    state.textContent = list.children.length ? '' : 'Todavía no hay ideas ni reclamos vinculados.';
  } catch (failure) {
    state.textContent = failure.message;
    error.hidden = false;
    error.textContent = failure.message;
  } finally {
    more.disabled = false;
  }
}

function renderRequest(record) {
  showPublicActions(record);
  const date = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: 'America/Argentina/Cordoba' });
  const instant = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Argentina/Cordoba',
  });
  byId('thread-title').textContent = record.title;
  byId('request-status').textContent = record.status;
  byId('request-date').textContent = date.format(new Date(record.received_at));
  byId('request-description').textContent = record.description;
  byId('request-next').hidden = !record.public_update && !record.review_on;
  byId('request-update').textContent = record.public_update || '';
  byId('request-review').textContent = record.review_on
    ? 'Revisión prevista para el ' + date.format(new Date(record.review_on + 'T12:00:00-03:00'))
    : '';

  const history = byId('request-history');
  history.replaceChildren();
  for (const entry of record.history) {
    const item = document.createElement('li');
    const label = document.createElement('strong');
    const time = document.createElement('time');
    label.textContent = entry.status;
    time.dateTime = entry.at;
    time.textContent = instant.format(new Date(entry.at));
    item.append(label, time);
    history.append(item);
  }
  renderThread(record.conversation);
}

async function openPrivateDestination() {
  const id = linkedChat();
  if (!id) return showDashboard();
  dashboardRevision++;
  privatePanel(null);
  await openRequest(id);
}

async function openRequest(id, button) {
  const currentToken = privateToken;
  if (button) button.disabled = true;
  clearFeedback();
  clearPrivateThread();
  requestId = id;
  try {
    const record = await request('/private/requests/' + id, undefined, true);
    if (currentToken !== privateToken || requestId !== id || byId('private').hidden) return;
    privatePanel(null);
    renderRequest(record);
    if (button) byId('close-private').focus();
    else {
      byId('conversation-title').focus({preventScroll:true});
      (byId('thread-messages').lastElementChild || byId('conversation-title')).scrollIntoView({block:'center'});
    }
  } catch (failure) {
    if (currentToken !== privateToken || requestId !== id || byId('private').hidden) return;
    if (!button) {
      history.replaceState(null, '', hashes.private);
      await showDashboard();
    }
    error.hidden = false;
    error.textContent = failure.message;
  } finally {
    if (button) button.disabled = false;
  }
}

byId('refresh-request').addEventListener('click', async ({ currentTarget: button }) => {
  const id = requestId;
  const token = privateToken;
  button.disabled = true;
  clearFeedback();
  try {
    const record = await request('/private/requests/' + id, undefined, true);
    if (token === privateToken && id === requestId) renderRequest(record);
  } catch (failure) {
    error.hidden = false;
    error.textContent = failure.message;
  } finally {
    button.disabled = false;
  }
});
byId('more-private').addEventListener('click', () => showDashboard(true));
byId('close-private').addEventListener('click', () => chooseMode('private'));
byId('logout').addEventListener('click', async () => {
  if (!privateToken) return;
  const button = byId('logout');
  button.disabled = true;
  try {
    await request('/private/logout', new FormData(), true);
  } catch (failure) {
    localLogout();
    error.textContent = failure.message;
    error.hidden = false;
    return;
  } finally {
    button.disabled = false;
  }
  localLogout();
});

formSubmit('idea-message', 'Enviando…', async (data) => {
  if (!requestId) return;
  const id = requestId;
  const token = privateToken;
  const payload = await request('/private/requests/' + id + '/messages', data, true);
  if (token !== privateToken || id !== requestId || byId('private').hidden) return;
  byId('idea-message').reset();
  renderThread(payload.conversation);
});

lastReceiptButton.addEventListener('click', showReceipt);
newReceipt.addEventListener('click', () => {
  clearFeedback();
  chooseMode(lastReceipt.mode, true);
});

copyReceipt.addEventListener('click', async () => {
  const { code } = lastReceipt;
  try {
    await navigator.clipboard.writeText(code);
    if (!receipt.hidden && lastReceipt.code === code) copyStatus.textContent = 'Código copiado.';
  } catch {
    if (!receipt.hidden && lastReceipt.code === code) copyStatus.textContent = 'No se pudo copiar. Podés seleccionar el código y copiarlo.';
  }
});

receiptButton.addEventListener('click', () => {
  const { code } = lastReceipt;
  chooseMode('lookup');
  byId('code').value = code;
  byId('lookup').requestSubmit();
});
byId('link-receipt').addEventListener('click', () => {
  pendingLinkCode = lastReceipt.code;
  chooseMode('private');
});

let coverageLayer;

function applyCoverageToMap(geometry) {
  if (!publicMap || coverageLayer || byId('published').hidden) return;
  coverageLayer = L.geoJSON(geometry, {
    interactive: false, style: { color: '#235a47', weight: 2, dashArray: '5 5', fillOpacity: 0.12 },
  }).addTo(publicMap);
  const bounds = coverageLayer.getBounds();
  publicMap.setMinZoom(publicMap.getBoundsZoom(bounds, false, [36, 36]));
  publicMap.setMaxBounds(bounds.pad(0.08));
  byId('fit-coverage').hidden = false;
}

byId('fit-coverage').addEventListener('click', () => {
  publicMap.fitBounds(coverageLayer.getBounds(), { padding: [18, 18], animate: false });
  focusMap();
});

function showPublicMap() {
  loadCoverage().then(applyCoverageToMap).catch(() => {
    locationMessage('No pudimos cargar el límite del municipio. Volvé a intentar.');
  });
  if (!window.L) {
    byId('map-unavailable').hidden = false;
    return;
  }
  byId('public-map').hidden = false;
  if (!publicMap) {
    publicMap = L.map('public-map', {
      zoomAnimation:false, scrollWheelZoom: false, fadeAnimation: false, maxZoom: 18, minZoom: 9,
    }).setView(sharedPoint || center, sharedExact ? 17 : sharedPoint ? 14 : matchMedia('(max-width: 47.5rem)').matches ? 13 : 14);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(publicMap);
    publicMarkers = L.layerGroup();
    if (activeMode !== 'problem') publicMarkers.addTo(publicMap);
    if (window.ResizeObserver) {
      // Photos, the share preview and the draft panel can resize the map without a window resize.
      new ResizeObserver(() => {
        if (!byId('published').hidden) publicMap.invalidateSize({animate:false, debounceMoveend:true});
      }).observe(byId('public-map'));
    }
    if (sharedPoint) {
      if (sharedExact) {
        const icon = L.divIcon({className:'shared-pin', iconSize:[32,32], iconAnchor:[16,37]});
        L.marker(sharedPoint, {icon, interactive:false, keyboard:false}).addTo(publicMarkers);
      } else {
        L.circle(sharedPoint, {radius:400, interactive:false, color:'#145c48', weight:2, dashArray:'6 5'}).addTo(publicMarkers);
        L.circleMarker(sharedPoint, {radius:6, interactive:false, color:'white', fillColor:'#145c48', fillOpacity:1}).addTo(publicMarkers);
      }
      byId('return-point').onclick = () => publicMap.setView(sharedPoint, sharedExact ? 17 : 14);
    }
    publicMap.on('contextmenu', (event) => {
      if (activeMode === 'problem') return markDraft(event.latlng);
      if (activeMode !== 'published') chooseMode('published');
      offerReclamo(event.latlng, true);
    });
    publicMap.on('click', (event) => {
      if (activeMode === 'problem') return markDraft(event.latlng);
      if (pickingPoint || (sharedRequest && ['published', 'problem'].includes(activeMode))) {
        const point = event.latlng;
        if (coverage) offerReclamo(point);
        else loadCoverage().then(() => offerReclamo(point)).catch(() => locationMessage('No pudimos validar el punto. Volvé a intentar.'));
      }
    });
    byId('public-map').addEventListener('keydown', (event) => {
      if (!pickingPoint || event.target !== byId('public-map')) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        offerReclamo(publicMap.getCenter(), true);
      }
      if (event.key === 'Escape') {
        setPicking(false);
        byId('open-pin').focus();
      }
    });
  }
  requestAnimationFrame(() => publicMap.invalidateSize());
}

function addPublishedEntry(entry) {
  const list = byId('public-list');
  const item = document.createElement('li');
  const head = document.createElement('div');
  const title = document.createElement('h3');
  const status = document.createElement('p');
  const summary = document.createElement('p');
  const details = document.createElement('p');
  const tone = entry.status_key === 'received' ? 'received' : entry.status_key === 'resolved' ? 'resolved' : 'reviewing';
  title.textContent = entry.title;
  head.className = 'public-entry-head';
  status.className = 'status-line ' + tone;
  status.textContent = entry.status;
  summary.textContent = entry.summary;
  details.className = 'hint';
  const category = categories.has(entry.category) ? entry.category : 'Otros';
  details.textContent = [category, entry.area?.label, new Date(entry.published_on + 'T12:00:00').toLocaleDateString('es-AR')].filter(Boolean).join(' · ');
  details.prepend(categoryIcon(category, tone));
  head.append(title, status);
  item.append(head, summary, details);
  const link = document.createElement('a');
  link.href = entry.url;
  link.className = 'view-request';
  link.append('Ver pedido', uiIcon('arrow'));
  item.append(link);
  list.append(item);

  if (!entry.area || !publicMap) return;
  const key = entry.area.exact ? entry.area.point.join(',') : entry.area.label;
  let area = mapAreas.get(key);
  if (!area) {
    const popup = document.createElement('div');
    const heading = document.createElement('strong');
    const items = document.createElement('ul');
    heading.textContent = entry.area.label;
    popup.append(heading, items);
    area = { items, popup, symbols: new Map(), count: 0 };
    mapAreas.set(key, area);
  }
  area.count++;
  if (!area.symbols.has(category)) area.symbols.set(category, tone);
  const symbols = document.createElement('div');
  symbols.className = 'area-symbols';
  for (const [name, color] of [...area.symbols].slice(0, 3)) symbols.append(categoryIcon(name, color));
  if (area.count > 1) {
    const count = document.createElement('b');
    count.textContent = area.count;
    symbols.append(count);
  }
  const width = Math.min(3, area.symbols.size) * 27 + 6;
  const icon = L.divIcon({ className: 'area-marker', html: symbols, iconSize: [width, 33] });
  const label = entry.area.label + ' · ' + [...area.symbols.keys()].join(', ') + ' (' + area.count + ')';
  if (!area.marker) {
    area.marker = L.marker(entry.area.point, { icon, title: label }).bindPopup(area.popup).addTo(publicMarkers);
  } else {
    area.marker.options.title = label;
    area.marker.setIcon(icon);
  }
  const element = area.marker.getElement();
  if (element) {
    element.title = label;
    element.setAttribute('aria-label', label);
  }
  const summaryRow = document.createElement('li');
  const popupTitle = document.createElement('strong');
  popupTitle.textContent = entry.title;
  const popupDetail = document.createElement('p');
  popupDetail.textContent = category + ' · ' + entry.status + ' · ' + entry.summary;
  summaryRow.append(categoryIcon(category, tone), popupTitle, popupDetail, link.cloneNode(true));
  area.items.append(summaryRow);
  const focus = document.createElement('button');
  focus.type = 'button';
  focus.className = 'locate-public';
  focus.append(uiIcon('map'), 'Ver en mapa');
  focus.addEventListener('click', () => {
    if (!byId('task-panel').hidden) chooseMode('published');
    publicMap.panTo(area.marker.getLatLng(), { animate: false });
    area.marker.openPopup();
    focusMap();
  });
  item.append(focus);
}

async function loadPublished() {
  if (loadingPublic) return;
  const revision = publicRevision;
  const state = byId('map-status');
  const more = byId('more-public');
  loadingPublic = true;
  more.disabled = true;
  state.textContent = 'Cargando reclamos…';
  try {
    const filters = new URLSearchParams({ page: pageNumber + 1 });
    if (publicFilter) filters.set('status', publicFilter);
    const payload = await request('/published?' + filters);
    if (revision !== publicRevision) return;
    pageNumber++;
    payload.entries.forEach(addPublishedEntry);
    more.textContent = 'Ver más reclamos';
    more.hidden = !payload.has_more;
    state.textContent = byId('public-list').children.length ? ''
      : publicFilter ? 'No hay reclamos publicados con ese estado.'
        : 'Todavía no hay reclamos publicados. Los reclamos aprobados aparecerán acá y en el mapa.';
    if (publicMap && mapAreas.size) requestAnimationFrame(() => publicMap.invalidateSize());
  } catch (failure) {
    if (revision !== publicRevision) return;
    state.textContent = failure.message;
    more.textContent = 'Volver a intentar';
    more.hidden = false;
  } finally {
    if (revision === publicRevision) {
      loadingPublic = false;
      more.disabled = false;
    }
  }
}

function reloadPublished(status) {
  publicRevision++;
  loadingPublic = false;
  publicFilter = status;
  pageNumber = 0;
  byId('public-list').replaceChildren();
  byId('more-public').hidden = true;
  publicMap?.closePopup();
  publicMarkers?.clearLayers();
  mapAreas.clear();
  mapFilters.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mapStatus === status)));
  loadPublished();
}

for (const filter of mapFilters) {
  filter.addEventListener('click', () => reloadPublished(filter.dataset.mapStatus));
}

byId('more-public').addEventListener('click', loadPublished);
window.addEventListener('pageshow', (event) => {
  if (event.persisted && privateToken) localLogout();
});
if (sharedRequest) {
  byId('published-title').textContent = sharedExact ? 'Ubicación del pedido' : sharedPoint ? 'Zona aproximada' : 'Mapa de Apóstoles';
  document.querySelector('.map-heading .hint').textContent = '¿Viste otro problema? Tocá el mapa para hacer un reclamo.';
  const all = document.createElement('a');
  all.href = '/participa/';
  all.className = 'all-requests';
  all.append(uiIcon('map'), 'Todos los pedidos', uiIcon('arrow'));
  document.querySelector('.map-filters').remove();
  document.querySelector('.map-heading').prepend(all);
  if (sharedPoint) {
    const back = document.createElement('button');
    back.type = 'button';
    back.id = 'return-point';
    back.textContent = sharedExact ? 'Volver al punto' : 'Volver a la zona';
    document.querySelector('.map-location').prepend(back);
  }
}
const controlIcons = {
  '#open-private':'user', '.reclamo-action':'add', '.submission-nav [data-mode="idea"]':'bulb',
  '.utility-nav button':'search', '#published-title':'pin', '#gps':'gps', '#open-pin':'pin',
  '#fit-coverage':'expand', '#remove-pin':'close', '#return-point':'back', '#map-center':'gps',
  '#shared-request .progress span':'clock', '#shared-request .share-art summary':'image',
  '#shared-request .share-art a, #shared-request .pdf':'download', '#shared-request nav a[href*="wa.me"]':'whatsapp',
  '#shared-request nav a[href*="facebook.com"]':'facebook', '#shared-request nav a[href*="twitter.com"]':'x',
  '#copy':'link', '#share':'share', '#new-problem':'add', '#new-idea':'bulb',
};
for (const [selector, name] of Object.entries(controlIcons)) {
  document.querySelectorAll(selector).forEach(control => control.prepend(uiIcon(name)));
}
byId('reception').hidden = false;
chooseMode(modeFromHash(), false, true);
