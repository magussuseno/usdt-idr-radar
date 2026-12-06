'use strict';
const { triv } = require('../lib/sources');

module.exports = async (req, res) => {
  const s = await triv();
  res.setHeader('Cache-Control', 'public, s-maxage=10, stale-while-revalidate=20');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).send(JSON.stringify({ fetchedAt: Date.now(), sources: [s] }));
};
