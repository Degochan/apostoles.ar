'use strict';

const api = ['localhost', '127.0.0.1'].includes(location.hostname)
  ? 'http://127.0.0.1:8187/api/citizen-intake'
  : (location.hostname === 'apostoles.ar' ? 'https://gestion.lafragata.net/api/citizen-intake' : '/api/citizen-intake');
const byId = (id) => document.getElementById(id);
const modes = { problem: 'send', published: 'published', lookup: 'lookup', idea: 'idea-send', private: 'private' };
const hashes = { problem: '#reclamo', idea: '#idea', published: '#mapa', lookup: '#consulta', private: '#mis-pedidos' };
const lastReceiptButton = byId('last-receipt');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const center = [-27.914, -55.754];
const mapBounds = [[-28.000, -55.845], [-27.810, -55.655]];
const reference = byId('reference');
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
let pinMap;
let pin;
let publicMap;
let publicMarkers;
const mapAreas = new Map();
let pageNumber = 0;
let selectionRevision = 0;
let photoReader;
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

function modeFromHash() {
  return Object.keys(hashes).find((mode) => hashes[mode] === location.hash) ?? 'problem';
}

function taskMode(mode) {
  return mode === 'published' ? 'problem' : mode;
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
  const panelMode = taskMode(mode);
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
  if (!privateView) {
    showPublicMap();
    if (pageNumber === 0) loadPublished();
  }
  if (mode === 'idea') {
    byId('idea-follow-up').textContent = privateToken
      ? 'Como ingresaste a Mis pedidos, esta idea quedará vinculada a tu celular verificado.'
      : 'Tu idea llega a Gestión. Cuando la envíes, vas a recibir un código para seguirla.';
  }
  if (mode === 'private') {
    if (privateToken) showDashboard();
    else openPrivateAccess();
  }
  if (panelMode === 'problem' && pinMap) requestAnimationFrame(() => pinMap.invalidateSize());
  if (jumpToPanel || focusedPanel) {
    const heading = byId(modes[mode]).querySelector('h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    if (jumpToPanel) heading.scrollIntoView({
      block: matchMedia('(max-width: 47.5rem)').matches ? 'start' : 'nearest',
    });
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
  link.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    chooseMode('problem');
    byId('contenido').focus();
  });
}
document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  byId('contenido').focus();
});
window.addEventListener('hashchange', () => {
  if (location.hash && !Object.values(hashes).includes(location.hash)) return;
  const mode = modeFromHash();
  if (mode !== activeMode) chooseMode(mode, false, true);
});

function createMap(id, zoom) {
  if (!window.L) return null;
  const map = L.map(id, {
    scrollWheelZoom: false, fadeAnimation: false, maxZoom: 18,
    ...(id === 'public-map' ? { maxBounds: mapBounds, maxBoundsViscosity: 1, minZoom: 12 } : { minZoom: 6 }),
  }).setView(center, zoom);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 18,
  }).addTo(map);
  return map;
}

function choosePoint(point, description) {
  selectionRevision++;
  latitude.value = point.lat.toFixed(6);
  longitude.value = point.lng.toFixed(6);
  reference.required = false;
  byId('remove-pin').hidden = false;
  gpsStatus.textContent = description;
  if (pinMap) {
    if (!pin) {
      pin = L.marker(point, { draggable: true, alt: 'Ubicación del problema', title: 'Ubicación del problema' }).addTo(pinMap);
      pin.on('dragend', () => choosePoint(pin.getLatLng(), 'Punto ajustado.'));
    } else {
      pin.setLatLng(point);
    }
  }
}

function openPinMap({ focus = true } = {}) {
  if (!window.L) {
    gpsStatus.textContent = 'El mapa no está disponible. Podés usar el GPS o escribir una referencia.';
    return;
  }
  byId('pin-picker').hidden = false;
  byId('open-pin').setAttribute('aria-expanded', 'true');
  if (!pinMap) {
    pinMap = createMap('pin-map', 15);
    pinMap.on('click', (event) => choosePoint(event.latlng, 'Punto elegido en el mapa.'));
    if (latitude.value && longitude.value) {
      const selected = L.latLng(Number(latitude.value), Number(longitude.value));
      pinMap.panTo(selected);
      choosePoint(selected, gpsStatus.textContent || 'El pin se puede ajustar.');
    }
  }
  pinMap.invalidateSize();
  if (focus) byId('pin-map').focus();
}

