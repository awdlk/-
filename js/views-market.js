// 商城视图与界面事件分开，方便修改商品排版。

function marketItemDescription(item) {
  if (item.kind === 'herb') return '每株固定恢复 ' + herbHealing() + ' 生命。';
  if (item.kind === 'plant') return HERB_BOOK.find((plant) => plant.id === item.id).desc;
  const bone = {
    slot: item.slot,
    years: item.years,
  };
  return bonePassive(bone) + '；炼化后获得「' + boneSkill(bone).skill + '」。';
}

function marketHTML() {
  const city = marketCity();
  const stock = shopStock();
  const busy = !freeAction();
  const commodities = [
    {
      id: 'herb',
      kind: 'herb',
    },
    ...HERB_BOOK.filter((plant) => plant.price > 0).map((plant) => ({
      kind: 'plant',
      id: plant.id,
    })),
  ];
  const buyCard = (item) => {
    const id = item.kind === 'plant' ? 'plant:' + item.id : item.id;
    const price = buyPrice(item);
    return (
      '<article class="skill-card"><h3>' +
      itemName(item) +
      '</h3><p>' +
      marketItemDescription(item) +
      '</p><strong>' +
      price +
      ' 金魂币</strong><div class="inline-buttons">' +
      (item.kind === 'bone' ? [1] : [1, 5, 10])
        .map(
          (quantity) =>
            '<button data-market-buy="' +
            id +
            '" data-quantity="' +
            quantity +
            '" ' +
            (busy || item.sold || s.gold < price * quantity ? 'disabled' : '') +
            '>' +
            (item.sold ? '本期售罄' : '买入 ×' + quantity + ' · ' + price * quantity) +
            '</button>',
        )
        .join('') +
      '</div></article>'
    );
  };
  const sellRows = [
    {
      kind: 'herb',
      id: '',
      amount: s.herbs,
    },
    ...HERB_BOOK.map((plant) => ({
      kind: 'plant',
      id: plant.id,
      amount: s.plants[plant.id] || 0,
    })),
    ...s.bones.map((bone) => ({
      kind: 'bone',
      id: bone.id,
      slot: bone.slot,
      years: bone.years,
      amount: 1,
      equipped: Object.values(s.equipped).includes(bone.id),
    })),
  ].filter((item) => item.amount > 0);
  return (
    '<div class="section-heading"><div><span class="eyebrow">MARKET & AUCTION</span><h2>' +
    city.name +
    '</h2></div><strong>' +
    s.gold +
    ' 金魂币</strong></div>' +
    '<p class="intro">买卖不消耗经历。药品常备，魂骨库存每年（24 次经历）更新一次；所有闲置物品以标价的 40% 收购。魂环不出售，装备中的魂骨不可卖出。</p>' +
    '<div class="skill-grid">' +
    commodities.concat(stock.bones).map(buyCard).join('') +
    '</div>' +
    '<h3 class="inventory-title">出售物品</h3><div class="sale-list">' +
    (sellRows.length
      ? sellRows
          .map(
            (item) =>
              '<article><div><b>' +
              itemName(item) +
              '</b><small>持有 ' +
              item.amount +
              ' · 单价 ' +
              sellPrice(item) +
              ' 金魂币' +
              (item.equipped ? ' · 正在装备' : '') +
              '</small></div><div class="inline-buttons">' +
              [1, 5, 10]
                .filter((q) => q <= item.amount)
                .map(
                  (quantity) =>
                    '<button data-market-sell="' +
                    item.kind +
                    '" data-item-id="' +
                    item.id +
                    '" data-quantity="' +
                    quantity +
                    '" ' +
                    (busy || item.equipped ? 'disabled' : '') +
                    '>卖出 ×' +
                    quantity +
                    ' · +' +
                    sellPrice(item) * quantity +
                    '</button>',
                )
                .join('') +
              '</div></article>',
          )
          .join('')
      : '<p class="muted">暂时没有可出售的物品。</p>') +
    '</div>' +
    (city.auction
      ? auctionHTML()
      : '<div class="academy-current"><h3>拍卖行</h3><p>天斗城和武魂城开放拍卖行，可竞拍仙草与高年限魂骨。</p></div>')
  );
}

function auctionHTML() {
  const lots = auctionLots();
  return (
    '<h3 class="inventory-title">城市拍卖行 · 三轮竞价</h3><p class="intro">出价后金币暂存，遭超价立即退款，成交后扣款并入库。每次出价或等待推进一轮；每件最多三轮。离场不会刷新拍品，8 次经历后自动完成余下轮次；拍品每年（24 次经历）更新。</p><div class="skill-grid">' +
    lots
      .map((lot) => {
        const open = lot.status === 'open';
        const status = {
          won: '你已拍得',
          lost: '他人成交',
          unsold: '流拍',
          open:
            lot.bidder === 'player'
              ? '你暂时领先'
              : lot.bidder === 'npc'
                ? '其他买家领先'
                : '等待首拍',
        }[lot.status];
        return (
          '<article class="skill-card"><span class="eyebrow">第 ' +
          lot.round +
          ' / 3 轮 · ' +
          status +
          '</span><h3>' +
          itemName(lot.item) +
          '</h3><p>' +
          marketItemDescription(lot.item) +
          '</p><p>当前价格 <b>' +
          lot.price +
          '</b> · 加价 ' +
          lot.increment +
          '<br>托管 ' +
          lot.escrow +
          ' 金魂币 · ' +
          Math.max(0, lot.expires - s.total) +
          ' 次经历后结算</p><div class="inline-buttons"><button data-auction="bid" data-lot="' +
          lot.id +
          '" ' +
          (!open || !freeAction() || lot.bidder === 'player' || s.gold < lot.price + lot.increment
            ? 'disabled'
            : '') +
          '>出价 ' +
          (lot.price + lot.increment) +
          '</button><button data-auction="wait" data-lot="' +
          lot.id +
          '" ' +
          (!open || !freeAction() ? 'disabled' : '') +
          '>等待下一轮</button></div></article>'
        );
      })
      .join('') +
    '</div>'
  );
}

function stageTableHTML() {
  return (
    '<details class="stage-reference"><summary>魂士至封号斗罗 · 境界与六系基础数值</summary><p>境界采用十级分段；攻防生命是本游戏数值。段内逐级插值，缺环时不能提前获得完整下一境界属性。下表为系别修正前的起点。</p><div class="table-scroll"><table><thead><tr><th>境界</th><th>等级起点</th><th>生命</th><th>攻击</th><th>防御</th><th>速度</th><th>精力</th></tr></thead><tbody>' +
    SOUL_STAGES.map(
      (stage) =>
        '<tr><td>' +
        stage.name +
        '</td><td>' +
        stage.level +
        '</td><td>' +
        stage.hp +
        '</td><td>' +
        stage.attack +
        '</td><td>' +
        stage.defense +
        '</td><td>' +
        stage.speed +
        '</td><td>' +
        stage.mp +
        '</td></tr>',
    ).join('') +
    '</tbody></table><table><thead><tr><th>系别</th><th>攻击</th><th>防御</th><th>速度</th><th>生命</th><th>精力</th></tr></thead><tbody>' +
    Object.entries(TYPES)
      .map(
        ([name, type]) =>
          '<tr><td>' +
          name +
          '</td>' +
          ['atk', 'def', 'speed', 'hp', 'mp']
            .map((key) => '<td>×' + type[key].toFixed(2) + '</td>')
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table></div></details>'
  );
}
