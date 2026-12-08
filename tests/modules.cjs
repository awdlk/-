const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { sourceFiles } = require('../source-files.cjs');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const tags = [...html.matchAll(/<script\b[^>]*src="[^"]+"[^>]*><\/script>/g)].map(
  (match) => match[0],
);
assert.deepEqual(tags, ['<script type="module" src="js/main.js"></script>']);

const main = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
assert.match(main, /import \{ characters \} from '\.\/npc\/characters\.js';/);
assert.match(main, /export const ready = startGame\(\)/);

const characterModule = fs.readFileSync(path.join(root, 'js/npc/characters.js'), 'utf8');
assert.match(characterModule, /import '\.\/characters-data\.js';/);
assert.match(characterModule, /export const characters = book\.CHARACTERS/);

const files = sourceFiles(root);
assert.equal(files.at(0), 'js/npc/characters-data.js');
assert.equal(files.at(-1), 'js/ui.js');
assert.equal(new Set(files).size, files.length);
for (const file of files) assert.equal(fs.existsSync(path.join(root, file)), true, file);

console.log('MODULE PASS: 单一 ESM 入口、人物书命名导出、统一过渡脚本清单');
