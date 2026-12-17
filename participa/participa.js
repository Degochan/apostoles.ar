'use strict';

const api = ['localhost', '127.0.0.1'].includes(location.hostname)
  ? 'http://127.0.0.1:8187/api/citizen-intake'
  : 'https://gestion.lafragata.net/api/citizen-intake';

const byId = (id) => document.getElementById(id);
const send = byId('send');
const lookup = byId('lookup');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const result = byId('result');
const message = byId('message');
const publicUpdate = byId('public-update');
const error = byId('error');
const receipt = byId('receipt');
const checkReceipt = byId('check-receipt');
const gps = byId('gps');
const gpsStatus = byId('gps-status');
const removeGps = byId('remove-gps');
const reference = byId('reference');
const latitude = byId('latitude');
const longitude = byId('longitude');
const manualPoint = byId('manual-point');

function clearFeedback() {
  result.hidden = true;
  error.hidden = true;
  error.textContent = '';
  if (publicUpdate) {
    publicUpdate.hidden = true;
    byId('public-update-text').textContent = '';
  }
}

function chooseMode(mode) {
  clearFeedback();
  const problem = mode === 'problem';
  const consult = mode === 'lookup';
  send.hidden = consult;
  lookup.hidden = !consult;
  modeButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
  if (consult) return;

  send.elements.type.value = mode;
  byId('send-title').textContent = problem ? 'Reportar un problema' : 'Proponer una idea';
  for (const [id, visible] of [['category-fields', problem], ['location-fields', problem], ['idea-fields', !problem]]) {
    byId(id).disabled = !visible;
    byId(id).hidden = !visible;
  }
}

modeButtons.forEach((button) => button.addEventListener('click', () => chooseMode(button.dataset.mode)));

function syncCoordinates() {
  reference.required = !(latitude.value && longitude.value);
  latitude.required = Boolean(longitude.value);
  longitude.required = Boolean(latitude.value);
  removeGps.hidden = !(latitude.value || longitude.value);
}

for (const field of [latitude, longitude]) {
  field.addEventListener('input', () => {
    gpsStatus.textContent = '';
    syncCoordinates();
  });
  field.addEventListener('invalid', () => { manualPoint.open = true; });
}

gps.addEventListener('click', () => {
  if (!navigator.geolocation) {
    gpsStatus.textContent = 'Usá una referencia escrita o ingresá las coordenadas.';
    return;
  }

  gps.disabled = true;
  gpsStatus.textContent = 'Buscando ubicación…';
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    latitude.value = coords.latitude.toFixed(6);
    longitude.value = coords.longitude.toFixed(6);
    syncCoordinates();
    gpsStatus.textContent = 'Ubicación GPS agregada.';
    gps.disabled = false;
  }, () => {
    gpsStatus.textContent = 'No pudimos obtener el GPS. Podés usar una referencia escrita.';
    gps.disabled = false;
  }, { timeout: 10000 });
});

removeGps.addEventListener('click', () => {
  latitude.value = '';
  longitude.value = '';
  gpsStatus.textContent = 'Coordenadas quitadas.';
  syncCoordinates();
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
    if (compressed && (scale < 1 || compressed.size < photo.size)) {
      return new File([compressed], 'foto.jpg', { type: 'image/jpeg' });
    }
  } catch {
    // The server also validates originals on browsers without image conversion.
  }
  return photo;
}

async function post(path, body) {
  let response;
  try {
    response = await fetch(api + path, {
      method: 'POST', body, credentials: 'omit',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error(path === '/lookup' ? 'No hay conexión con Gestión. Volvé a intentar.'
      : 'No pudimos confirmar la recepción. Si el envío se completó, podría haber quedado registrado.');
  }

  if (response.status === 404 && path === '/lookup') throw new Error('No encontramos ese código. Revisalo e intentá de nuevo.');
  if (response.status === 429) throw new Error('Hubo varios intentos seguidos. Esperá unos minutos y volvé a intentar.');
  if (response.status === 413) throw new Error('Los adjuntos superan el tamaño admitido.');
  if (response.status === 422) {
    const { errors = {} } = await response.json();
    const fields = {
      photo: 'Elegí una foto válida en JPG, PNG o WebP de hasta 4 MB.',
      pdf: 'Elegí un PDF válido de hasta 5 MB.',
      latitude: 'Revisá las dos coordenadas.',
      longitude: 'Revisá las dos coordenadas.',
      reference: 'Escribí una referencia o agregá las dos coordenadas.',
      code: 'El código debe tener 32 caracteres (números y letras de A a F).',
    };
    throw new Error(fields[Object.keys(errors)[0]] || 'Revisá los datos del formulario y volvé a intentar.');
  }
  if (!response.ok) throw new Error('Gestión no está disponible en este momento. Volvé a intentar más tarde.');
  return response.json();
}

function handle(form, pending, submit) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    if (button.disabled) return;
    const label = button.textContent;
    const options = [...modeButtons, button];
    button.textContent = pending;
    options.forEach((control) => { control.disabled = true; });
    clearFeedback();
    try {
      await submit(new FormData(form));
      result.hidden = false;
    } catch (failure) {
      error.hidden = false;
      error.textContent = failure.message;
    } finally {
      options.forEach((control) => { control.disabled = false; });
      button.textContent = label;
    }
  });
}

handle(send, 'Enviando…', async (data) => {
  const photo = data.get('photo');
  if (photo.size) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type)) {
      throw new Error('Elegí una foto en JPG, PNG o WebP.');
    }
    const image = await compressPhoto(photo);
    if (image.size > 4 * 1024 * 1024) throw new Error('La foto reducida supera los 4 MB. Elegí una más liviana.');
    data.set('photo', image);
  } else {
    data.delete('photo');
  }
  const pdf = data.get('pdf');
  if (pdf.size > 5 * 1024 * 1024) throw new Error('El PDF supera los 5 MB.');
  if (!pdf.size) data.delete('pdf');

  const { code } = await post('/submissions', data);
  const mode = send.elements.type.value;
  send.reset();
  chooseMode(mode);
  syncCoordinates();
  manualPoint.open = false;
  gpsStatus.textContent = '';
  message.textContent = 'Recibimos tu envío. Guardá este código para consultar el estado.';
  receipt.textContent = code;
  receipt.hidden = false;
  checkReceipt.hidden = false;
});

handle(lookup, 'Consultando…', async (data) => {
  data.set('code', data.get('code').trim());
  const { status, days_elapsed: days, public_update: update } = await post('/lookup', data);
  if (publicUpdate && update) {
    byId('public-update-text').textContent = update;
    publicUpdate.hidden = false;
  }
  message.textContent = status + ' · ' + days + (days === 1 ? ' día transcurrido' : ' días transcurridos');
  receipt.hidden = true;
  checkReceipt.hidden = true;
});

checkReceipt.addEventListener('click', () => {
  chooseMode('lookup');
  byId('code').value = receipt.textContent;
  lookup.requestSubmit();
  byId('code').focus();
});

byId('reception').hidden = false;
