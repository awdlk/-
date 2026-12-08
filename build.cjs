const fs = require('node:fs');
const path = require('node:path');
const { sourceFiles } = require('./source-files.cjs');
const root = __dirname;
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(
  /<link\s+rel="stylesheet"\s+href="styles.css"\s*\/?\s*>/,
  () => '\n<style>\n' + fs.readFileSync(path.join(root, 'styles.css'), 'utf8') + '\n</style>',
);
const bundledScripts = sourceFiles(root)
  .map((file) => {
    const absolute = path.resolve(root, file);
    if (!absolute.startsWith(path.join(root, 'js') + path.sep)) throw new Error('非法脚本路径');
    return (
      '\n<!-- ' + file + ' -->\n<script>\n' + fs.readFileSync(absolute, 'utf8') + '\n</script>'
    );
  })
  .join('');
html = html.replace(
  /<script\s+type="module"\s+src="js\/main\.js"\s*>\s*<\/script>/,
  bundledScripts,
);
fs.writeFileSync(path.join(root, 'standalone.html'), html, 'utf8');
console.log('已生成 standalone.html');
