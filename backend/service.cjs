const rules = require('../js/shared/skill-rules.js');
const prompts = require('./prompts.cjs');
const { configured, completeJSON } = require('./llm.cjs');

// Node fetch 常将真实网络原因放在 cause 或 AggregateError.errors 中。
// 仅识别固定代码，绝不将未知错误原文、响应内容或请求头显示给玩家。
const NETWORK_FAILURES = [
  {
    codes: ['EACCES', 'EPERM'],
    message: '系统或安全软件阻止后端访问模型服务，请检查网络访问权限',
  },
  {
    codes: ['ENOTFOUND', 'EAI_AGAIN', 'EAI_FAIL'],
    message: '模型服务域名解析失败，请检查 LLM_BASE_URL 和 DNS 设置',
  },
  {
    codes: [
      'CERT_HAS_EXPIRED',
      'CERT_NOT_YET_VALID',
      'DEPTH_ZERO_SELF_SIGNED_CERT',
      'SELF_SIGNED_CERT_IN_CHAIN',
      'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
      'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
      'ERR_TLS_CERT_ALTNAME_INVALID',
      'ERR_TLS_CERT_SIGNATURE_ALGORITHM_UNSUPPORTED',
      'ERR_SSL_WRONG_VERSION_NUMBER',
      'ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR',
    ],
    message: '模型服务的 TLS 安全连接失败，请检查证书、系统时间和代理配置',
  },
  {
    codes: [
      'ETIMEDOUT',
      'UND_ERR_CONNECT_TIMEOUT',
      'UND_ERR_HEADERS_TIMEOUT',
      'UND_ERR_BODY_TIMEOUT',
    ],
    message: '模型调用超时，请检查网络和代理连接',
  },
  {
    codes: ['ECONNREFUSED'],
    message: '模型服务或代理拒绝连接，请检查接口地址与代理是否运行',
  },
  {
    codes: ['ENETUNREACH', 'EHOSTUNREACH', 'ENETDOWN'],
    message: '无法到达模型服务，请检查网络和代理路由',
  },
  {
    codes: ['ECONNRESET', 'EPIPE', 'UND_ERR_SOCKET'],
    message: '与模型服务的连接中断，请检查网络和代理稳定性',
  },
];

function nestedErrors(error) {
  const pending = [error],
    seen = new Set(),
    errors = [];
  // 避免异常对象的循环引用或过大的嵌套错误占用资源。
  while (pending.length && errors.length < 32) {
    const item = pending.shift();
    if (!item || typeof item !== 'object' || seen.has(item)) continue;
    seen.add(item);
    errors.push(item);
    if (item.cause) pending.push(item.cause);
    if (Array.isArray(item.errors)) pending.push(...item.errors.slice(0, 32));
  }
  return errors;
}

function modelFailureReason(error, subject = '对话') {
  const status = Number(error?.status);
  const message = String(error?.message || '');
  const errors = nestedErrors(error);
  for (const failure of NETWORK_FAILURES) {
    const code = failure.codes.find((candidate) => errors.some((item) => item.code === candidate));
    if (code) return failure.message + '（' + code + '），已使用本地' + subject + '。';
  }
  if (
    errors.some((item) => item.name === 'AbortError' || item.name === 'TimeoutError') ||
    /abort|timeout|超时/i.test(message)
  )
    return '模型调用超时，已使用本地' + subject + '。';
  if (status === 401) return '模型鉴权失败，请检查 LLM_API_KEY，已使用本地' + subject + '。';
  if (status === 403)
    return '模型服务拒绝访问，请检查 Key 权限和服务地域，已使用本地' + subject + '。';
  if (status === 404)
    return '模型或接口地址不存在，请检查 LLM_MODEL 与 LLM_BASE_URL，已使用本地' + subject + '。';
  if (status === 429) return '模型额度不足或请求过于频繁，已使用本地' + subject + '。';
  if (status >= 500) return '模型服务暂时异常（HTTP ' + status + '），已使用本地' + subject + '。';
  if (status === 400) return '模型请求参数不兼容（HTTP 400），已使用本地' + subject + '。';
  if (
    error?.code === 'MODEL_INVALID_JSON' ||
    error?.name === 'SyntaxError' ||
    /JSON|有效文本|缺少正文/i.test(message)
  )
    return '模型返回的 JSON 格式不合规，已使用本地' + subject + '。';
  if (/无效对话|越权行动/i.test(message))
    return '模型响应未通过游戏规则校验，已使用本地' + subject + '。';
  return '无法连接模型服务，请检查网络与 LLM_BASE_URL，已使用本地' + subject + '。';
}