byId('open-pin').addEventListener('click', () => {
  if (byId('pin-picker').hidden) {
    openPinMap();
  } else {
    byId('pin-picker').hidden = true;
    byId('open-pin').setAttribute('aria-expanded', 'false');
  }
});
byId('map-center').addEventListener('click', () => choosePoint(pinMap.getCenter(), 'Centro del mapa elegido.'));

byId('gps').addEventListener('click', () => {
  if (!navigator.geolocation) {
    gpsStatus.textContent = 'Podés elegir un punto o escribir una referencia.';
    return;
  }
  const gps = byId('gps');
  const revision = selectionRevision;
  gps.disabled = true;
  gpsStatus.textContent = 'Buscando ubicación…';
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    gps.disabled = false;
    if (revision !== selectionRevision) return;
    choosePoint({ lat: coords.latitude, lng: coords.longitude }, 'Ubicación GPS agregada. Podés ajustar el pin en el mapa.');
    pinMap?.panTo([coords.latitude, coords.longitude]);
  }, () => {
    gps.disabled = false;
    if (revision === selectionRevision) gpsStatus.textContent = 'No pudimos obtener el GPS. Elegí el punto o anotá una referencia.';
  }, { timeout: 10000 });
});

function removePoint() {
  selectionRevision++;
  reference.required = true;
  latitude.value = '';
  longitude.value = '';
  gpsStatus.textContent = '';
  byId('remove-pin').hidden = true;
  pin?.remove();
  pin = undefined;
}

byId('remove-pin').addEventListener('click', removePoint);

const previewUrls = {};
function updatePreview(kind) {
  const input = byId(kind);
  const file = input.files[0];
  if (previewUrls[kind]) {
    URL.revokeObjectURL(previewUrls[kind]);
    delete previewUrls[kind];
  }
  const image = kind === 'photo';
  const node = byId(image ? 'photo-image' : 'pdf-frame');
  node.removeAttribute('src');
  if (!image) {
    byId('pdf-open').removeAttribute('href');
    byId('pdf-details').open = false;
  }
  byId(kind + '-preview').hidden = !file;
  if (!file) return;
  byId(kind + '-name').textContent = file.name + ' · ' + (file.size / (1024 * 1024)).toFixed(1) + ' MB';
  if (image && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    node.src = previewUrls[kind] = URL.createObjectURL(file);
  }
  if (!image && file.type === 'application/pdf') {
    previewUrls[kind] = URL.createObjectURL(file);
    node.src = previewUrls[kind];
    byId('pdf-open').href = previewUrls[kind];
  }
}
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

async function readPhotoLocation() {
  const file = byId('photo').files[0];
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return;

  const revision = selectionRevision;
  if (latitude.value || reference.value.trim() || byId('gps').disabled) return;
  try {
    const exif = await loadPhotoReader();
    const point = await exif.gps(file);
    if (!point || revision !== selectionRevision || byId('photo').files[0] !== file || reference.value.trim() || byId('gps').disabled) return;
    const lat = point.latitude;
    const lng = point.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;

    choosePoint({ lat, lng }, 'Ubicación tomada de la foto.');
    if (window.L) {
      openPinMap({ focus: false });
      pinMap.panTo([lat, lng]);
    }
  } catch {
    // An unavailable reader or a file without supported metadata leaves the normal controls available.
  }
}

for (const kind of ['photo', 'pdf']) {
  byId(kind).addEventListener('change', () => {
    updatePreview(kind);
    if (kind === 'photo') readPhotoLocation();
  });
  byId('remove-' + kind).addEventListener('click', () => {
    byId(kind).value = '';
    updatePreview(kind);
    byId(kind).focus();
  });
}

async function compressPhoto(photo) {
  if (photo.size > 20 * 1024 * 1024) throw new Error('Elegí una foto de hasta 20 MB para reducirla.');
  try {
    const bitmap = await createImageBitmap(photo);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const compressed = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (compressed && compressed.size <= 4 * 1024 * 1024) {
      return new File([compressed], 'foto.jpg', { type: 'image/jpeg' });
    }
  } catch {
    // The server also validates originals on browsers without image conversion.
  }
  return photo;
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
    localLogout();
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
      reference: 'Escribí una referencia o agregá un punto.',
      phone: 'Indicá el celular con los diez dígitos nacionales, incluido el código de área.',
      code: 'Revisá los 32 caracteres del código.',
      otp: 'El código temporal es incorrecto, venció o ya fue usado.',
    };
    throw new Error(fields[Object.keys(payload.errors ?? {})[0]] || 'Revisá los datos e intentá de nuevo.');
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
  if (taskMode(activeMode) === mode) showReceipt();
}

