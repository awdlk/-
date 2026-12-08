// 双击启动器时运行：复用同一项目的服务，或启动隐藏的后台进程，再打开游戏。
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { loadConfig } = require('./config.cjs');
const { serverIdentity } = require('./server.cjs');
const { backendVersion, readControl } = require('./local-control.cjs');

async function probeBackend(url, root, fetchImpl = globalThis.fetch) {
  let response;
  try {
    response = await fetchImpl(url + '/api/status', { signal: AbortSignal.timeout(1500) });
  } catch (_) {
    return null;
  }
  let status;
  try {
    status = await response.json();
  } catch (_) {}
  const identity = serverIdentity(root);
  if (!response.ok || status?.service !== identity.service || status?.project !== identity.project)
    throw Error(
      '配置的端口已被其他程序或旧版游戏服务占用。请关闭原服务，或修改 .env 中的 PORT 后重试。',
    );
  return status.connected === true ? status : null;
}

function startBackgroundServer(root) {
  const cache = path.join(root, 'backend', '.cache');
  fs.mkdirSync(cache, { recursive: true });
  const log = fs.openSync(path.join(cache, 'server.log'), 'a');
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(process.execPath, [path.join(root, 'backend', 'server.cjs')], {
        cwd: root,
        detached: true,
        windowsHide: true,
        stdio: ['ignore', log, log],
      });
    } catch (error) {
      fs.closeSync(log);
      return reject(error);
    }
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
    fs.closeSync(log);
  });
}

async function ensureBackend(options = {}) {
  const root = options.root || path.resolve(__dirname, '..');
  const config = options.config || loadConfig(root);
  const url = 'http://127.0.0.1:' + config.port;
  const probe = () => probeBackend(url, root, options.fetch);
  const existing = await probe();
  const expectedVersion = backendVersion();
  const wait = options.delay || delay;
  if (existing) {
    if (!options.restart && existing.backendVersion === expectedVersion)
      return { url, reused: true, configured: existing.configured };
    const control = readControl(root, config.port, existing);
    if (!control)
      throw Error(
        '当前服务需要重启，但不是此启动器可认证的实例。请关闭此前运行 node backend/server.cjs 的终端，或更换 .env 中的 PORT 后重新启动；启动器不会终止未知进程。',
      );
    const response = await (options.fetch || globalThis.fetch)(url + '/api/local-stop', {
      method: 'POST',
      headers: {
        'X-Local-Control-Token': control.token,
        'X-Local-Control-Instance': control.instance,
      },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok || (await response.json()).stopping !== true)
      throw Error('本项目服务拒绝重启，请关闭原服务后重试。');
    let stopped = false;
    for (let attempt = 0; attempt < 30; attempt++) {
      await wait(250);
      if (!(await probe())) {
        stopped = true;
        break;
      }
    }
    if (!stopped) throw Error('旧服务尚未退出，请稍后重新启动。');
  }
  await (options.start || startBackgroundServer)(root);
  for (let attempt = 0; attempt < 30; attempt++) {
    await wait(250);
    const status = await probe();
    if (status) {
      if (status.backendVersion !== expectedVersion)
        throw Error('启动的服务版本仍与代码不一致，请确认没有其他旧启动器正在运行。');
      return { url, reused: false, configured: status.configured, restarted: !!existing };
    }
  }
  throw Error(
    '本地服务未能启动。请查看 backend/.cache/server.log，或运行 node backend/server.cjs 查看原因。',
  );
}

function openGame(url) {
  // URL 只能由本机地址和端口组成，不将配置内容拼成 shell 命令。
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw Error('游戏地址无效');
  return new Promise((resolve, reject) => {
    const child = spawn(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-WindowStyle',
        'Hidden',
        '-Command',
        "Start-Process -FilePath '" + url + "'",
      ],
      { windowsHide: true, stdio: 'ignore' },
    );
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0 ? resolve() : reject(Error('浏览器未能打开，请访问 ' + url)),
    );
  });
}

if (require.main === module) {
  ensureBackend({ restart: process.argv.includes('--restart') })
    .then(async (result) => {
      console.log((result.reused ? '已连接运行中的服务：' : '已启动本地服务：') + result.url);
      console.log(
        result.configured ? '已读取模型配置。' : '模型配置尚未填完整，暂时使用本地规则。',
      );
      if (!process.argv.includes('--no-browser')) await openGame(result.url);
    })
    .catch((error) => {
      console.error(
        error.code === 'ERR_INVALID_URL' ? '.env 中的 LLM_BASE_URL 格式无效。' : error.message,
      );
      process.exitCode = 1;
    });
}
module.exports = { probeBackend, ensureBackend, openGame };
