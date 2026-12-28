'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../assets/pharmacy-duty.js'), 'utf8');

const now = Date.parse('2026-12-27T12:00:00-03:00');
const guard = () => ({
  available: true,
  valid_from: '2026-12-27T08:00:00-03:00',
  valid_until: '2026-12-28T08:00:00-03:00',
  pharmacy: { name: 'Farmacia sintetica de prueba', address: 'Calle de prueba 123',
    phone: '03758 123456', map_url: 'https://www.google.com/maps/search/?api=1&query=demo',
    whatsapp_url: 'https://wa.me/5493758123456' }
});

function harness(response, initialTime = now) {
  const nodes = new Map(), events = new Map(), timers = new Map(), calls = [];
  let current = initialTime, id = 0;
  const element = key => {
    if (!nodes.has(key)) nodes.set(key, { hidden: true, textContent: '', removeAttribute(k) { delete this[k]; } });
    return nodes.get(key);
  };
  class Clock extends Date { static now() { return current; } }
  const box = {
    Date: Clock, Intl, URL, AbortController,
    document: { hidden: false, getElementById: element, addEventListener: (k, f) => events.set(k, f) },
    window: { addEventListener: (k, f) => events.set(k, f) },
    setTimeout: (f, ms) => { const key = ++id; timers.set(key, { f, ms }); return key; },
    clearTimeout: key => timers.delete(key),
    fetch: async (url, options) => {
      calls.push({ url, options });
      const data = typeof response === 'function' ? response() : response;
      if (data instanceof Error) throw data;
      return { ok: true, json: async () => data };
    }
  };
  vm.runInNewContext(source, box);
  const flush = () => new Promise(resolve => setImmediate(resolve));
  return { element, events, timers, calls, flush, time: value => { current = value; } };
}

test('displays only current public pharmacy details, uses no credentials or browser cache', async () => {
  const h = harness(guard()); await h.flush();
  assert.equal(h.element('pharmacy-name').textContent, guard().pharmacy.name);
  assert.equal(h.element('pharmacy-address').textContent, guard().pharmacy.address);
  assert.equal(h.element('pharmacy-phone').href, 'tel:+543758123456');
  assert.equal(h.element('pharmacy-map').href, guard().pharmacy.map_url);
  assert.equal(h.element('pharmacy-contact').href, guard().pharmacy.whatsapp_url);
  assert.equal(h.element('pharmacy-status').hidden, true);
  assert.equal(h.element('pharmacy-details').hidden, false);
  assert.match(h.element('pharmacy-hours').textContent, /08:00/);
  assert.equal(h.calls[0].url, 'https://gestion.apostoles.ar/api/public/pharmacy-duty');
  assert.equal(h.calls[0].options.method, 'GET');
  assert.equal(h.calls[0].options.credentials, 'omit');
  assert.equal(h.calls[0].options.cache, 'no-store');
});

test('missing calendar, stale date, malicious map or invalid payload does not show pharmacy', async () => {
  for (const datum of [
    {available: false}, {}, {...guard(), valid_until:'2026-12-27T08:00:00-03:00'},
    {...guard(), pharmacy:{...guard().pharmacy, map_url:'javascript:alert(1)'}},
    {...guard(), pharmacy:{...guard().pharmacy, whatsapp_url:'https://evil.example/'}},
    {...guard(), pharmacy:{...guard().pharmacy, name:'\u0001invalid'}},
    new Error('connection failed')
  ]) {
    const h = harness(datum); await h.flush();
    assert.equal(h.element('pharmacy-details').hidden, true);
    assert.equal(h.element('pharmacy-name').textContent, '');
    assert.equal(h.element('pharmacy-map').href, undefined);
    assert.equal(h.element('pharmacy-status').hidden, false);
    assert.equal(h.element('pharmacy-status').textContent, 'Aún no tenemos los datos para hoy.');
    for (const key of ['pharmacy-contact', 'pharmacy-phone']) assert.equal(h.element(key).href, undefined);
  }
});

test('removes expired guard immediately when refreshing, and never perpetuates previous data', async () => {
  const next = {...guard(), valid_from:'2026-12-28T08:00:00-03:00', valid_until:'2026-12-29T08:00:00-03:00',
    pharmacy:{...guard().pharmacy, name:'Siguiente farmacia sintetica'}};
  let data = guard();
  const h = harness(() => data, Date.parse('2026-12-28T07:59:30-03:00'));
  await h.flush();
  assert.equal(h.element('pharmacy-name').textContent, data.pharmacy.name);
  assert.ok([...h.timers.values()].some(t => t.ms === 30000));
  data = next;
  h.time(Date.parse('2026-12-28T08:00:00-03:00'));
  h.events.get('visibilitychange')();
  assert.equal(h.element('pharmacy-details').hidden, true);
  assert.equal(h.element('pharmacy-name').textContent, '');
  await h.flush();
  assert.equal(h.element('pharmacy-name').textContent, next.pharmacy.name);
  assert.equal(h.element('pharmacy-details').hidden, false);
});

test('formats a local number and schedules the last fraction of a second before handover', async () => {
  const data = guard();
  data.pharmacy.phone = '(3758)-123456';
  const h = harness(data, Date.parse(data.valid_until) - 250);
  await h.flush();
  assert.equal(h.element('pharmacy-phone').href, 'tel:+543758123456');
  assert.ok([...h.timers.values()].some(t => t.ms === 250));
});
