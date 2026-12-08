// API Key 只由 Node 后端读取，静态服务器不会公开本目录或 .env。
const fs = require('node:fs');
const path = require('node:path');
function loadConfig(root = path.resolve(__dirname, '..'), env = process.env) {
  const values = {};
  const file = path.join(root, '.env');
  if (fs.existsSync(file))
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^([A-Z_]+)\s*=\s*(.*)$/);
      if (match) values[match[1]] = match[2].trim().replace(/^(["'])(.*)\1$/, '$2');
    }
  const read = (key, fallback = '') => env[key] ?? values[key] ?? fallback;
  const baseURL = read('LLM_BASE_URL').replace(/\/+$/, '');
  if (baseURL) {
    const url = new URL(baseURL);
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.protocol !== 'https:' &&
        !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
    )
      throw Error('LLM_BASE_URL 必须为 HTTPS 地址，或本机 HTTP 地址');
  }
  return {
    apiKey: read('LLM_API_KEY'),
    baseURL,
    model: read('LLM_MODEL'),
    port: Math.max(1024, Math.min(65535, Number(read('PORT', '8787')) || 8787)),
    timeout: 20000,
    features: {
      dialogue: read('LLM_DIALOGUE', 'true') === 'true',
      skills: read('LLM_SKILLS', 'true') === 'true',
      decisions: read('LLM_DECISIONS', 'false') === 'true',
    },
  };
}
module.exports = { loadConfig };
