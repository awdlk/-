// 本机启动器控制：不保存 API Key，不使用 PID 杀进程，也不允许网页调用。
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function backendVersion() {
  const files = fs
    .readdirSync(__dirname)
    .filter((name) => name.endsWith('.cjs'))
    .sort();
  const hash = crypto.createHash('sha256');
  for (const file of files) hash.update(file).update(fs.readFileSync(path.join(__dirname, file)));
  hash.update(fs.readFileSync(path.join(__dirname, '../js/shared/skill-rules.js')));
  return hash.digest('hex').slice(0, 24);
}

function controlFile(root, port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('控制端口无效');
  return path.join(root, 'backend', '.cache', 'control-' + port + '.json');
}

function createLocalControl(root, identity) {
  const instance = crypto.randomBytes(16).toString('hex');
  const token = crypto.randomBytes(32).toString('hex');
  let file;
  return {
    instance,
    publish(port) {
      file = controlFile(root, port);
      fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
      fs.writeFileSync(file, JSON.stringify({ ...identity, instance, token }), { mode: 0o600 });
    },
    accepts(req) {
      const supplied = req.headers['x-local-control-token'];
      return (
        ['127.0.0.1', '::ffff:127.0.0.1', '::1'].includes(req.socket.remoteAddress) &&
        !req.headers.origin &&
        !req.headers['sec-fetch-site'] &&
        req.headers['x-local-control-instance'] === instance &&
        typeof supplied === 'string' &&
        /^[a-f0-9]{64}$/.test(supplied) &&
        crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(token))
      );
    },
    remove() {
      try {
        if (file && JSON.parse(fs.readFileSync(file, 'utf8')).instance === instance)
          fs.unlinkSync(file);
      } catch (_) {}
    },
  };
}

function readControl(root, port, status) {
  try {
    const control = JSON.parse(fs.readFileSync(controlFile(root, port), 'utf8'));
    if (
      status.controllable === true &&
      control.service === status.service &&
      control.project === status.project &&
      control.instance === status.instance &&
      /^[a-f0-9]{64}$/.test(control.token)
    )
      return control;
  } catch (_) {}
  return null;
}

module.exports = { backendVersion, createLocalControl, readControl };
