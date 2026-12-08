const { runCase } = require('./harness.cjs');
Promise.resolve(
  runCase('async', {
    ui: true,
    globals: { AbortController, AbortSignal, setTimeout, clearTimeout },
  }),
).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
