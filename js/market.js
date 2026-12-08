// 本地游戏商城：金魂币交易，没有网络支付。所有扣款、库存与拍卖托管都写入同一存档。
const MARKET_CITIES = {
  village: {
    name: '村口杂货铺',
    tier: 0,
  },
  nuoding: {
    name: '诺丁商街',
    tier: 1,
  },
  sotuo: {
    name: '索托商会',
    tier: 2,
  },
  forest: {
    name: '营地补给站',
    tier: 2,
  },
  tiandou: {
    name: '天斗商会',
    tier: 3,
    auction: true,
  },
  wuhun: {
    name: '武魂城商会',
    tier: 4,
    auction: true,
  },
};

// 地图新增城镇不需要再复制一整份商城配置：默认等级由当地准入魂力推导。
// 少数拥有大型商会的城市只在这里声明额外功能。
function marketCity(id = s.location) {
  if (MARKET_CITIES[id]) return MARKET_CITIES[id];
  const location = LOCS.find((entry) => entry.id === id) || LOCS[0],
    tier =
      location.minLv >= 60
        ? 4
        : location.minLv >= 35
          ? 3
          : location.minLv >= 20
            ? 2
            : location.minLv >= 5
              ? 1
              : 0;
  return {
    name: location.name + '商会',
    tier,
    auction: ['gengxin', 'xingluo'].includes(id),
  };
}

function initMarket() {
  if (!s.market || typeof s.market !== 'object') s.market = {};
  if (!s.market.stock) s.market.stock = {};
  if (!s.market.auctions) s.market.auctions = {};
}

function itemName(item) {
  if (item.kind === 'herb') return '疗伤草药';
  if (item.kind === 'plant') return HERB_BOOK.find((p) => p.id === item.id)?.name || '未知药材';
  const slot = BONE_SLOTS.find((slot) => slot.id === item.slot);
  return item.years.toLocaleString() + ' 年' + (slot?.name || '') + '魂骨';
}

function itemBasePrice(item) {
  if (item.kind === 'herb') return 20;
  if (item.kind === 'plant') {
    const plant = HERB_BOOK.find((p) => p.id === item.id);
    return plant.price || (plant.rarity === 4 ? 6000 : 2800);
  }
  return Math.round(320 + Math.pow(item.years / 1000, 0.7) * 350);
}

function buyPrice(item) {
  return Math.ceil(itemBasePrice(item) * (1 - bgMod('discount')));
}

function sellPrice(item) {
  return Math.floor(itemBasePrice(item) * 0.4);
}

function marketQuantity(quantity) {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 99;
}

function shopStock() {
  initMarket();
  const year = Math.floor(s.total / WORLD_CALENDAR.actionsPerYear);
  const city = marketCity();
  let stock = s.market.stock[s.location];
  if (!stock || stock.year !== year) {
    stock = {
      year,
      bones: [],
    };
    if (city.tier >= 1) {
      const years = [0, 1000, 3000, 10000, 30000][city.tier];
      stock.bones = [0, 1].map((index) => ({
        id: s.location + '-' + year + '-' + index,
        kind: 'bone',
        years,
        slot: BONE_SLOTS[(year + index + city.tier) % 6].id,
        sold: false,
      }));
    }
    s.market.stock[s.location] = stock;
  }
  return stock;
}

function grantMarketItem(item, quantity = 1) {
  if (item.kind === 'herb') s.herbs += quantity;
  else if (item.kind === 'plant') addPlant(item.id, quantity);
  else grantBone(item.years, '商城 / 拍卖行', item.slot);
}

function buyMarketItem(id, quantity = 1) {
  if (!freeAction() || !marketQuantity(quantity)) return false;
  let item;
  if (id === 'herb')
    item = {
      kind: 'herb',
    };
  else if (id.startsWith('plant:')) {
    const plant = HERB_BOOK.find((p) => p.id === id.slice(6) && p.price > 0);
    if (!plant) return false;
    item = {
      kind: 'plant',
      id: plant.id,
    };
  } else {
    item = shopStock().bones.find((bone) => bone.id === id);
    if (!item || item.sold || quantity !== 1) return false;
  }
  const price = buyPrice(item) * quantity;
  if (s.gold < price) {
    message = '金魂币不足。';
    return false;
  }
  s.gold -= price;
  if (item.kind === 'bone') item.sold = true;
  grantMarketItem(item, quantity);
  message = '买入 ' + itemName(item) + ' ×' + quantity + '，花费 ' + price + ' 金魂币。';
  log(message);
  return true;
}

