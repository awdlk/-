// 三类测试在独立进程运行，避免随机数、DOM mock 与网络 mock 相互影响。
const { spawnSync } = require('node:child_process');
const path = require('node:path');
for (const file of [
  'modules.cjs',
  'run.cjs',
  'backend.cjs',
  'model-errors.cjs',
  'client.cjs',
  'launcher.cjs',
  'async.cjs',
]) {
  const result = spawnSync(process.execPath, [path.join(__dirname, file)], {
    stdio: 'inherit',
    windowsHide: true,
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
console.log('v9 全部验证通过（未调用真实付费模型）');
