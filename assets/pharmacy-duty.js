'use strict';

// Public municipal information; no personal data, cookie, storage, or API key.
(function () {
  const ENDPOINT = 'https://gestion.apostoles.ar/api/public/pharmacy-duty';
  const tz = 'America/Argentina/Cordoba';
  const formatter = new Intl.DateTimeFormat('es-AR', {
    timeZone: tz, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const root = document.getElementById('farmacia-de-turno');
  if (!root) return;
  const byId = id => document.getElementById(id);
  const details = byId('pharmacy-details');
  const status = byId('pharmacy-status');
  let pending = false, timer, validUntil = 0;

  function safeText(value) {
    return typeof value === 'string' && value.trim().length > 0 && value.length <= 260 && !/[\u0000-\u001f\u007f]/.test(value);
  }

  function safeUrl(value, host, path) {
    if (typeof value !== 'string' || value.length > 2000) return null;
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.hostname !== host || url.username || url.password || url.port || !path.test(url.pathname)) return null;
      return url.href;
    } catch { return null; }
  }

  function currentDuty(data, now) {
    if (!data || data.available !== true) return null;
    const p = data.pharmacy;
    const from = Date.parse(data.valid_from), until = Date.parse(data.valid_until);
    if (!Number.isFinite(from) || !Number.isFinite(until) || until - from !== 86400000 || now < from || now >= until || !p) return null;
    if (!safeText(p.name) || !safeText(p.address) || typeof p.phone !== 'string' || !/^[0-9() +.\-]{6,40}$/.test(p.phone)) return null;
    const map = safeUrl(p.map_url, 'www.google.com', /^\/maps\/search\/$/);
    const whatsapp = safeUrl(p.whatsapp_url, 'wa.me', /^\/549\d{10}$/);
    const digits = p.phone.replace(/\D/g, '');
    if (!map || !whatsapp || digits.length < 6) return null;
    const tel = digits.startsWith('0') ? '+54' + digits.slice(1) : (p.phone.trim().startsWith('+') ? '+' + digits : digits);
    return {name: p.name, address: p.address, phone: p.phone, map, whatsapp, tel, from, until};
  }

  function clearDuty(message) {
    validUntil = 0;
    details.hidden = true;
    status.hidden = false;
    status.textContent = message;
    byId('pharmacy-name').textContent = '';
    byId('pharmacy-address').textContent = '';
    byId('pharmacy-phone').textContent = '';
    byId('pharmacy-hours').textContent = '';
    for (const id of ['pharmacy-map','pharmacy-contact','pharmacy-phone']) byId(id).removeAttribute('href');
  }

  function render(duty) {
    validUntil = duty.until;
    byId('pharmacy-name').textContent = duty.name;
    byId('pharmacy-address').textContent = duty.address;
    byId('pharmacy-hours').textContent = 'Desde el ' + formatter.format(duty.from) + ' hasta el ' + formatter.format(duty.until) + '.';
    const phone = byId('pharmacy-phone');
    phone.textContent = duty.phone;
    phone.href = 'tel:' + duty.tel;
    byId('pharmacy-map').href = duty.map;
    byId('pharmacy-contact').href = duty.whatsapp;
    details.hidden = false;
    status.hidden = true;
  }

  function schedule(ms) {
    clearTimeout(timer);
    timer = setTimeout(refresh, Math.max(1000, Math.min(300000, ms)));
  }
  async function refresh() {
    if (pending) return;
    pending = true;
    if (validUntil && Date.now() >= validUntil) clearDuty('Consultando la nueva guardia…');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(ENDPOINT, {
        method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store',
        headers: {'Accept': 'application/json'}, signal: controller.signal
      });
      if (!response.ok) throw Error('Unavailable');
      const data = await response.json();
      const duty = currentDuty(data, Date.now());
      if (!duty) {
        clearDuty('Todavía no hay una guardia confirmada para este momento. Consultá el calendario municipal o el bot de WhatsApp.');
        schedule(60000);
        return;
      }
      render(duty);
      // Refresh at the exact end of the currently displayed shift, or within five minutes.
      schedule(duty.until - Date.now());
    } catch {
      clearDuty('No pudimos consultar la guardia en este momento. Usá el calendario municipal o WhatsApp.');
      schedule(60000);
    } finally {
      clearTimeout(timeout);
      pending = false;
    }
  }
  // Never display a previous guard while a renewed request is pending after its expiration.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  window.addEventListener('pageshow', () => refresh());
  refresh();
}());
