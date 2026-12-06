// Uji tampilan galat: server lokal di mana Indodax dan Bittime sengaja gagal (jaringan diblokir).
const realFetch = global.fetch;
global.fetch = (u, o) => /indodax|bittime/.test(String(u)) ? Promise.reject(new Error('fetch failed (diuji sengaja)')) : realFetch(u, o);
process.env.PORT = process.env.PORT || 3112;
require('./dev-server');