function localDialogue(context, message) {
  const profile = prompts.agentProfile(context);
  const name = profile.name;
  const friendly = context.relationship >= 40;
  const tired = context.energy < 25;
  const intent = /修炼|训练|切磋/.test(message)
    ? 'offer_training'
    : /组队|猎魂|同行/.test(message)
      ? 'offer_party'
      : /外出|走走|游历/.test(message)
        ? 'offer_outing'
        : /毕业|宗门|学院|史莱克|去向|路线/.test(message)
          ? 'discuss_route'
          : 'chat';
  const goal = profile.currentProfile.goals[0] || context.goal || '做好眼前的事';
  const replies = {
    offer_training: tired
      ? '我现在需要先恢复精力。等状态好些，再认真安排训练。'
      : '可以一起训练。先说好目标和方法，别让这一段时间白费。',
    offer_party:
      '先把目的地、目标和风险说清楚。我会按自己的判断决定是否同行，也会考虑队伍是否缺少我的位置。',
    offer_outing: '附近走走可以。若要远行，需要把路线、时间和各自的安排先谈清楚。',
    discuss_route:
      '未来的去向可以商量。我会听取你的建议，但也会结合自己的目标、重要关系和已经承担的责任作决定。',
    chat: friendly
      ? '你来了。最近我正想着“' + goal + '”。有什么想和我谈的？'
      : '你好，我是' + name + '。我们先从彼此现在正在做的事聊起吧。',
  };
  const style = profile.currentProfile.speakingStyle[0] || '';
  return {
    reply: replies[intent],
    intent,
    emotion: tired ? '疲惫' : friendly ? (style.includes('冷') ? '克制' : '亲切') : '观察',
    source: 'local',
  };
}

function createService(config, fetchImpl) {
  let lastModelStatus = { state: 'untested', checkedAt: null, reason: '' };
  async function handleRequest(route, body) {
    if (route === 'npc-dialogue') {
      const context = prompts.cleanContext(body.context),
        message = prompts.boundedText(body.message, 600).trim();
      if (!message) throw Error('请输入交谈内容');
      const fallback = localDialogue(context, message);
      if (!configured(config) || !config.features.dialogue) return fallback;
      try {
        const result = await completeJSON(
          config,
          prompts.dialoguePrompt(context, message),
          fetchImpl,
        );
        if (
          typeof result.reply !== 'string' ||
          !result.reply.trim() ||
          result.reply.length > 800 ||
          !prompts.DIALOGUE_INTENTS.includes(result.intent)
        )
          throw Error('无效对话');
        return {
          reply: result.reply.trim(),
          intent: result.intent,
          emotion: prompts.boundedText(result.emotion, 24),
          source: 'model',
        };
      } catch (error) {
        return { ...fallback, fallbackReason: modelFailureReason(error, '对话') };
      }
    }
    if (route === 'npc-decision') {
      const context = prompts.cleanContext(body.context);
      const allowed = Array.isArray(body.allowedActions)
        ? body.allowedActions.filter((action) => prompts.ACTIONS.includes(action))
        : [];
      if (!allowed.length) throw Error('没有合法行动');
      const action =
        context.routeProposal && allowed.includes('decline_route')
          ? context.relationship + context.rapport * 0.35 - (context.age < 12 ? 24 : 0) >= 70 &&
            allowed.includes('accept_route')
            ? 'accept_route'
            : 'decline_route'
          : context.energy < 25 && allowed.includes('rest')
            ? 'rest'
            : allowed.includes('train')
              ? 'train'
              : allowed[0];
      const fallback = { action, reason: '按当前精力与成长阶段执行本地日程', source: 'local' };
      if (!configured(config) || !config.features.decisions) return fallback;
      try {
        const result = await completeJSON(
          config,
          prompts.decisionPrompt(context, allowed),
          fetchImpl,
        );
        if (!allowed.includes(result.action)) throw Error('越权行动');
        return {
          action: result.action,
          reason: prompts.boundedText(result.reason, 140),
          source: 'model',
        };
      } catch (error) {
        return { ...fallback, fallbackReason: modelFailureReason(error, '行动') };
      }
    }
    if (route === 'generate-soul-skill') {
      const context = prompts.skillContext(body.context);
      const fallback = { skill: rules.fallback(context), source: 'local' };
      if (!configured(config) || !config.features.skills) return fallback;
      // 网络错误不重试；仅对格式/预算错误允许一次修正，防止无限消耗调用额度。
      for (let attempt = 0; attempt < 2; attempt++) {
        let result;
        try {
          result = await completeJSON(config, prompts.skillPrompt(context), fetchImpl);
        } catch (error) {
          return { ...fallback, fallbackReason: modelFailureReason(error, '魂技') };
        }
        const checked = rules.validate(result, context);
        if (checked.ok) return { skill: checked.skill, source: 'model' };
      }
      return { ...fallback, fallbackReason: '模型魂技未通过预算校验，采用本地魂技' };
    }
    throw Error('接口不存在');
  }
  async function handle(route, body) {
    const result = await handleRequest(route, body);
    // 只有真实调用及游戏规则校验后的结果能更新模型状态。
    // 配置关闭时的本地结果不影响状态；不为状态检测额外发送模型请求。
    if (result.source === 'model')
      lastModelStatus = { state: 'ready', checkedAt: Date.now(), reason: '' };
    else if (result.fallbackReason)
      lastModelStatus = { state: 'failed', checkedAt: Date.now(), reason: result.fallbackReason };
    return result;
  }
  return { handle, modelStatus: () => ({ ...lastModelStatus }) };
}
module.exports = { createService, localDialogue, modelFailureReason };
