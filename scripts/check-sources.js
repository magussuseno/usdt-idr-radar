// Uji cepat: ambil harga asli dari tiap sumber dan cetak.
const s = require('../lib/sources');
(async () => {
  const [a, t] = await Promise.all([s.orderbookSources(), s.triv()]);
  for (const x of [...a, t]) console.log(x.name.padEnd(11), x.status, x.status === 'ok' ? `bid=${x.bid} ask=${x.ask} last=${x.last} (${x.latencyMs}ms)` : x.error);
})();
