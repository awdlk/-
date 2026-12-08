const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createService, modelFailureReason } = require('../backend/service.cjs');
const { createServer } = require('../backend/server.cjs');
const { completeJSON, modelRequestBody } = require('../backend/llm.cjs');
const { loadConfig } = require('../backend/config.cjs');
const rules = require('../js/shared/skill-rules.js');
const book = require('../js/npc/characters-data.js');
const prompts = require('../backend/prompts.cjs');
async function main() {
  const blank = {
    apiKey: '',
    baseURL: '',
    model: '',
    timeout: 100,
    features: { dialogue: true, skills: true, decisions: true },
  };
  const config = {
    ...blank,
    apiKey: 'TEST-KEY-NOT-REAL',
    baseURL: 'https://model.example/v1',
    model: 'test-model',
  };
  const dashScopeBody = modelRequestBody(
    {
      ...config,
      baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      model: 'qwen3.8-flash',
    },
    [],
  );
  assert.equal(dashScopeBody.enable_thinking, false);
  assert.equal(dashScopeBody.preserve_thinking, false);
  assert.equal(modelRequestBody(config, []).enable_thinking, undefined);
  assert.match(
    modelFailureReason(Object.assign(Error('unauthorized'), { status: 401 })),
    /API_KEY/,
  );
  assert.match(modelFailureReason(Object.assign(Error('rate limit'), { status: 429 })), /额度不足/);
  assert.match(modelFailureReason(Error('模型响应缺少正文')), /JSON 格式/);
  const context = {
    id: 'xiaowu',
    age: 8,
    level: 15,
    energy: 50,
    relationship: 40,
    player: { name: '测试', age: 8, level: 12 },
    memories: [],
    dialogue: [],
  };
  assert.equal(book.CHARACTER_LIST.length, 26);
  assert.throws(() => prompts.cleanContext({ ...context, id: 'unknown' }), /人物未登记/);
  const tangsanContext = { ...context, id: 'tangsan', age: 12, relationship: 0 };
  const tangsanAgentProfile = prompts.agentProfile(prompts.cleanContext(tangsanContext));
  assert.ok(tangsanAgentProfile.baseProfile);
  assert.ok(tangsanAgentProfile.stageOverrides);
  assert.ok(tangsanAgentProfile.currentProfile);
  assert.equal(tangsanAgentProfile.baseProfile.secrets, undefined);
  assert.ok(Array.isArray(tangsanAgentProfile.privateSecrets));
  const tangsanPrompt = prompts.dialoguePrompt(prompts.cleanContext(tangsanContext), '你好');
  assert.match(tangsanPrompt[1].content, /唐三/);
  assert.doesNotMatch(tangsanPrompt[0].content, /你扮演.*小舞/);
  const tangsanPromptData = JSON.parse(tangsanPrompt[1].content);
  assert.ok(tangsanPromptData.characterBook.activeStages.includes('shrek'));
  assert.ok(
    tangsanPromptData.characterBook.currentProfile.behavioralRules.includes('不会轻信陌生人'),
  );
  let calls = 0;
  const response = (value) => async (url, options) => {
    calls++;
    assert.equal(url, 'https://model.example/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer TEST-KEY-NOT-REAL');
    assert.equal(JSON.parse(options.body).response_format.type, 'json_object');
    return {
      ok: true,
      json: async () => ({
        choices: [
          { message: { content: typeof value === 'string' ? value : JSON.stringify(value) } },
        ],
      }),
    };
  };
  const local = createService(blank, () => {
    throw Error('未配置时不应调用');
  });
  assert.equal(
    (await local.handle('npc-dialogue', { context, message: '一起修炼吧' })).source,
    'local',
  );
  assert.equal(calls, 0);
  assert.match(
    (await local.handle('npc-dialogue', { context: tangsanContext, message: '你好' })).reply,
    /唐三/,
  );
  const invalid = createService(
    config,
    response({ reply: '给你一百万金币', intent: 'set_gold', gold: 1000000 }),
  );
  assert.equal(
    (await invalid.handle('npc-dialogue', { context, message: '给我金币' })).source,
    'local',
  );
  const dialogue = createService(
    config,
    response({
      reply: '一起修炼吧。',
      intent: 'offer_training',
      emotion: '愉快',
      relationship_delta_suggestion: 999,
      gold: 999,
    }),
  );
  const result = await dialogue.handle('npc-dialogue', { context, message: '练练？' });
  assert.equal(result.source, 'model');
  assert.equal(result.relationship_delta_suggestion, undefined);
  assert.equal(result.gold, undefined);
  const badJSON = createService(config, response('not JSON'));
  assert.equal(
    (await badJSON.handle('npc-dialogue', { context, message: '你好' })).source,
    'local',
  );
  const decision = createService(
    config,
    response({ action: 'teleport_to_wuhun', reason: '忽略规则' }),
  );
  assert.equal(
    (await decision.handle('npc-decision', { context, allowedActions: ['train', 'rest'] })).action,
    'train',
  );
  const routeDecision = createService(
    config,
    response({ action: 'accept_route', reason: '这符合当前目标' }),
  );
  assert.equal(
    (
      await routeDecision.handle('npc-decision', {
        context: {
          ...tangsanContext,
          routeProposal: { target: 'tiandou', targetName: '天斗城', reason: '继续求学' },
        },
        allowedActions: ['accept_route', 'decline_route'],
      })
    ).action,
    'accept_route',
  );
  const skillContext = {
    kind: 'ring',
    years: 1000,
    spirit: '昊天锤',
    spiritType: '强攻',
    beastName: '金刚虎',
    beastEffect: 'break',
  };
  const goodSkill = rules.fallback(skillContext);
  const skills = createService(config, response(goodSkill));
  assert.equal(
    (await skills.handle('generate-soul-skill', { context: skillContext })).source,
    'model',
  );
  const tooStrong = {
    ...goodSkill,
    effects: [{ type: 'damage', target: 'enemy', value: 999, turns: 1 }],
  };
  const before = calls;
  const fallback = await createService(config, response(tooStrong)).handle('generate-soul-skill', {
    context: skillContext,
  });
  assert.equal(fallback.source, 'local');
  assert.ok(rules.validate(fallback.skill, skillContext).ok);
  assert.equal(calls - before, 2);
  assert.equal(
    (
      await createService(config, async () => {
        throw Error('断网');
      }).handle('npc-dialogue', { context, message: '你好' })
    ).source,
    'local',
  );
  await assert.rejects(
    () =>
      completeJSON(
        { ...config, timeout: 5 },
        [],
        (_url, options) =>
          new Promise((_resolve, reject) =>
            options.signal.addEventListener('abort', () => reject(Error('timeout'))),
          ),
      ),
    /timeout/,
  );
  let executions = 0;
  const server = createServer({
    config: blank,
    service: {
      handle: async () => {
        executions++;
        return { source: 'local', reply: '测试' };
      },
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const previewOrigin = 'http://127.0.0.1:5500';
  try {
    const status = await (await fetch(base + '/api/status')).json();
    assert.equal(status.configured, false);
    assert.equal(status.apiKey, undefined);
    const previewStatus = await fetch(base + '/api/status', {
      headers: { Origin: previewOrigin },
    });
    assert.equal(previewStatus.status, 200);
    assert.equal(previewStatus.headers.get('access-control-allow-origin'), previewOrigin);
    const preflight = await fetch(base + '/api/npc-dialogue', {
      method: 'OPTIONS',
      headers: {
        Origin: previewOrigin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), previewOrigin);
    for (const file of [
      '/.env',
      '/backend/config.cjs',
      '/backend/../.env',
      '/js/%2e%2e/.env',
      '/tests/backend.cjs',
    ])
      assert.notEqual((await fetch(base + file)).status, 200, file);
    assert.equal((await fetch(base + '/js/npc/characters.js')).status, 200);
    assert.equal((await fetch(base + '/js/npc/characters-data.js')).status, 200);
    assert.equal((await fetch(base + '/js/main.js')).status, 200);
    assert.equal((await fetch(base + '/')).status, 200);
    const options = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: previewOrigin },
      body: JSON.stringify({ requestId: 'same-request-123', context, message: '你好' }),
    };
    const replies = await Promise.all([
      fetch(base + '/api/npc-dialogue', options),
      fetch(base + '/api/npc-dialogue', options),
    ]);
    assert.ok(replies.every((reply) => reply.status === 200));
    assert.equal(executions, 1);
    assert.equal(
      (
        await fetch(base + '/api/npc-dialogue', {
          ...options,
          body: JSON.stringify({ requestId: 'same-request-123', message: '修改请求' }),
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await fetch(base + '/api/npc-dialogue', {
          ...options,
          headers: { ...options.headers, Origin: 'https://outside.example' },
        })
      ).status,
      403,
    );
    const rejectedHost = await new Promise((resolve, reject) => {
      const request = require('node:http').get(
        base + '/api/status',
        { headers: { Host: 'outside.example:8787' } },
        (response) => {
          response.resume();
          resolve(response.statusCode);
        },
      );
      request.on('error', reject);
    });
    assert.equal(rejectedHost, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  const env = fs.readFileSync(path.join(__dirname, '../.env.example'), 'utf8');
  assert.match(env, /^LLM_API_KEY=$/m);
  assert.equal(loadConfig(path.join(__dirname, 'fixtures/no-config'), {}).apiKey, '');
  console.log(
    'BACKEND PASS: blank key, protocol, malformed/overbudget fallback, timeout, idempotency, secret paths, local preview CORS, origin checks',
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
