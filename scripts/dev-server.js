// Server lokal sederhana untuk uji: statis dari /public + /api/*
const http = require('http'), fs = require('fs'), path = require('path');
const routes = { '/api/prices': require('../api/prices'), '/api/triv': require('../api/triv') };
http.createServer(async (req, res) => {
  const u = req.url.split('?')[0];
  if (routes[u]) { res.status = (c) => { res.statusCode = c; return res; }; res.send = (b) => res.end(b); return routes[u](req, res); }
  const f = path.join(__dirname, '../public', u === '/' ? 'index.html' : u);
  fs.readFile(f, (e, d) => { if (e) { res.statusCode = 404; return res.end('404'); } res.setHeader('content-type', f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain'); res.end(d); });
}).listen(process.env.PORT || 3111, () => console.log('http://localhost:' + (process.env.PORT || 3111)));
