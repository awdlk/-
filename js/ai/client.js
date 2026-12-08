// 前端只调用本机后端，不接收、不存储 API Key。
const AI_CLIENT = {
  connected: false,
  configured: false,
  checked: false,
  checking: false,
  features: {},
  decisionBusy: false,
  dialogueBusy: false,
  interventionBusy: false,
  notice: '',
  connectionNotice: '',
  modelStatus: { state: 'untested', checkedAt: null, reason: '' },
  baseURL: '',
};
let aiConnectionCheck = null;
let aiConnectionMonitor = null;
function aiEnabled(feature) {
  return AI_CLIENT.connected && AI_CLIENT.configured && AI_CLIENT.features[feature] === true;
}
function aiModelStatusText(feature = null) {
  const enabled = feature ? aiEnabled(feature) : Object.keys(AI_CLIENT.features).some(aiEnabled);
  if (!enabled) return '本地规则模式';
  if (AI_CLIENT.modelStatus.state === 'failed') return '上次模型调用失败，下次请求会重试';
  if (AI_CLIENT.modelStatus.state === 'ready') return '上次模型调用成功';
  return '模型已配置，尚未验证实际调用';
}
function updateAIModelStatus(status) {
  AI_CLIENT.modelStatus = {
    state: ['ready', 'failed'].includes(status?.state) ? status.state : 'untested',
    checkedAt: Number.isFinite(status?.checkedAt) ? status.checkedAt : null,
    reason: typeof status?.reason === 'string' ? status.reason.slice(0, 240) : '',
  };
}
function aiBackendCandidates() {
  if (
    typeof location === 'undefined' ||
    !['http:', 'https:'].includes(location.protocol) ||
    typeof fetch !== 'function'
  )
    return [];
  const host = String(location.hostname || '').toLowerCase();
  const loopback = host === '127.0.0.1' || host === 'localhost';
  if (!loopback) return [location.origin];
  if (String(location.port) === '8787')
    return host === 'localhost' ? [location.origin, 'http://127.0.0.1:8787'] : [location.origin];
  // VS Code Live Server 等静态预览通常运行在 5500；模型接口固定由 8787 提供。
  const candidates = ['http://' + host + ':8787'];
  if (host !== '127.0.0.1') candidates.push('http://127.0.0.1:8787');
  // 也支持从启动器打开 .env 中自定义 PORT 的游戏服务。
  if (!['5500', '5501'].includes(String(location.port))) candidates.unshift(location.origin);
  return candidates;
}
function checkAIConnection() {
  // 页面启动、恢复联网和手动检测共用请求，避免并发检测相互覆盖。
  if (aiConnectionCheck) return aiConnectionCheck;
  AI_CLIENT.checking = true;
  aiConnectionCheck = probeAIConnection().finally(() => {
    AI_CLIENT.checked = true;
    AI_CLIENT.checking = false;
    aiConnectionCheck = null;
  });
  return aiConnectionCheck;
}
async function probeAIConnection() {
  try {
    const candidates = aiBackendCandidates();
    if (!candidates.length) throw Error('当前为离线文件模式');
    let status = null;
    for (const baseURL of candidates) {
      try {
        const response = await fetch(baseURL + '/api/status', {
          signal: AbortSignal.timeout(3000),
          cache: 'no-store',
        });
        if (!response.ok) continue;
        status = await response.json();
        if (status.connected === true) {
          AI_CLIENT.baseURL = baseURL;
          break;
        }
      } catch (_) {}
    }
    if (!status || status.connected !== true) throw Error('本地后端未启动');
    AI_CLIENT.connected = status.connected === true;
    AI_CLIENT.configured = status.configured === true;
    AI_CLIENT.features = status.features || {};
    updateAIModelStatus(status.modelStatus);
    AI_CLIENT.connectionNotice =
      status.configurationError ||
      (AI_CLIENT.configured
        ? '模型后端已连接，配置已读取'
        : '后端已连接，模型配置不完整，使用本地规则');
  } catch (_) {
    AI_CLIENT.connected = false;
    AI_CLIENT.configured = false;
    AI_CLIENT.features = {};
    AI_CLIENT.baseURL = '';
    updateAIModelStatus(null);
    AI_CLIENT.connectionNotice =
      typeof location !== 'undefined' && location.protocol === 'file:'
        ? '离线文件模式；请用“启动游戏.cmd”打开模型版'
        : '模型后端未运行或连接中断；正在自动重连，可双击“启动游戏.cmd”启动服务';
  }
  if (!AI_CLIENT.notice) AI_CLIENT.notice = AI_CLIENT.connectionNotice;
  return AI_CLIENT.connected;
}
function startAIConnectionMonitor(onChange = () => {}) {
  if (aiConnectionMonitor) return aiConnectionMonitor.ready;
  const monitor = { timer: null, running: false, stopped: false, ready: null };
  aiConnectionMonitor = monitor;
  const schedule = () => {
    clearTimeout(monitor.timer);
    if (!monitor.stopped && aiBackendCandidates().length)
      monitor.timer = setTimeout(refresh, AI_CLIENT.connected ? 30000 : 5000);
  };
  const refresh = async () => {
    if (monitor.stopped || monitor.running) return;
    clearTimeout(monitor.timer);
    if (typeof document !== 'undefined' && document.hidden) return schedule();
    monitor.running = true;
    const snapshot = () =>
      JSON.stringify([AI_CLIENT.connectionNotice, AI_CLIENT.features, AI_CLIENT.modelStatus]);
    const previous = snapshot();
    try {
      await checkAIConnection();
      if (!monitor.stopped && previous !== snapshot()) onChange();
    } finally {
      monitor.running = false;
      schedule();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', refresh);
  monitor.stop = () => {
    monitor.stopped = true;
    clearTimeout(monitor.timer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
    }
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', refresh);
    aiConnectionMonitor = null;
  };
  monitor.ready = refresh();
  return monitor.ready;
}
async function aiRequest(route, body, requestId) {
  if (!AI_CLIENT.connected) await checkAIConnection();
  if (!AI_CLIENT.connected) throw Error('本地后端未连接');
  let response;
  try {
    response = await fetch(AI_CLIENT.baseURL + '/api/' + route, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, requestId }),
      signal: AbortSignal.timeout(45000),
    });
  } catch (error) {
    // 只重新探测状态，不重发可能已经被模型处理的 POST 请求。
    checkAIConnection();
    throw error;
  }
  if (!response.ok) {
    let reason = '';
    try {
      reason = String((await response.json()).error || '').slice(0, 160);
    } catch (_) {}
    throw Error(reason || '本地模型接口不可用（HTTP ' + response.status + '）');
  }
  const result = await response.json();
  if (result?.source === 'model')
    updateAIModelStatus({ state: 'ready', checkedAt: Date.now(), reason: '' });
  else if (result?.fallbackReason)
    updateAIModelStatus({ state: 'failed', checkedAt: Date.now(), reason: result.fallbackReason });
  return result;
}
