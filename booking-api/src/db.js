const { Pool, types } = require('pg');

// Return DATE columns as plain text ("2026-12-15") instead of JavaScript Date
// objects, so time zones can never shift the booking day.
types.setTypeParser(1082, (value) => value);

function createPool(databaseUrl) {
  return new Pool({ connectionString: databaseUrl, max: 10 });
}

module.exports = { createPool };
