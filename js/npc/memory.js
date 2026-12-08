// 最近交谈用于上下文衔接，长期记忆按重要性保存；不无限累积原文。
function rememberNPC(n, text, importance = 2, tag = 'shared') {
  n.memories ||= [];
  const entry = {
    tick: s.world.tick,
    age: npcAge(n),
    text: String(text).slice(0, 220),
    importance: clamp(importance, 1, 5),
    tag,
  };
  if (n.memories.some((old) => old.text === entry.text && old.tick === entry.tick)) return;
  n.memories.push(entry);
  n.memories = n.memories
    .sort((a, b) => (b.importance || 1) - (a.importance || 1) || b.tick - a.tick)
    .slice(0, 24);
}
function relevantNPCMemories(n) {
  return (n.memories || [])
    .slice()
    .sort(
      (a, b) =>
        (b.importance || 1) * 20 +
        (b.tick || 0) / 24 -
        ((a.importance || 1) * 20 + (a.tick || 0) / 24),
    )
    .slice(0, 6)
    .map((memory) => memory.text);
}
function rememberDialogue(n, role, text) {
  n.dialogue ||= [];
  n.dialogue.push({ role, text: String(text).slice(0, 800), tick: s.world.tick });
  n.dialogue = n.dialogue.slice(-8);
}
