// 兼容 Chat Completions 的最小适配器；没有 Key 时绝不发网络请求。
function configured(config) {
  return !!(config.apiKey && config.baseURL && config.model);
}
function invalidJSON() {
  // 不将解析器或服务商返回的原文带入错误，避免日志和界面暴露响应内容。
  return Object.assign(Error('模型返回的 JSON 格式不合规'), { code: 'MODEL_INVALID_JSON' });
}
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function parseJSON(text) {
  if (typeof text !== 'string' || text.length > 16000) throw invalidJSON();
  let result;
  try {
    result = JSON.parse(
      text
        .trim()
        .replace(/^\x60\x60\x60(?:json)?\s*/i, '')
        .replace(/\s*\x60\x60\x60$/, ''),
    );
  } catch (_) {
    throw invalidJSON();
  }
  if (!isObject(result)) throw invalidJSON();
  return result;
}

function isDashScopeQwen(config) {
  try {
    const host = new URL(config.baseURL).hostname.toLowerCase();
    return /(^|\.)aliyuncs\.com$/.test(host) && /^qwen/i.test(config.model);
  } catch (_) {
    return false;
  }
}

function modelRequestBody(config, messages) {
  const body = {
    model: config.model,
    messages,
    temperature: 0.65,
    max_tokens: 900,
    response_format: { type: 'json_object' },
    stream: false,
  };
  // 百炼 Qwen3.8 默认开启思考；JSON Mode 必须显式关闭，否则接口会拒绝请求。
  if (isDashScopeQwen(config)) {
    body.enable_thinking = false;
    body.preserve_thinking = false;
  }
  return body;
}

async function completeJSON(config, messages, fetchImpl = globalThis.fetch) {
  if (!configured(config)) throw Error('未配置模型');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeout || 20000);
  try {
    const response = await fetchImpl(config.baseURL + '/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.apiKey },
      body: JSON.stringify(modelRequestBody(config, messages)),
    });
    if (!response.ok) {
      // 消费响应以释放连接，但不保留可能包含凭据或请求内容的服务商错误原文。
      try {
        await response.json();
      } catch (_) {}
      const error = Error('模型服务 HTTP ' + response.status);
      error.status = response.status;
      throw error;
    }
    let body;
    try {
      body = await response.json();
    } catch (error) {
      if (error?.name === 'SyntaxError') throw invalidJSON();
      throw error;
    }
    if (!isObject(body)) throw invalidJSON();
    const content = body.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw Error('模型响应缺少正文');
    return parseJSON(content);
  } finally {
    clearTimeout(timer);
  }
}
module.exports = { configured, parseJSON, modelRequestBody, completeJSON };
