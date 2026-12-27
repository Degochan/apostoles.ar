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
  if (location.hash && !Object.values(hashes).includes(location.hash)) return;
  const mode = modeFromHash();
  if (mode !== activeMode) chooseMode(mode, false, true);
});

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
  if (!latitude.value) {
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
  gpsStatus.textContent = description;
  showDraftPin(point);
  return true;
}

function keepDraftVisible(point) {
  if (!publicMap) return;
  const map = byId('public-map').getBoundingClientRect();
  const panel = byId('task-panel').getBoundingClientRect();
  const position = publicMap.latLngToContainerPoint(point);
  const visibleRight = panel.left > map.left && panel.left < map.right ? panel.left - map.left : map.width;
  const inset = 22;
  if (position.x < inset || position.x > visibleRight - inset || position.y < inset || position.y > map.height - inset) {
    publicMap.panTo(point, { animate: false });
  }
}

function draftAt(point, description) {
  if (!choosePoint(point, description)) return;
  setPicking(false);
  publicMap?.closePopup();
  chooseMode('problem', true);
  keepDraftVisible(point);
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
  action.textContent = 'Hacer un reclamo';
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
byId('pick-from-form').addEventListener('click', (event) => {
  event.preventDefault();
  startPicking();
});
byId('close-panel').addEventListener('click', () => chooseMode('published', true));
byId('map-center').addEventListener('click', () => offerReclamo(publicMap.getCenter(), true));

byId('gps').addEventListener('click', () => {
  if (!navigator.geolocation) {
    gpsStatus.textContent = 'Podés elegir un punto en el mapa.';
    return;
  }
  const gps = byId('gps');
  const revision = selectionRevision;
  const limit = loadCoverage().catch(() => null);
  gps.disabled = true;
  gpsStatus.textContent = 'Buscando ubicación…';
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    await limit;
    gps.disabled = false;
    if (revision !== selectionRevision || activeMode === 'private') return;
    draftAt({ lat: coords.latitude, lng: coords.longitude }, 'Ubicación GPS agregada.');
  }, () => {
    gps.disabled = false;
    if (revision === selectionRevision) gpsStatus.textContent = 'No pudimos obtener el GPS. Elegí el punto en el mapa.';
  }, { timeout: 10000 });
});

function removePoint(restoreFocus = false) {
  selectionRevision++;
  latitude.value = '';
  longitude.value = '';
  gpsStatus.textContent = '';
  byId('draft-location').hidden = true;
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
let webcamPhoto;
let webcamAttempt = 0;

function selectedPhoto() {
  return webcamPhoto ?? cameraPicker.files[0] ?? photoPicker.files[0];
}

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
    webcamPhoto = new File([blob], 'foto-camara.jpg', { type: 'image/jpeg' });
    photoPicker.value = '';
    cameraPicker.value = '';
    closeWebcam();
    updatePreview('photo');
    byId('remove-photo').focus();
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

function updatePreview(kind) {
  const file = kind === 'photo' ? selectedPhoto() : byId(kind).files[0];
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
  const file = selectedPhoto();
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return;

  const revision = selectionRevision;
  if (latitude.value || byId('gps').disabled) return;
  try {
    const exif = await loadPhotoReader();
    const point = await exif.gps(file);
    if (!point) return;
    await loadCoverage();
    if (revision !== selectionRevision || selectedPhoto() !== file || byId('gps').disabled) return;
    const lat = point.latitude;
    const lng = point.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;

    if (!inCoverage({ lat, lng })) {
      locationMessage('La foto quedó adjunta. Su ubicación está fuera del municipio. Marcá el punto del reclamo en el mapa.');
      return;
    }
    choosePoint({ lat, lng }, 'Ubicación tomada de la foto.');
    keepDraftVisible([lat, lng]);
  } catch {
    // An unavailable reader or a file without supported metadata leaves the normal controls available.
  }
}

for (const input of [photoPicker, cameraPicker]) {
  input.addEventListener('change', () => {
    if (input.files.length) {
      webcamPhoto = undefined;
      closeWebcam();
      const otherPicker = input === photoPicker ? cameraPicker : photoPicker;
      otherPicker.value = '';
    }
    updatePreview('photo');
    readPhotoLocation();
  });
}
byId('remove-photo').addEventListener('click', () => {
  const restoreFocus = webcamPhoto ? webcamOpen : cameraPicker.files.length ? cameraPicker : photoPicker;
  webcamPhoto = undefined;
  photoPicker.value = '';
  cameraPicker.value = '';
  updatePreview('photo');
  restoreFocus.focus();
});
byId('pdf').addEventListener('change', () => updatePreview('pdf'));
byId('remove-pdf').addEventListener('click', () => {
  byId('pdf').value = '';
  updatePreview('pdf');
  byId('pdf').focus();
});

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
      longitude: 'Marcá dónde ocurre el problema en Apóstoles.',
      phone: 'Indicá el celular con los diez dígitos nacionales, incluido el código de área.',
      code: 'Revisá los 32 caracteres del código.',
      otp: 'El código temporal es incorrecto, venció o ya fue usado.',
    };
    const field = Object.keys(payload.errors ?? {})[0];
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
  const photo = selectedPhoto();
  closeWebcam();
  if (photo?.size) {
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
  webcamPhoto = undefined;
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
      scrollWheelZoom: false, fadeAnimation: false, maxZoom: 18, minZoom: 9,
    }).setView(center, matchMedia('(max-width: 47.5rem)').matches ? 13 : 14);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(publicMap);
    publicMarkers = L.layerGroup().addTo(publicMap);
    publicMap.on('contextmenu', (event) => {
      if (activeMode !== 'published') chooseMode('published');
      offerReclamo(event.latlng, true);
    });
    publicMap.on('click', (event) => {
      if (pickingPoint) offerReclamo(event.latlng);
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
  const popupTitle = document.createElement('strong');
  popupTitle.textContent = entry.title;
  const popupDetail = document.createElement('p');
  popupDetail.textContent = entry.status + ' · ' + entry.summary;
  summaryRow.append(popupTitle, popupDetail);
  area.items.append(summaryRow);
  const focus = document.createElement('button');
  focus.type = 'button';
  focus.className = 'locate-public';
  focus.textContent = 'Ver ficha en el mapa';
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
byId('reception').hidden = false;
chooseMode(modeFromHash(), false, true);
