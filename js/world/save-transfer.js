let pendingImport = null;
function exportCharacter() {
  if (!s) return false;
  const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = url;
  link.download = '魂师手札-' + s.name.replace(/[^\p{L}\p{N}_-]/gu, '') + '.json';
  link.click();
  URL.revokeObjectURL(url);
  return true;
}
async function previewCharacterImport(file) {
  if (!file || file.size > 3000000 || AI_CLIENT.dialogueBusy) {
    message = '请选择小于 3 MB 的角色存档。';
    return false;
  }
  try {
    const candidate = JSON.parse(await file.text());
    if (!validState(candidate)) throw Error('无效存档');
    pendingImport = candidate;
    modal(
      '导入角色预览',
      '<p>角色：' +
        esc(candidate.name) +
        ' · ' +
        candidate.age +
        ' 岁 · ' +
        candidate.level +
        ' 级<br>魂环 ' +
        candidate.rings.length +
        ' 枚 · 规则版本 ' +
        (candidate.rulesRev || 2) +
        '</p><p>确认后覆盖此页面的当前角色。旧规则存档会迁移到每年 24 次经历。</p><button data-confirm-import="true">确认导入此角色</button>',
    );
    return true;
  } catch (_) {
    pendingImport = null;
    message = '无法读取这个存档，当前角色没有改变。';
    notify();
    return false;
  }
}
function confirmCharacterImport() {
  if (!pendingImport || AI_CLIENT.dialogueBusy) return false;
  const previous = s;
  try {
    s = pendingImport;
    normalizeCurrentSave();
  } catch (_) {
    s = previous;
    pendingImport = null;
    message = '存档内部数据不完整，已保留当前角色。';
    return false;
  }
  pendingImport = null;
  screen = 'journey';
  $('modal').close();
  save();
  render();
  return true;
}
