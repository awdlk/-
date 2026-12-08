const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { sourceFiles } = require('../source-files.cjs');
const root = path.resolve(__dirname, '..');
const files = sourceFiles(root);
const contents = new Map();
const bootstraps = new Map();
function read(file) {
  if (!contents.has(file)) contents.set(file, fs.readFileSync(path.join(root, file), 'utf8'));
  return contents.get(file);
}
const suites = Object.freeze([
  { id: 'core', label: '基础养成' },
  { id: 'spirit-catalog', label: '武魂清单、别名、抽取与存档' },
  { id: 'spirit-catalog-ui', label: '武魂分类、搜索与自选', ui: true },
  { id: 'combat', label: '战斗平衡' },
  { id: 'ecology', label: '地区生态' },
  { id: 'companion-market', label: '同行支援、静默炼化与交易' },
  { id: 'party-support', label: '组队、辅助武魂与社交' },
  { id: 'world-skills', label: '世界成长与魂技生成' },
  { id: 'skill-effects', label: '魂技战斗效果' },
  { id: 'characters', label: '人物书与生命周期' },
  { id: 'refactor', label: '跨系统约束' },
  { id: 'ui', label: '页面交互', ui: true },
]);
function bootstrap(ui) {
  if (!bootstraps.has(ui)) {
    const selected = ui
      ? files
      : files.filter((file) => !file.includes('/views-') && file !== 'js/ui.js');
    const code = [
      read(ui ? 'tests/ui-mock.cjs' : 'tests/random.cjs'),
      ...selected.map(read),
      read('tests/helpers/game.cjs'),
    ].join('\n');
    bootstraps.set(
      ui,
      new vm.Script(code, { filename: ui ? 'game-ui.bootstrap.cjs' : 'game.bootstrap.cjs' }),
    );
  }
  return bootstraps.get(ui);
}
function runCase(id, { ui = false, globals = {}, timeout = 15000 } = {}) {
  if (!/^[a-z0-9-]+$/.test(id)) throw Error('测试名称无效');
  // 复用读取和编译结果；每组仍拥有独立状态、随机数和浏览器 mock。
  const context = vm.createContext({ require, console, ...globals });
  bootstrap(ui).runInContext(context, { timeout });
  return new vm.Script(read('tests/' + id + '.cases.cjs'), {
    filename: id + '.cases.cjs',
  }).runInContext(context, { timeout });
}
module.exports = { runCase, suites };
