const { runCase, suites } = require('./harness.cjs');
const requested = process.argv.slice(2);
for (const id of requested)
  if (!suites.some((suite) => suite.id === id))
    throw Error('未知测试分组：' + id + '；可选：' + suites.map((suite) => suite.id).join(', '));
const selected = requested.length ? suites.filter((suite) => requested.includes(suite.id)) : suites;
for (const suite of selected) {
  console.log('检查：' + suite.label);
  runCase(suite.id, { ui: !!suite.ui });
}
console.log('全部所选回归检查通过（' + selected.length + ' 组）');