function sellMarketItem(kind, id, quantity = 1) {
  if (!freeAction() || !marketQuantity(quantity)) return false;
  let item;
  if (kind === 'herb') {
    if (s.herbs < quantity) return false;
    item = {
      kind,
    };
    s.herbs -= quantity;
  } else if (kind === 'plant') {
    if (!HERB_BOOK.some((p) => p.id === id) || !(s.plants[id] >= quantity)) return false;
    item = {
      kind,
      id,
    };
    s.plants[id] -= quantity;
  } else if (kind === 'bone') {
    const bone = s.bones.find((bone) => bone.id === id);
    if (!bone || quantity !== 1 || Object.values(s.equipped).includes(id)) return false;
    item = {
      kind,
      slot: bone.slot,
      years: bone.years,
    };
    s.bones = s.bones.filter((bone) => bone.id !== id);
  } else return false;
  const price = sellPrice(item) * quantity;
  s.gold += price;
  message = '卖出 ' + itemName(item) + ' ×' + quantity + '，获得 ' + price + ' 金魂币。';
  log(message);
  return true;
}

function auctionLots() {
  initMarket();
  if (!marketCity().auction) return [];
  const season = Math.floor(s.total / WORLD_CALENDAR.actionsPerYear);
  let sale = s.market.auctions[s.location];
  if (!sale || sale.season !== season) {
    if (sale) for (const lot of sale.lots) while (lot.status === 'open') advanceAuction(lot);
    const city = s.location;
    const herbs = HERB_BOOK.filter((plant) => plant.kind === 'immortal');
    const items = [
      {
        kind: 'plant',
        id: herbs[(season + (city === 'wuhun' ? 2 : 0)) % herbs.length].id,
      },
      {
        kind: 'bone',
        years: city === 'wuhun' ? 80000 : 30000,
        slot: BONE_SLOTS[season % 6].id,
      },
      {
        kind: 'plant',
        id: 'lingzhi',
      },
    ];
    sale = {
      season,
      lots: items.map((item, index) => {
        const value = itemBasePrice(item);
        return {
          id: city + '-' + season + '-' + index,
          item,
          price: Math.round(value * 0.7),
          increment: Math.max(10, Math.round(value * 0.08)),
          rivalLimit: Math.round(value * (1 + Math.random() * 0.55)),
          round: 0,
          bidder: 'none',
          escrow: 0,
          status: 'open',
          expires: s.total + 8,
        };
      }),
    };
    s.market.auctions[city] = sale;
  }
  return sale.lots;
}

function refundAuction(lot) {
  s.gold += lot.escrow || 0;
  lot.escrow = 0;
}

function settleAuction(lot) {
  if (lot.status !== 'open') return;
  if (lot.bidder === 'player') {
    lot.status = 'won';
    lot.escrow = 0;
    grantMarketItem(lot.item);
    log('拍卖成交：以 ' + lot.price + ' 金魂币获得「' + itemName(lot.item) + '」。', 'level');
  } else {
    refundAuction(lot);
    lot.status = lot.bidder === 'npc' ? 'lost' : 'unsold';
    log(
      '拍卖结束：「' +
        itemName(lot.item) +
        '」' +
        (lot.bidder === 'npc' ? '由其他竞拍者获得。' : '流拍。'),
    );
  }
}
/** 每件拍品最多三轮。竞争者预算在生成拍品时固定，刷新不会改变结果。 */

function advanceAuction(lot) {
  if (lot.status !== 'open') return false;
  lot.round++;
  const rivalBid = lot.price + lot.increment;
  if (rivalBid <= lot.rivalLimit) {
    refundAuction(lot);
    lot.price = rivalBid;
    lot.bidder = 'npc';
  }
  if (lot.round >= 3) settleAuction(lot);
  return true;
}

function auctionAction(id, action) {
  if (!freeAction() || !marketCity().auction) return false;
  const lot = auctionLots().find((lot) => lot.id === id);
  if (!lot || lot.status !== 'open') return false;
  if (action === 'bid') {
    if (lot.bidder === 'player') return false;
    const price = lot.price + lot.increment;
    if (s.gold < price) return false;
    s.gold -= price;
    lot.escrow = price;
    lot.price = price;
    lot.bidder = 'player';
  } else if (action !== 'wait') return false;
  advanceAuction(lot);
  message =
    lot.status === 'won'
      ? '竞拍成功，物品已入库。'
      : lot.status === 'lost'
        ? '竞拍结束，未成交款项已退回。'
        : lot.bidder === 'player'
          ? '目前领先，可以等待下一轮落槌。'
          : '其他竞拍者出价更高，托管金币已退回。';
  return true;
}

function marketTick() {
  initMarket();
  for (const sale of Object.values(s.market.auctions)) {
    for (const lot of sale.lots || [])
      if (lot.status === 'open' && s.total >= lot.expires) {
        while (lot.status === 'open') advanceAuction(lot);
      }
  }
}
