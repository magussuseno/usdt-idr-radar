'use strict';
const { orderbookSources } = require('../lib/sources');

module.exports = async (req, res) => {
  const sources = await orderbookSources();
  // Cache CDN singkat: banyak pengunjung tidak menambah beban ke bursa.
  res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=10');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).send(JSON.stringify({ fetchedAt: Date.now(), sources }));
};
