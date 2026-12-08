import { characters } from './npc/characters.js';

// 尚未迁移为 ESM 的游戏脚本集中登记在入口中；index.html 不再维护加载顺序。
export const legacyScripts = Object.freeze([
  'js/data.js',
  'js/spirit-catalog.js',
  'js/world/map-data.js',
  'js/world/ecology.js',
  'js/shared/skill-rules.js',
  'js/ai/client.js',
  'js/world/time.js',
  'js/npc/memory.js',
  'js/npc/npc-system.js',
  'js/npc/scheduler.js',
  'js/npc/agent.js',
  'js/npc/dialogue.js',
  'js/npc/services.js',
  'js/skills/generator.js',
  'js/skills/runtime.js',
  'js/balance.js',
  'js/origins.js',
  'js/pagoda.js',
  'js/core.js',
  'js/systems.js',
  'js/market.js',
  'js/party.js',
  'js/relationships.js',
  'js/sect.js',
  'js/npc/xiaowu-combat.js',
  'js/companions.js',
  'js/combat.js',
  'js/team-combat.js',
  'js/world/save-compat.js',
  'js/world/migration.js',
  'js/world/save-transfer.js',
  'js/views-character.js',
  'js/views-battle.js',
  'js/views-academy.js',
  'js/views-social.js',
  'js/views-market.js',
  'js/views-world.js',
  'js/views-map.js',
  'js/views-ai.js',
  'js/ui.js',
]);

function loadClassicScript(file) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('../' + file, import.meta.url).href;
    script.async = false;
    script.addEventListener('load', resolve, { once: true });
    script.addEventListener('error', () => reject(new Error('脚本加载失败：' + file)), {
      once: true,
    });
    document.body.append(script);
  });
}

async function startGame() {
  if (!characters.xiaowu) throw new Error('人物书内容不完整');
  for (const file of legacyScripts) await loadClassicScript(file);
}

export const ready = startGame().catch((error) => {
  console.error(error);
  const target = document.getElementById('main-content');
  if (target)
    target.innerHTML =
      '<section class="empty"><h2>游戏加载失败</h2><p>' +
      String(error.message || error) +
      '</p><p>请通过本地服务器打开 index.html，或使用 standalone.html。</p></section>';
  throw error;
});
