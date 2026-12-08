const assert = require('node:assert/strict');
const { completeJSON, parseJSON } = require('../backend/llm.cjs');
const { createService, modelFailureReason } = require('../backend/service.cjs');

const config = {
  apiKey: 'TEST-KEY-NOT-REAL',
  baseURL: 'https://model.example/v1',
  model: 'test-model',
  timeout: 100,
  features: { dialogue: true, skills: true, decisions: true },
};
const context = {
  id: 'tangsan',
  age: 8,
  level: 15,
  energy: 50,
  relationship: 40,
  player: { name: '测试', age: 8, level: 12 },
  memories: [],
  dialogue: [],
};
const secretMarker = 'PRIVATE-PROVIDER-RESPONSE-AND-TEST-KEY';
const completionResponse = (content) => ({
  ok: true,
  json: async () => ({ choices: [{ message: { content } }] }),
});
function networkError(code) {
  return new TypeError('fetch failed ' + secretMarker, {
    cause: new AggregateError([
      new Error('nested failure', {
        cause: Object.assign(new Error(secretMarker), { code }),
      }),
    ]),
  });
}

async function main() {
  const cases = [
    ['EACCES', /网络访问权限/],
    ['EPERM', /网络访问权限/],
    ['ENOTFOUND', /域名解析失败/],
    ['EAI_AGAIN', /域名解析失败/],
    ['CERT_HAS_EXPIRED', /TLS.*证书/],
    ['UNABLE_TO_VERIFY_LEAF_SIGNATURE', /TLS.*证书/],
    ['ERR_TLS_CERT_ALTNAME_INVALID', /TLS.*证书/],
    ['ECONNREFUSED', /拒绝连接/],
    ['ETIMEDOUT', /超时/],
    ['UND_ERR_CONNECT_TIMEOUT', /超时/],
    ['UND_ERR_BODY_TIMEOUT', /超时/],
    ['ENETUNREACH', /无法到达/],
    ['ECONNRESET', /连接中断/],
  ];
  for (const [code, expected] of cases) {
    let calls = 0;
    const service = createService(config, async () => {
      calls++;
      throw networkError(code);
    });
    const result = await service.handle('npc-dialogue', { context, message: '你好' });
    assert.equal(calls, 1, '网络错误不能自动重发 POST');
    assert.equal(result.source, 'local');
    assert.match(result.fallbackReason, expected);
    assert.ok(result.fallbackReason.includes('（' + code + '）'));
    assert.ok(!JSON.stringify(result).includes(secretMarker));
    assert.equal(service.modelStatus().state, 'failed');
    assert.equal(service.modelStatus().reason, result.fallbackReason);
    assert.ok(service.modelStatus().checkedAt > 0);
  }
  const cyclic = new Error(secretMarker);
  cyclic.cause = cyclic;
  cyclic.errors = [cyclic, Object.assign(new Error(secretMarker), { code: 'EPERM' })];
  assert.match(modelFailureReason(cyclic), /EPERM/);
  assert.ok(
    !modelFailureReason({ code: secretMarker, message: secretMarker }).includes(secretMarker),
  );
  const nestedTimeout = new Error('fetch failed', {
    cause: Object.assign(new Error(secretMarker), { name: 'TimeoutError' }),
  });
  assert.match(modelFailureReason(nestedTimeout), /超时/);

  for (const value of [null, [], true, 1, 'text']) {
    const content = JSON.stringify(value);
    assert.throws(() => parseJSON(content), { code: 'MODEL_INVALID_JSON' });
    const service = createService(config, async () => completionResponse(content));
    const result = await service.handle('npc-dialogue', { context, message: '你好' });
    assert.match(result.fallbackReason, /JSON 格式/);
    assert.doesNotMatch(result.fallbackReason, /无法连接/);
  }
  for (const body of [null, [], false, 1, 'text']) {
    await assert.rejects(
      () => completeJSON(config, [], async () => ({ ok: true, json: async () => body })),
      { code: 'MODEL_INVALID_JSON' },
    );
  }
  await assert.rejects(
    () =>
      completeJSON(config, [], async () => ({
        ok: true,
        json: async () => {
          throw new SyntaxError(secretMarker);
        },
      })),
    (error) => error.code === 'MODEL_INVALID_JSON' && !error.message.includes(secretMarker),
  );
  assert.throws(
    () => parseJSON(secretMarker),
    (error) => error.code === 'MODEL_INVALID_JSON' && !error.message.includes(secretMarker),
  );
  await assert.rejects(
    () =>
      completeJSON(config, [], async () => ({
        ok: false,
        status: 401,
        json: async () => ({ error: { message: secretMarker } }),
      })),
    (error) => error.status === 401 && !error.message.includes(secretMarker),
  );

  let skillCalls = 0;
  const skillResult = await createService(config, async () => {
    skillCalls++;
    throw networkError('EACCES');
  }).handle('generate-soul-skill', {
    context: {
      kind: 'ring',
      years: 1000,
      spirit: '昊天锤',
      spiritType: '强攻',
      beastName: '金刚虎',
      beastEffect: 'break',
    },
  });
  assert.equal(skillCalls, 1, '魂技请求的网络失败也不重试');
  assert.match(skillResult.fallbackReason, /EACCES.*本地魂技/);
  const valid = { reply: '你好。', intent: 'chat', emotion: '平静' };
  const result = await createService(config, async () =>
    completionResponse(JSON.stringify(valid)),
  ).handle('npc-dialogue', { context, message: '你好' });
  assert.equal(result.source, 'model');
  assert.equal(result.reply, valid.reply);
  let next = completionResponse(JSON.stringify(valid));
  const changing = createService(config, async () => next);
  assert.deepEqual(changing.modelStatus(), { state: 'untested', checkedAt: null, reason: '' });
  await changing.handle('npc-dialogue', { context, message: '你好' });
  assert.equal(changing.modelStatus().state, 'ready');
  next = completionResponse(JSON.stringify({ ...valid, intent: 'give_free_gold' }));
  await changing.handle('npc-dialogue', { context, message: '你好' });
  assert.equal(changing.modelStatus().state, 'failed', 'HTTP 成功也必须通过游戏规则校验');
  assert.match(changing.modelStatus().reason, /规则校验/);
  next = completionResponse(JSON.stringify(valid));
  await changing.handle('npc-dialogue', { context, message: '你好' });
  assert.equal(changing.modelStatus().state, 'ready');
  assert.equal(changing.modelStatus().reason, '');
  const snapshot = changing.modelStatus();
  snapshot.state = 'failed';
  assert.equal(changing.modelStatus().state, 'ready', '返回状态必须是拷贝');

  const disabled = createService({ ...config, features: { dialogue: false } }, () => {
    throw Error('不应调用未启用的模型');
  });
  await disabled.handle('npc-dialogue', { context, message: '你好' });
  assert.equal(disabled.modelStatus().state, 'untested');
  const failedDecision = createService(config, async () => {
    throw networkError('EPERM');
  });
  const decision = await failedDecision.handle('npc-decision', {
    context,
    allowedActions: ['train', 'rest'],
  });
  assert.match(decision.fallbackReason, /EPERM.*本地行动/);
  assert.equal(failedDecision.modelStatus().state, 'failed');
  console.log(
    'MODEL ERRORS PASS: nested network causes, safe diagnostics, invalid JSON objects, no POST retry',
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
