// 图鉴筛选通过真实页面事件运行，不改变已经确认的武魂与魂力。
function catalogClick(id) {
  const button = { id, dataset: {}, disabled: false };
  handlers['document:click']({ target: { closest: () => button } });
}
$('soul-mode').value = 'select';
handlers['document:change']({ target: $('soul-mode') });
assert.match($('soul-category').innerHTML, /麒麟类武魂/);
assert.match($('chosen-soul').innerHTML, /阴阳五行麒麟/);
assert.match($('soul-catalog-count').textContent, /共 367 种/);

$('soul-category').value = '器武魂';
handlers['document:change']({ target: $('soul-category') });
$('soul-search').value = '星杖';
handlers['soul-search:input']();
assert.equal($('chosen-soul').value, String(findSpiritByName('星轮冰杖').id));
assert.match($('chosen-soul').innerHTML, /星轮冰杖（星杖）/);
assert.match($('soul-catalog-count').textContent, /当前匹配 1 种/);
catalogClick('confirm-soul');
assert.equal(draftSoul().name, '星轮冰杖');
catalogClick('talent-roll');
const selectedDraft = rolled;
const selectedTalent = rolled.talent;

$('soul-category').value = '麒麟类武魂';
$('soul-search').value = '';
handlers['document:change']({ target: $('soul-category') });
assert.match($('chosen-soul').innerHTML, /五行麒麟/);
assert.ok(!/星轮冰杖/.test($('chosen-soul').innerHTML));
assert.equal(rolled, selectedDraft);
assert.equal(rolled.talent, selectedTalent);

$('soul-search').value = '没有这种武魂';
handlers['soul-search:input']();
assert.equal($('chosen-soul').value, '');
assert.equal($('confirm-soul').disabled, true);
catalogClick('confirm-soul');
assert.equal(rolled, selectedDraft, '无结果时不能把空值误转成蓝银草 ID 0');

$('soul-search').value = '阴阳';
handlers['soul-search:input']();
assert.equal($('confirm-soul').disabled, false);
catalogClick('confirm-soul');
assert.equal(draftSoul().name, '阴阳五行麒麟');
assert.equal(rolled.talent, null, '确认新武魂后重新决定魂力');
assert.match($('roll-result').innerHTML, /麒麟类武魂/);
assert.match($('roll-result').innerHTML, /神话品质/);
catalogClick('talent-roll');
assert.equal(rolled.talent, 20);
console.log('SPIRIT CATALOG UI PASS: 分类、别名搜索、无结果保护、自选与魂力重抽');
