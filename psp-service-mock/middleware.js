// json-server would treat POST as a create: return the static terminal list instead.
// Ids are 8 characters and descriptions at most 50, as required by the CI spec.
const terminals = [
  { id: 'POS00001', description: 'POS Sportello 01 - Principale', status: 'AVAILABLE' },
  { id: 'POS00002', description: 'POS Sportello 02 - Backup', status: 'UNAVAILABLE', statusCode: 'S0002' },
  { id: 'POS00003', description: 'POS Sportello 03', status: 'MAINTENANCE', statusCode: 'S0003' },
];

module.exports = (req, res, next) =>
  req.method === 'POST' && req.path === '/pos/terminals' ? res.json({ terminals }) : next();
