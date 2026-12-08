const fs = require('node:fs');
const path = require('node:path');

function sourceFiles(root = __dirname) {
  const entry = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
  const legacy = [...entry.matchAll(/^\s*'(js\/[^'<>]+\.js)',?\s*$/gm)].map((match) => match[1]);
  if (!legacy.length || legacy.at(-1) !== 'js/ui.js') throw new Error('main.js 脚本清单无效');
  if (new Set(legacy).size !== legacy.length) throw new Error('main.js 脚本清单存在重复项');
  return ['js/npc/characters-data.js', ...legacy];
}

module.exports = { sourceFiles };
