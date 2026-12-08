const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ensureBackend } = require('../backend/launch.cjs');
const { createServer, serverIdentity } = require('../backend/server.cjs');
const { backendVersion, readControl } = require('../backend/local-control.cjs');

async function main() {
  const root = path.resolve(__dirname, '..');
  let running = false,
    starts = 0;
  const options = {
    root,
    config: { port: 8787 },
    fetch: async () => {
      if (!running) throw Error('ECONNREFUSED');
      return {
        ok: true,
        json: async () => ({
          ...serverIdentity(root),
          backendVersion: backendVersion(),
          connected: true,
          configured: true,
        }),
      };
    },
    start: async () => {
      starts++;
      running = true;
    },
    delay: async () => {},
  };
  assert.equal((await ensureBackend(options)).reused, false);
  assert.equal((await ensureBackend(options)).reused, true);
  assert.equal(starts, 1, '再次打开不重复启动后端');
  await assert.rejects(
    ensureBackend({
      ...options,
      fetch: async () => ({ ok: true, json: async () => ({ connected: true }) }),
    }),
    /端口已被/,
  );
  assert.equal(starts, 1, '端口被占用时不启动或终止其他程序');
  await assert.rejects(
    ensureBackend({
      ...options,
      fetch: async () => ({
        ok: true,
        json: async () => ({ ...serverIdentity(root), connected: true }),
      }),
    }),
    /不是此启动器可认证/,
  );
  assert.equal(starts, 1, '旧版无控制凭据的服务必须明确提示，不能静默复用或杀进程');
  await assert.rejects(
    ensureBackend({
      ...options,
      fetch: async () => {
        throw Error('offline');
      },
      start: async () => {},
    }),
    /未能启动/,
  );

  // 用临时配置和真实本地 HTTP 服务验证配置热更新，不读取或调用真实付费模型。
  const cache = path.join(root, 'backend', '.cache');
  fs.mkdirSync(cache, { recursive: true });
  const fixture = fs.mkdtempSync(path.join(cache, 'launcher-test-'));
  const envFile = path.join(fixture, '.env');
  const keys = [
    'LLM_API_KEY',
    'LLM_BASE_URL',
    'LLM_MODEL',
    'LLM_DIALOGUE',
    'LLM_SKILLS',
    'LLM_DECISIONS',
  ];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  for (const key of keys) delete process.env[key];
  fs.writeFileSync(envFile, 'LLM_API_KEY=\nLLM_BASE_URL=\nLLM_MODEL=\n');
  const makeServer = () =>
    createServer({
      root: fixture,
      control: true,
      fetch: () => {
        throw Error('不得调用模型');
      },
    });
  let server = makeServer();
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const url = 'http://127.0.0.1:' + port;
    const status = () => fetch(url + '/api/status').then((response) => response.json());
    assert.equal((await status()).configured, false);
    fs.writeFileSync(
      envFile,
      'LLM_API_KEY=TEST-NOT-REAL\nLLM_BASE_URL=https://model.example/v1\nLLM_MODEL=test\n',
    );
    const configured = await status();
    assert.equal(configured.configured, true);
    assert.ok(!JSON.stringify(configured).includes('TEST-NOT-REAL'));
    assert.equal(configured.backendVersion, backendVersion());
    const control = readControl(fixture, port, configured);
    assert.ok(control);
    assert.ok(!JSON.stringify(configured).includes(control.token), '公开状态不暴露控制令牌');
    assert.equal(readControl(fixture, port, { ...configured, project: 'another-project' }), null);
    assert.equal(readControl(fixture, port, { ...configured, instance: 'another-instance' }), null);
    assert.equal((await fetch(url + '/api/local-stop', { method: 'POST' })).status, 403);
    const authHeaders = {
      'X-Local-Control-Token': control.token,
      'X-Local-Control-Instance': control.instance,
    };
    assert.equal(
      (
        await fetch(url + '/api/local-stop', {
          method: 'POST',
          headers: { ...authHeaders, Origin: url },
        })
      ).status,
      403,
      '即使有令牌也不接受网页关闭服务',
    );
    assert.equal((await fetch(url + '/backend/.cache/control-' + port + '.json')).status, 404);
    const reused = await ensureBackend({
      root: fixture,
      config: { port },
      start: async () => assert.fail('不应重复启动'),
    });
    assert.equal(reused.reused, true);
    assert.equal(reused.url, url);
    fs.writeFileSync(envFile, 'LLM_BASE_URL=invalid\n');
    const invalid = await status();
    assert.match(invalid.configurationError, /配置读取失败/);
    assert.equal(invalid.modelStatus.state, 'failed');
    fs.writeFileSync(envFile, 'LLM_API_KEY=\n');
    assert.equal((await status()).configurationError, '');
    let outdated = true;
    const restartOptions = {
      root: fixture,
      config: { port },
      fetch: async (request, init) => {
        const response = await fetch(request, init);
        if (request.endsWith('/api/status') && outdated) {
          const data = await response.json();
          return { ok: response.ok, json: async () => ({ ...data, backendVersion: 'older-code' }) };
        }
        return response;
      },
      start: async () => {
        outdated = false;
        server = makeServer();
        await new Promise((resolve, reject) => {
          server.once('error', reject);
          server.listen(port, '127.0.0.1', resolve);
        });
      },
    };
    const updated = await ensureBackend(restartOptions);
    assert.equal(updated.restarted, true, '本项目受控旧代码自动重启');
    const updatedStatus = await status();
    assert.notEqual(updatedStatus.instance, configured.instance);
    assert.equal(
      (await fetch(url + '/api/local-stop', { method: 'POST', headers: authHeaders })).status,
      403,
      '旧令牌不可关闭新实例',
    );
    const restarted = await ensureBackend({ ...restartOptions, restart: true });
    assert.equal(restarted.restarted, true, '用户可主动重启同一代码版本');
    assert.notEqual((await status()).instance, updatedStatus.instance);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
    fs.unlinkSync(envFile);
    fs.rmdirSync(path.join(fixture, 'backend', '.cache'));
    fs.rmdirSync(path.join(fixture, 'backend'));
    fs.rmdirSync(fixture);
  }
  console.log(
    'LAUNCHER PASS: 首次启动、重复打开、端口冲突、配置热更新、版本重启、主动重启、私有凭据与实例隔离',
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
