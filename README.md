# Radar USDT/IDR

Dashboard sederhana untuk membandingkan harga **USDT/IDR** di **Indodax, Tokocrypto, Bittime, dan Triv** secara langsung, lengkap dengan kalkulator untung-rugi setelah biaya.

**Aturan utama: tidak ada harga simulasi.** Jika satu sumber gagal, bursa itu tampil sebagai "tidak tersedia" beserta jam galatnya (WIB), bukan angka karangan.

Hanya informasi, bukan saran keuangan. Biaya tarik/kirim USDT antarbursa dan waktu transfer tidak dihitung.

## Sumber data (publik, tanpa login / API key)

| Bursa | Endpoint | Catatan |
|---|---|---|
| Indodax | `GET https://indodax.com/api/ticker/usdtidr` | `buy`=bid, `sell`=ask, `last` |
| Tokocrypto | `GET https://www.tokocrypto.site/api/v3/ticker/24hr?symbol=USDTIDR` | bid/ask/last |
| Bittime | `GET https://openapi.bittime.com/api/v1/ticker/24hr?symbol=USDTIDR` | [dokumentasi resmi](https://bittime-docs.github.io/); bid/ask/last |
| Triv | WebSocket publik `wss://ws.triv.co.id/cable` (ActionCable, channel `LiverateChannel`) | Triv tidak punya API publik. Ini feed yang sama yang dipakai halaman [liverate Triv](https://triv.co.id/en/home/liverate). `buy`=harga beli (ask), `sell`=harga jual (bid). Broker harga instan, bukan order book, jadi tidak ada "last". |

## Cara kerja

- `api/prices.js` mengambil Indodax + Tokocrypto + Bittime paralel (timeout 6 dtk). Cache CDN 5 dtk.
- `api/triv.js` membuka WebSocket Triv sebentar (biasanya 3-12 dtk sampai harga USDT datang), cache CDN 10 dtk. Dipisah supaya bursa lain tampil instan.
- `public/index.html` satu halaman statis tanpa framework; polling tiap ±10 dtk, jeda saat tab disembunyikan.
- Fungsi dijalankan di region `sin1` (Singapura).
- Data lebih tua dari 45 dtk (Triv 90 dtk) dianggap tidak tersedia.

## Biaya default kalkulator (taker, pasar IDR, bisa diedit)

| Bursa | Beli | Jual | Sumber |
|---|---|---|---|
| Indodax | 0,2111% | 0,4211% | Blog Indodax 25 Nov 2026 (biaya bursa ICEx) + tabel Coin Edition 1 Des 2026 |
| Tokocrypto | 0,2222% | 0,4322% | Pusat bantuan Tokocrypto (update 18 Jun 2026) |
| Bittime | 0,21% | 0,42% | Pusat bantuan Bittime (update 19 Nov 2026) |
| Triv | 0% | 0,21% | Triv Spot gratis (ada spread) + PPh final 0,21% saat jual; perkiraan |

Sudah termasuk PPh final 0,21% (PMK 50/2025) saat jual dan biaya bursa. Level VIP/promo bisa berbeda. Cek ulang di aplikasi masing-masing.

## Jalankan lokal

```bash
npm install
npm run dev     # http://localhost:3111
npm test        # cetak harga asli dari tiap sumber
```

Deploy: `vercel --prod` (hobby/gratis cukup).
