const assert = require('node:assert/strict');
let seed = 739391;
const random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
Math.random = random;
