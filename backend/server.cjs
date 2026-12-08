// 启动：node backend/server.cjs，然后访问 http://127.0.0.1:8787。
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { loadConfig } = require('./config.cjs');
const { configured } = require('./llm.cjs');
const { createService } = require('./service.cjs');
const { backendVersion, createLocalControl } = require('./local-control.cjs');
// 捕获实际加载的代码版本；不能在 status 中重新读取磁盘冒充新代码。
const LOADED_BACKEND_VERSION = backendVersion();
function serverIdentity(root) {
  return {
    service: 'douluo-soul-chronicles',
    project: crypto.createHash('sha256').update(path.resolve(root)).digest('hex').slice(0, 24),
  };
}
function isLocalWebOrigin(origin) {
  try {
    const parsed = new URL(origin);
    return (
      parsed.protocol === 'http:' &&
      ['127.0.0.1', 'localhost'].includes(parsed.hostname) &&
      /^\d+$/.test(parsed.port)
    );
  } catch (_) {
    return false;
  }
}
function allowLocalPreview(res, origin) {
  if (!origin) return;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');
}
function createServer(options = {}) {
  const root = options.root || path.resolve(__dirname, '..');
  const identity = serverIdentity(root);
  const control = options.control ? createLocalControl(root, identity) : null;
  let config = options.config || loadConfig(root);
  let service = options.service || createService(config, options.fetch);
  let configurationError = '';
  function refreshConfig() {
    if (options.config || options.service) return;
    try {
      const latest = loadConfig(root);
      if (JSON.stringify(latest) !== JSON.stringify(config)) {
        config = latest;
        service = createService(config, options.fetch);
      }
      configurationError = '';
    } catch (_) {
      configurationError = '模型配置读取失败，请检查 .env 中的接口地址格式';
    }
  }
  const requests = new Map();
  let active = 0;
  function json(res, status, value) {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(JSON.stringify(value));
  }
  async function readBody(req) {
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (Buffer.byteLength(body) > 32768) throw Error('请求过大');
    }
    return JSON.parse(body);
  }
  const server = http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || '';
      if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host))
        return json(res, 403, { error: '只接受本地访问' });
      const url = new URL(req.url, 'http://' + host);
      if (url.pathname === '/api/local-stop') {
        if (req.method !== 'POST' || !control?.accepts(req))
          return json(res, 403, { error: '只允许本项目启动器重启服务' });
        res.once('finish', () => {
          server.close();
          server.closeIdleConnections();
        });
        return json(res, 200, { stopping: true, instance: control.instance });
      }
      if (url.pathname.startsWith('/api/')) {
        const origin = req.headers.origin;
        if (origin && !isLocalWebOrigin(origin))
          return json(res, 403, { error: '请从本地游戏页面访问接口' });
        if (req.headers['sec-fetch-site'] === 'cross-site' && !isLocalWebOrigin(origin))
          return json(res, 403, { error: '不接受跨站调用' });
        allowLocalPreview(res, origin);
        if (req.method === 'OPTIONS') {
          res.writeHead(204, { 'Cache-Control': 'no-store' });
          return res.end();
        }
        refreshConfig();
        if (req.method === 'GET' && url.pathname === '/api/status')
          return json(res, 200, {
            ...identity,
            backendVersion: LOADED_BACKEND_VERSION,
            controllable: !!control,
            instance: control?.instance || null,
            connected: true,
            configured: !configurationError && configured(config),
            configurationError,
            features: configurationError ? {} : config.features,
            model: config.model || null,
            modelStatus: configurationError
              ? { state: 'failed', reason: configurationError }
              : service.modelStatus?.() || { state: 'untested' },
          });
        if (configurationError) return json(res, 503, { error: configurationError });
        if (
          req.method !== 'POST' ||
          !['/api/npc-dialogue', '/api/npc-decision', '/api/generate-soul-skill'].includes(
            url.pathname,
          )
        )
          return json(res, 404, { error: '接口不存在' });
        if (!String(req.headers['content-type']).startsWith('application/json'))
          return json(res, 415, { error: '需要 application/json' });
        const body = await readBody(req);
        if (
          !body ||
          typeof body.requestId !== 'string' ||
          !/^[a-zA-Z0-9_-]{8,160}$/.test(body.requestId)
        )
          return json(res, 400, { error: '请求标识无效' });
        const hash = crypto
          .createHash('sha256')
          .update(url.pathname + JSON.stringify(body))
          .digest('hex');
        const existing = requests.get(body.requestId);
        if (existing && existing.hash !== hash)
          return json(res, 409, { error: '重复请求标识的内容不同' });
        if (existing) return json(res, 200, await existing.promise);
        if (active >= 2) return json(res, 429, { error: '当前请求较多，请稍后再试' });
        active++;
        const promise = service.handle(url.pathname.slice(5), body).finally(() => active--);
        requests.set(body.requestId, { hash, promise });
        if (requests.size > 300) requests.delete(requests.keys().next().value);
        try {
          return json(res, 200, await promise);
        } catch (_) {
          requests.delete(body.requestId);
          return json(res, 400, { error: '请求数据不符合游戏规则' });
        }
      }
      if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, { error: '方法不支持' });
      let requested;
      try {
        requested = decodeURIComponent(url.pathname);
      } catch (_) {
        return json(res, 400, { error: '路径无效' });
      }
      const relative = requested === '/' ? 'index.html' : requested.slice(1);
      // 白名单静态资源。永远不提供 .env、backend、存档、测试文件或任意路径。
      if (
        !['index.html', 'styles.css'].includes(relative) &&
        !/^js\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.js$/.test(relative)
      )
        return json(res, 404, { error: '文件不存在' });
      const file = path.resolve(root, relative);
      if (!file.startsWith(path.resolve(root) + path.sep))
        return json(res, 403, { error: '路径越界' });
      const bytes = await fs.readFile(file);
      res.writeHead(200, {
        'Content-Type': relative.endsWith('.html')
          ? 'text/html; charset=utf-8'
          : relative.endsWith('.css')
            ? 'text/css; charset=utf-8'
            : 'text/javascript; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch (_) {
      if (!res.headersSent) json(res, 404, { error: '请求未完成' });
      else res.end();
    }
  });
  if (control) {
    server.once('listening', () => control.publish(server.address().port));
    server.once('close', () => control.remove());
  }
  return server;
}
if (require.main === module) {
  const config = loadConfig();
  createServer({ control: true }).listen(config.port, '127.0.0.1', () =>
    console.log(
      '魂师手札：http://127.0.0.1:' +
        config.port +
        (configured(config) ? '（模型已配置）' : '（未填写模型配置，使用本地规则）'),
    ),
  );
}
module.exports = { createServer, serverIdentity };