function showReceipt() {
  clearFeedback();
  const { text, code, mode } = lastReceipt;
  if (taskMode(activeMode) === mode) byId(modes[mode]).hidden = true;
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
  const photo = data.get('photo');
  if (photo.size) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type)) throw new Error('Elegí una foto en JPG, PNG o WebP.');
    const image = await compressPhoto(photo);
    if (image.size > 4 * 1024 * 1024) throw new Error('La foto reducida supera los 4 MB. Elegí una más liviana.');
    data.set('photo', image);
  } else {
    data.delete('photo');
  }
  const pdf = data.get('pdf');
  if (pdf.size > 5 * 1024 * 1024) throw new Error('El PDF supera los 5 MB.');
  if (!pdf.size) data.delete('pdf');

  const contact = ['contact_phone', 'contact_email'].map((field) => data.get(field).trim()).filter(Boolean);
  for (const field of ['contact_phone', 'contact_email']) data.delete(field);
  if (contact.length) data.set('contact', contact.join(' · '));
  const { code } = await request('/submissions', data);
  byId('send').reset();
  removePoint();
  updatePreview('photo');
  updatePreview('pdf');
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

function clearPrivateThread() {
  requestId = undefined;
  privateThread.hidden = true;
  byId('thread-messages').replaceChildren();
  byId('request-history').replaceChildren();
  for (const id of ['thread-title', 'request-date', 'request-status', 'request-description', 'request-update', 'request-review']) {
    byId(id).textContent = '';
  }
  byId('idea-message').reset();
}

async function openPrivateAccess() {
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

function localLogout() {
  privateToken = undefined;
  privateProfile = undefined;
  otpChallenge = undefined;
  clearPrivateThread();
  byId('private-list').replaceChildren();
  pendingLinkCode = undefined;
  byId('profile-form').reset();
  byId('otp-verify').reset();
  chooseMode('private');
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
  await showDashboard();
});

function openProfile() {
  const form = byId('profile-form');
  for (const name of ['first_name', 'last_name', 'neighborhood', 'address']) {
    form.elements.namedItem(name).value = privateProfile?.[name] || '';
  }
  privatePanel('profile-form');
}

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

async function openRequest(id, button) {
  const currentToken = privateToken;
  button.disabled = true;
  clearFeedback();
  clearPrivateThread();
  requestId = id;
  try {
    const record = await request('/private/requests/' + id, undefined, true);
    if (currentToken !== privateToken || requestId !== id || byId('private').hidden) return;
    privatePanel(null);
    renderRequest(record);
    byId('close-private').focus();
  } catch (failure) {
    error.hidden = false;
    error.textContent = failure.message;
  } finally {
    button.disabled = false;
  }
}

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
  const payload = await request('/private/requests/' + requestId + '/messages', data, true);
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

function showPublicMap() {
  if (!window.L) {
    byId('map-unavailable').hidden = false;
    return;
  }
  byId('public-map').hidden = false;
  if (!publicMap) {
    publicMap = createMap('public-map', 14);
    publicMarkers = L.layerGroup().addTo(publicMap);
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
  details.textContent = [entry.area?.label, new Date(entry.published_on + 'T12:00:00').toLocaleDateString('es-AR')].filter(Boolean).join(' · ');
  head.append(title, status);
  item.append(head, summary, details);
  list.append(item);

  if (!entry.area || !publicMap) return;
  const key = entry.area.label;
  let area = mapAreas.get(key);
  if (!area) {
    const popup = document.createElement('div');
    const heading = document.createElement('strong');
    const items = document.createElement('ul');
    heading.textContent = key;
    popup.append(heading, items);
    const marker = L.circleMarker(entry.area.point, {
      radius: 10, weight: 3, color: '#fffefa',
      fillColor: { received: '#cc791b', reviewing: '#247d59', resolved: '#254b89' }[tone], fillOpacity: .95,
    }).bindPopup(popup).addTo(publicMarkers);
    area = { items, marker };
    mapAreas.set(key, area);
  }
  const summaryRow = document.createElement('li');
  summaryRow.textContent = entry.title + ' · ' + entry.status;
  area.items.append(summaryRow);
  const focus = document.createElement('button');
  focus.type = 'button';
  focus.className = 'locate-public';
  focus.textContent = 'Ver zona en el mapa';
  focus.addEventListener('click', () => {
    publicMap.panTo(area.marker.getLatLng());
    area.marker.openPopup();
    byId('public-map').scrollIntoView({ block: 'nearest' });
    byId('public-map').focus();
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
byId('reception').hidden = false;
chooseMode(modeFromHash(), false, true);
