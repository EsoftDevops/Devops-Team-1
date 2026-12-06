const crypto = require('crypto');

// Letters and digits that are hard to confuse when read aloud or typed
// (no 0/O, no 1/I/L).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// Creates a booking reference like "BK-7F3K9Q".
function generateReference() {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }
  return `BK-${code}`;
}

const REFERENCE_PATTERN = /^BK-[A-HJKMNP-Z2-9]{6}$/;

function isValidReference(value) {
  return typeof value === 'string' && REFERENCE_PATTERN.test(value);
}

module.exports = { generateReference, isValidReference };
