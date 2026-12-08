const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

async function main() {
  const calls = [];
  const context = vm.createContext({
    AbortSignal,
    location: {
      protocol: 'http:',
      hostname: '127.0.0.1',
      port: '5500',
      origin: 'http://127.0.0.1:5500',
    },
    fetch: async (url, options = {}) => {
      calls.push({ url, options });
      if (url.endsWith('/api/status'))
        return {
          ok: true,
          json: async () => ({
            connected: true,
            configured: true,
            features: { dialogue: true },
          }),
        };
      return { ok: true, json: async () => ({ source: 'model' }) };
    },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/ai/client.js'), 'utf8'), context);
  await vm.runInContext('checkAIConnection()', context);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/status');
  assert.equal(vm.runInContext('AI_CLIENT.baseURL', context), 'http://127.0.0.1:8787');
  assert.equal(vm.runInContext("aiEnabled('dialogue')", context), true);
  assert.match(vm.runInContext('aiModelStatusText()', context), /尚未验证/);
  await vm.runInContext(
    "aiRequest('npc-dialogue', { message: '你好' }, 'client-test-123')",
    context,
  );
  assert.equal(calls[1].url, 'http://127.0.0.1:8787/api/npc-dialogue');
  assert.match(vm.runInContext('aiModelStatusText()', context), /上次模型调用成功/);
  vm.runInContext('AI_CLIENT.features = {dialogue: false, skills: true}', context);
  assert.match(vm.runInContext('aiModelStatusText()', context), /上次模型调用成功/);
  assert.equal(vm.runInContext("aiModelStatusText('dialogue')", context), '本地规则模式');
  vm.runInContext('AI_CLIENT.features = {dialogue: true}', context);
  context.fetch = async () => ({
    ok: true,
    json: async () => ({ source: 'local', fallbackReason: '模型网络访问被权限拦截（EACCES）' }),
  });
  await vm.runInContext("aiRequest('npc-dialogue', {}, 'failed-test-123')", context);
  assert.match(vm.runInContext('aiModelStatusText()', context), /上次模型调用失败/);
  assert.match(vm.runInContext('AI_CLIENT.modelStatus.reason', context), /EACCES/);
  assert.equal(
    vm.runInContext("aiEnabled('dialogue')", context),
    true,
    '实际调用失败后仍允许下一次重试',
  );

  let offlineCalls = 0;
  const offline = vm.createContext({
    AbortSignal,
    location: { protocol: 'file:' },
    fetch: async () => offlineCalls++,
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/ai/client.js'), 'utf8'), offline);
  await vm.runInContext('checkAIConnection()', offline);
  assert.equal(offlineCalls, 0);
  assert.match(vm.runInContext('AI_CLIENT.notice', offline), /离线文件模式/);

  const timers = new Map();
  const listeners = new Map();
  let nextTimer = 0,
    online = false,
    statusCalls = 0,
    postCalls = 0,
    changes = 0;
  const monitorContext = vm.createContext({
    AbortSignal,
    location: {
      protocol: 'http:',
      hostname: '127.0.0.1',
      port: '5500',
      origin: 'http://127.0.0.1:5500',
    },
    document: {
      hidden: false,
      addEventListener: (key, fn) => listeners.set(key, fn),
      removeEventListener: (key) => listeners.delete(key),
    },
    window: {
      addEventListener: (key, fn) => listeners.set(key, fn),
      removeEventListener: (key) => listeners.delete(key),
    },
    setTimeout: (fn, ms) => {
      const id = ++nextTimer;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout: (id) => timers.delete(id),
    onChange: () => changes++,
    fetch: async (url) => {
      if (!url.endsWith('/api/status')) {
        postCalls++;
        throw Error('连接中断');
      }
      statusCalls++;
      if (!online) throw Error('服务尚未启动');
      return {
        ok: true,
        json: async () => ({ connected: true, configured: true, features: { dialogue: true } }),
      };
    },
  });
  const evaluate = (text) => vm.runInContext(text, monitorContext);
  evaluate(fs.readFileSync(path.join(__dirname, '../js/ai/client.js'), 'utf8'));
  await evaluate('startAIConnectionMonitor(onChange)');
  assert.equal(evaluate('AI_CLIENT.connected'), false);
  assert.equal([...timers.values()][0].ms, 5000);
  assert.equal(statusCalls, 1);
  online = true;
  await [...timers.values()][0].fn();
  assert.equal(evaluate("aiEnabled('dialogue')"), true);
  assert.equal([...timers.values()][0].ms, 30000);
  assert.equal(postCalls, 0, '自动检测不能消耗模型额度');
  const before = statusCalls;
  await Promise.all([evaluate('checkAIConnection()'), evaluate('checkAIConnection()')]);
  assert.equal(statusCalls, before + 1, '并发检测共用一个请求');
  evaluate("AI_CLIENT.notice = '上一条模型调用结果'");
  await listeners.get('online')();
  assert.equal(evaluate('AI_CLIENT.notice'), '上一条模型调用结果');
  online = false;
  await listeners.get('focus')();
  assert.equal(evaluate('AI_CLIENT.connected'), false);
  assert.equal(evaluate("aiEnabled('dialogue')"), false);
  assert.equal([...timers.values()][0].ms, 5000);
  online = true;
  await listeners.get('online')();
  assert.equal(evaluate('AI_CLIENT.connected'), true);
  await assert.rejects(evaluate("aiRequest('npc-dialogue', {}, 'no-replay-123')"));
  assert.equal(postCalls, 1, '失败的模型请求不能自动重发');
  await evaluate('checkAIConnection()');
  assert.equal(evaluate('AI_CLIENT.connected'), true, '模型请求失败不等于本地后端离线');
  evaluate('document.hidden = true');
  const hiddenCalls = statusCalls;
  await listeners.get('visibilitychange')();
  assert.equal(statusCalls, hiddenCalls);
  evaluate('document.hidden = false');
  await listeners.get('visibilitychange')();
  assert.equal(statusCalls, hiddenCalls + 1);
  assert.ok(changes >= 4);
  evaluate('aiConnectionMonitor.stop()');
  assert.equal(timers.size, 0);
  assert.equal(listeners.size, 0);

  const custom = vm.runInContext(
    `
    location.port = '9876'; location.origin = 'http://127.0.0.1:9876';
    aiBackendCandidates()[0];
  `,
    monitorContext,
  );
  assert.equal(custom, 'http://127.0.0.1:9876');
  console.log('CLIENT PASS: 自动重连、启动竞态、前台恢复、请求去重、离线模式与自定义端口');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
