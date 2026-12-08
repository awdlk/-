function aiHTML() {
  return (
    '<div class="section-heading"><div><span class="eyebrow">MODEL CONNECTION</span><h2>模型连接</h2></div></div><section class="academy-current"><h3>' +
    esc(AI_CLIENT.connectionNotice || '正在自动连接模型后端…') +
    '</h3><p>每次游玩请双击源码目录中的 <strong>启动游戏.cmd</strong>：自动启动本地服务、读取已保存的模型配置并打开游戏。电脑重启后也使用这个入口，无需重复填写 Key。</p><p>页面会自动检测连接，断线后每 5 秒重试；恢复联网或切回窗口时立即检测。检测只访问本机，不消耗模型额度。后台连接正常表示配置可用，服务商的鉴权、额度和网络状态会在实际调用时确认。</p><p>首次使用请在 <code>.env</code> 中填写 <code>LLM_API_KEY</code>、<code>LLM_BASE_URL</code> 和 <code>LLM_MODEL</code>。保存后的配置会自动重新读取。Key 只在后端使用，不会写入网页或存档。</p><p>直接双击 standalone.html 仍是离线模式；浏览器页面不能自行启动电脑上的程序。文件页面、Live Server 和本地服务的存档按地址分别保存，可通过下方导出 / 导入转移角色。</p><p>聊天：' +
    (aiEnabled('dialogue') ? '模型' : '本地') +
    ' · 新魂技：' +
    (aiEnabled('skills') ? '模型生成并校验' : '本地定型') +
    ' · 自主日程：' +
    (aiEnabled('decisions') ? '本地规则 + 半年一次模型建议' : '本地规则') +
    '</p><p><strong>' +
    esc(aiModelStatusText()) +
    '</strong></p>' +
    (AI_CLIENT.modelStatus.state === 'failed'
      ? '<p>' + esc(AI_CLIENT.modelStatus.reason) + '</p>'
      : '') +
    '<button data-ai-check="true">检测本地后端状态</button><p class="muted">' +
    esc(AI_CLIENT.notice) +
    '</p><p class="muted">网络失败或模型响应不合规时自动回到本地规则。已定型魂技不因连接模型而重抽。开启模型时，当前对话、角色公开状态和少量相关记忆会发送到你配置的服务商。</p></section><section class="academy-current"><h3>转移角色存档</h3><button data-export-save="true">导出存档 JSON</button><label class="field-label" for="import-save">选择存档文件（导入前可先导出备份）</label><input id="import-save" type="file" accept="application/json,.json"><button data-import-save="true">读取并预览</button><p class="muted">导入先显示角色摘要，确认后再覆盖当前角色。</p></section>'
  );
}
