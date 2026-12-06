'use strict';
/**
 * Pengambil harga USDT/IDR dari sumber publik.
 * ATURAN: tidak pernah membuat/mensimulasikan angka. Jika sumber gagal,
 * hasilnya { status: 'error', error, errorAt } tanpa harga.
 */
const WebSocket = require('ws');

const UA = 'Mozilla/5.0 (compatible; usdt-idr-radar/1.0; +https://github.com/magussuseno/usdt-idr-radar)';

const META = {
  indodax: { id: 'indodax', name: 'Indodax', kind: 'orderbook', site: 'https://indodax.com/market/USDTIDR' },
  tokocrypto: { id: 'tokocrypto', name: 'Tokocrypto', kind: 'orderbook', site: 'https://www.tokocrypto.com/id/trade/USDT_IDR' },
  bittime: { id: 'bittime', name: 'Bittime', kind: 'orderbook', site: 'https://www.bittime.com/trade/usdt-idr' },
  triv: { id: 'triv', name: 'Triv', kind: 'broker', site: 'https://triv.co.id/id/home/liverate/tetherusd' },
};

const SOURCE_URL = {
  indodax: 'https://indodax.com/api/ticker/usdtidr',
  tokocrypto: 'https://www.tokocrypto.site/api/v3/ticker/24hr?symbol=USDTIDR',
  bittime: 'https://openapi.bittime.com/api/v1/ticker/24hr?symbol=USDTIDR',
  triv: 'wss://ws.triv.co.id/cable (LiverateChannel)',
};

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

// Harga USDT/IDR yang masuk akal (cegah data rusak). Di luar rentang = dianggap galat.
function sane(p) { return typeof p === 'number' && p > 5000 && p < 100000; }

function ok(id, d) {
  const { bid, ask, last } = d;
  if (!sane(bid) || !sane(ask)) throw new Error('Data harga tidak valid dari sumber');
  if (last !== null && last !== undefined && !sane(last)) d.last = null;
  return Object.assign({}, META[id], { status: 'ok', sourceUrl: SOURCE_URL[id], fetchedAt: Date.now() }, d);
}

function fail(id, e) {
  let msg = (e && e.name === 'AbortError') ? 'Waktu habis (timeout)' : String((e && e.message) || e || 'Galat tidak dikenal');
  if (msg.length > 120) msg = msg.slice(0, 117) + '...';
  return Object.assign({}, META[id], { status: 'error', sourceUrl: SOURCE_URL[id], error: msg, errorAt: Date.now() });
}

async function getJson(url, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': UA, accept: 'application/json' }, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function indodax() {
  const t0 = Date.now();
  const j = await getJson(SOURCE_URL.indodax, 6000);
  const k = j && j.ticker;
  if (!k) throw new Error('Format respons tidak dikenal');
  // Indodax: "buy" = bid tertinggi, "sell" = ask terendah
  return ok('indodax', {
    bid: num(k.buy), ask: num(k.sell), last: num(k.last),
    sourceTime: k.server_time ? k.server_time * 1000 : null,
    latencyMs: Date.now() - t0,
  });
}

async function tokocrypto() {
  const t0 = Date.now();
  const k = await getJson(SOURCE_URL.tokocrypto, 6000);
  if (!k || !k.symbol) throw new Error('Format respons tidak dikenal');
  return ok('tokocrypto', {
    bid: num(k.bidPrice), ask: num(k.askPrice), last: num(k.lastPrice),
    bidQty: num(k.bidQty), askQty: num(k.askQty),
    sourceTime: num(k.closeTime),
    latencyMs: Date.now() - t0,
  });
}

async function bittime() {
  const t0 = Date.now();
  let k = await getJson(SOURCE_URL.bittime, 6000);
  if (Array.isArray(k)) k = k[0];
  if (!k || !k.symbol) throw new Error('Format respons tidak dikenal');
  return ok('bittime', {
    bid: num(k.bidPrice), ask: num(k.askPrice), last: num(k.lastPrice),
    latencyMs: Date.now() - t0,
  });
}

/**
 * Triv adalah broker (harga beli/jual instan), bukan order book. Harga live
 * dikirim lewat WebSocket publik yang dipakai halaman liverate mereka
 * (ActionCable, kunci publik ada di HTML halaman).
 *  - "buy"  = harga yang Anda bayar saat membeli  -> ask
 *  - "sell" = harga yang Anda terima saat menjual -> bid
 */
async function triv(timeoutMs = 18000) {
  const t0 = Date.now();
  // Kunci publik dari halaman; bisa berubah, jadi dibaca ulang bila perlu.
  let key = 'a830d1f85d8c47dfbd21b3935fd10e16';
  try {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch('https://triv.co.id/en/home/liverate', { signal: ctl.signal, headers: { 'user-agent': 'Mozilla/5.0' } });
    clearTimeout(to);
    if (r.ok) {
      const m = (await r.text()).match(/ws\.triv\.co\.id\/cable\?key=([a-f0-9]{16,64})/);
      if (m) key = m[1];
    }
  } catch (_) { /* pakai kunci terakhir yang diketahui */ }

  return new Promise((resolve) => {
    let done = false, buy = null, sell = null, ws;
    const finish = (res) => { if (done) return; done = true; clearTimeout(timer); try { ws && ws.terminate(); } catch (_) {} resolve(res); };
    const timer = setTimeout(() => finish(fail('triv', new Error('Tidak ada data live dari Triv dalam ' + Math.round(timeoutMs / 1000) + ' dtk'))), timeoutMs);
    const check = () => {
      if (buy !== null && sell !== null) {
        try { finish(ok('triv', { bid: sell, ask: buy, last: null, latencyMs: Date.now() - t0 })); }
        catch (e) { finish(fail('triv', e)); }
      }
    };
    try {
      ws = new WebSocket('wss://ws.triv.co.id/cable?key=' + key, ['actioncable-v1-json'], {
        headers: { Origin: 'https://triv.co.id', 'User-Agent': 'Mozilla/5.0' }, handshakeTimeout: 8000,
      });
    } catch (e) { return finish(fail('triv', e)); }
    ws.on('open', () => {
      for (const channel of ['LiverateChannel', 'GlobalMarketChannel']) {
        ws.send(JSON.stringify({ command: 'subscribe', identifier: JSON.stringify({ channel }) }));
      }
    });
    ws.on('message', (raw) => {
      let j; try { j = JSON.parse(raw.toString()); } catch (_) { return; }
      const m = j && j.message;
      if (!m) return;
      if (Array.isArray(m.data)) {
        const u = m.data.find((x) => x && x.symbol === 'USDT');
        if (u) { buy = num(u.buy); sell = num(u.sell); check(); }
      } else if (m.result && m.result.cell) {
        if (m.result.cell === 'USDT-buy') { buy = num(m.result.value); check(); }
        if (m.result.cell === 'USDT-sell') { sell = num(m.result.value); check(); }
      }
    });
    ws.on('unexpected-response', (_q, r) => finish(fail('triv', new Error('Ditolak Triv (HTTP ' + r.statusCode + ')'))));
    ws.on('error', (e) => finish(fail('triv', e)));
    ws.on('close', () => finish(fail('triv', new Error('Koneksi Triv terputus'))));
  });
}

async function safe(id, fn) {
  try { return await fn(); } catch (e) { return fail(id, e); }
}

async function orderbookSources() {
  return Promise.all([
    safe('indodax', indodax),
    safe('tokocrypto', tokocrypto),
    safe('bittime', bittime),
  ]);
}

module.exports = { META, orderbookSources, triv: () => safe('triv', triv), indodax, tokocrypto, bittime };
