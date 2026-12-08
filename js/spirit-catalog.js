// 扩展武魂图鉴。旧武魂仅补分类和别名，数值与 ID 继续沿用 data.js。
// 新增 ID 已固定；后续增加条目请使用下一个空闲 ID，不要重新编号或复用旧 ID。
// 品质和六系定位属于游戏平衡设定；进化形态独立收录，单纯别名不增加抽取权重。
const SPIRIT_QUALITY_ATTACK = Object.freeze([0.97, 1.02, 1.06, 1.1, 1.15, 1.18]);
const SPIRIT_CATALOG_GROUPS = [
  {
    name: '器武魂',
    type: '强攻',
    mark: '器',
    entries: [
      {
        id: 20,
        name: '七杀剑',
      },
      {
        id: 54,
        name: '圣剑',
        grade: 3,
      },
      {
        id: 55,
        name: '火凤剑',
        grade: 3,
      },
      {
        id: 56,
        name: '青钢剑',
        grade: 1,
      },
      {
        id: 57,
        name: '追魂剑',
        grade: 2,
        type: '敏攻',
      },
      {
        id: 19,
        name: '昊天锤',
      },
      {
        id: 58,
        name: '血魔斧',
        grade: 3,
      },
      {
        id: 59,
        name: '震天斧',
        grade: 3,
      },
      {
        id: 60,
        name: '龙杖',
        grade: 3,
      },
      {
        id: 61,
        name: '蛇矛',
        grade: 3,
      },
      {
        id: 62,
        name: '蛇杖',
        grade: 1,
      },
      {
        id: 31,
        name: '破魂枪',
      },
      {
        id: 63,
        name: '千击矛',
        grade: 3,
      },
      {
        id: 64,
        name: '海之矛',
        grade: 3,
      },
      {
        id: 65,
        name: '紫华弓',
        grade: 2,
        type: '敏攻',
      },
      {
        id: 66,
        name: '龙纹棍',
        grade: 3,
      },
      {
        id: 67,
        name: '星罗棋',
        grade: 3,
        type: '控制',
      },
      {
        id: 68,
        name: '如意盘',
        grade: 3,
        type: '辅助',
      },
      {
        id: 69,
        name: '摄魂铃',
        grade: 3,
        type: '控制',
      },
      {
        id: 70,
        name: '九凤来仪箫',
        grade: 3,
        type: '辅助',
        aliases: ['九凤来仪笛'],
      },
      {
        id: 71,
        name: '宝典',
        grade: 3,
        type: '辅助',
      },
      {
        id: 72,
        name: '三生镇魂鼎',
        grade: 3,
        type: '控制',
      },
      {
        id: 73,
        name: '时光苒钟',
        grade: 3,
        type: '控制',
      },
      {
        id: 74,
        name: '时空银盘',
        grade: 3,
        type: '控制',
      },
      {
        id: 75,
        name: '乌龙盾',
        grade: 2,
        type: '防御',
      },
      {
        id: 76,
        name: '金刚巨盾',
        grade: 3,
        type: '防御',
      },
      {
        id: 77,
        name: '灵犀盾',
        grade: 3,
        type: '防御',
      },
      {
        id: 78,
        name: '天甲盾',
        grade: 3,
        type: '防御',
      },
      {
        id: 79,
        name: '星云扇',
        grade: 3,
      },
      {
        id: 80,
        name: '星冠',
        grade: 3,
        type: '辅助',
      },
      {
        id: 81,
        name: '光环',
        grade: 2,
        type: '辅助',
      },
      {
        id: 82,
        name: '晃金绳',
        grade: 2,
        type: '控制',
      },
      {
        id: 83,
        name: '长鞭',
        grade: 1,
        type: '控制',
      },
      {
        id: 84,
        name: '迷之珠',
        grade: 2,
        type: '控制',
      },
      {
        id: 85,
        name: '雷珠',
        grade: 2,
        type: '控制',
      },
      {
        id: 86,
        name: '黑笛',
        grade: 2,
        type: '控制',
      },
      {
        id: 87,
        name: '回旋镖',
        grade: 1,
        type: '敏攻',
      },
      {
        id: 88,
        name: '璇玑伞',
        grade: 3,
        type: '防御',
      },
      {
        id: 89,
        name: '治疗权杖',
        grade: 2,
        type: '辅助',
      },
      {
        id: 90,
        name: '天星炉',
        grade: 3,
        type: '防御',
      },
      {
        id: 91,
        name: '宝石',
        grade: 1,
        type: '辅助',
      },
      {
        id: 92,
        name: '长刀',
        grade: 0,
      },
      {
        id: 93,
        name: '长棍',
        grade: 0,
      },
      {
        id: 94,
        name: '巨槌',
        grade: 0,
      },
      {
        id: 37,
        name: '月刃',
      },
      {
        id: 51,
        name: '银针',
      },
      {
        id: 95,
        name: '铸造锤',
        grade: 0,
      },
      {
        id: 96,
        name: '长矛',
        grade: 0,
      },
      {
        id: 97,
        name: '三股叉镰刀',
        grade: 0,
      },
      {
        id: 98,
        name: '锄头',
        grade: 0,
      },
      {
        id: 99,
        name: '光翎神弓',
        grade: 4,
        type: '敏攻',
      },
      {
        id: 100,
        name: '光龙匕',
        grade: 3,
        type: '敏攻',
      },
      {
        id: 101,
        name: '影龙匕',
        grade: 3,
        type: '敏攻',
      },
      {
        id: 102,
        name: '星神剑',
        grade: 4,
      },
      {
        id: 103,
        name: '星轮冰杖',
        grade: 3,
        type: '控制',
        aliases: ['星杖'],
      },
      {
        id: 104,
        name: '紫星灵弓',
        grade: 3,
        type: '敏攻',
      },
      {
        id: 105,
        name: '精灵王弓',
        grade: 4,
        type: '敏攻',
      },
      {
        id: 106,
        name: '召唤金钱',
        grade: 3,
        type: '控制',
        aliases: ['比蒙召唤金钱'],
      },
      {
        id: 107,
        name: '白龙枪',
        grade: 3,
      },
      {
        id: 108,
        name: '白龙王枪',
        grade: 4,
      },
      {
        id: 109,
        name: '玉凰琴',
        grade: 3,
        type: '辅助',
        aliases: ['翡翠玉凰琴'],
      },
      {
        id: 110,
        name: '星线',
        grade: 3,
        type: '控制',
      },
      {
        id: 1,
        name: '木杖',
      },
      {
        id: 2,
        name: '镰刀',
      },
      {
        id: 5,
        name: '铁剑',
      },
      {
        id: 9,
        name: '治愈铃',
      },
      {
        id: 13,
        name: '冰晶弓',
      },
      {
        id: 16,
        name: '七宝琉璃塔',
      },
      {
        id: 32,
        name: '盘龙棍',
      },
      {
        id: 43,
        name: '九宝琉璃塔',
      },
      {
        id: 50,
        name: '翠玉笛',
      },
      {
        id: 52,
        name: '青铜盾',
      },
      {
        id: 53,
        name: '藤木弓',
      },
    ],
  },
  {
    name: '猫型武魂',
    type: '敏攻',
    mark: '猫',
    entries: [
      {
        id: 111,
        name: '火焰狮',
        grade: 2,
        type: '强攻',
      },
      {
        id: 112,
        name: '赤金狮',
        grade: 3,
        type: '强攻',
      },
      {
        id: 113,
        name: '黄金狮王',
        grade: 4,
        type: '强攻',
      },
      {
        id: 114,
        name: '鬼豹',
        grade: 2,
      },
      {
        id: 115,
        name: '鬼影豹皇',
        grade: 4,
      },
      {
        id: 116,
        name: '巨掌黑虎',
        grade: 3,
        type: '强攻',
      },
      {
        id: 117,
        name: '金刚虎',
        grade: 3,
        type: '强攻',
      },
      {
        id: 118,
        name: '风豹',
        grade: 2,
      },
      {
        id: 119,
        name: '电狂豹',
        grade: 2,
      },
      {
        id: 120,
        name: '紫影狮',
        grade: 3,
        type: '强攻',
      },
      {
        id: 121,
        name: '墨豹',
        grade: 2,
      },
      {
        id: 122,
        name: '战虎',
        grade: 2,
        type: '强攻',
      },
      {
        id: 123,
        name: '斑斓猫',
        grade: 0,
      },
      {
        id: 12,
        name: '火豹',
      },
      {
        id: 124,
        name: '闪电豹',
        grade: 2,
      },
      {
        id: 125,
        name: '六翼魔虎',
        grade: 3,
        type: '强攻',
      },
      {
        id: 126,
        name: '血虎',
        grade: 2,
        type: '强攻',
      },
      {
        id: 127,
        name: '鬼虎',
        grade: 2,
      },
      {
        id: 10,
        name: '幽冥灵猫',
      },
      {
        id: 11,
        name: '白虎',
      },
      {
        id: 128,
        name: '黑暗魔虎',
        grade: 3,
        type: '强攻',
      },
      {
        id: 129,
        name: '幽冥狂狮',
        grade: 3,
        type: '强攻',
      },
      {
        id: 130,
        name: '炽虎',
        grade: 3,
        type: '强攻',
      },
      {
        id: 131,
        name: '虎魔猫',
        grade: 3,
      },
      {
        id: 132,
        name: '金狮',
        grade: 2,
        type: '强攻',
      },
      {
        id: 133,
        name: '金豹',
        grade: 2,
      },
      {
        id: 134,
        name: '金虎',
        grade: 2,
        type: '强攻',
      },
      {
        id: 135,
        name: '空明魔豹',
        grade: 3,
      },
      {
        id: 136,
        name: '火焰魔虎',
        grade: 3,
        type: '强攻',
      },
      {
        id: 137,
        name: '三眼金猊',
        grade: 5,
        type: '强攻',
      },
      {
        id: 138,
        name: '海豹',
        grade: 1,
      },
      {
        id: 4,
        name: '野猫',
      },
      {
        id: 46,
        name: '黑纹鬼豹',
      },
    ],
  },
  {
    name: '植物类武魂',
    type: '控制',
    mark: '植',
    entries: [
      {
        id: 0,
        name: '蓝银草',
      },
      {
        id: 42,
        name: '蓝银皇',
      },
      {
        id: 139,
        name: '碧磷九绝花',
        grade: 3,
      },
      {
        id: 140,
        name: '鬼王藤',
        grade: 3,
      },
      {
        id: 141,
        name: '暗黑蓝银草',
        grade: 3,
      },
      {
        id: 14,
        name: '九心海棠',
      },
      {
        id: 142,
        name: '天青藤',
        grade: 1,
      },
      {
        id: 143,
        name: '太阳花',
        grade: 1,
        type: '辅助',
      },
      {
        id: 144,
        name: '赤炎荆棘',
        grade: 2,
      },
      {
        id: 145,
        name: '奇茸通天菊',
        grade: 3,
      },
      {
        id: 146,
        name: '荷花',
        grade: 0,
        type: '辅助',
      },
      {
        id: 147,
        name: '孤竹',
        grade: 0,
      },
      {
        id: 148,
        name: '妖眼魔树',
        grade: 3,
      },
      {
        id: 149,
        name: '紫煌竹',
        grade: 3,
      },
      {
        id: 150,
        name: '紫影竹',
        grade: 1,
      },
      {
        id: 151,
        name: '黄金叶',
        grade: 2,
        type: '辅助',
      },
      {
        id: 152,
        name: '生命之树',
        grade: 4,
        type: '辅助',
      },
      {
        id: 153,
        name: '仙灵草',
        grade: 2,
        type: '辅助',
      },
      {
        id: 154,
        name: '雪莲',
        grade: 2,
        type: '辅助',
      },
      {
        id: 155,
        name: '金纹蓝银草',
        grade: 3,
      },
      {
        id: 156,
        name: '银纹蓝银草',
        grade: 3,
      },
      {
        id: 3,
        name: '藤蔓',
      },
      {
        id: 7,
        name: '青藤',
      },
      {
        id: 49,
        name: '海棠花',
      },
    ],
  },
  {
    name: '鸟类武魂',
    type: '敏攻',
    mark: '羽',
    entries: [
      {
        id: 157,
        name: '四眼猫鹰',
        grade: 3,
      },
      {
        id: 158,
        name: '十首火凤凰',
        grade: 5,
        type: '强攻',
      },
      {
        id: 15,
        name: '邪火凤凰',
      },
      {
        id: 159,
        name: '黑凤凰',
        grade: 3,
        type: '强攻',
      },
      {
        id: 36,
        name: '冰凤凰',
      },
      {
        id: 160,
        name: '光明凤凰',
        grade: 4,
        type: '强攻',
      },
      {
        id: 161,
        name: '风铃鸟',
        grade: 1,
      },
      {
        id: 162,
        name: '白鸽',
        grade: 0,
      },
      {
        id: 163,
        name: '天鹅',
        grade: 1,
        type: '辅助',
      },
      {
        id: 164,
        name: '翡翠天鹅',
        grade: 3,
        type: '辅助',
      },
      {
        id: 165,
        name: '长啄鹤',
        grade: 1,
      },
      {
        id: 166,
        name: '碧玉青鸟',
        grade: 3,
      },
      {
        id: 167,
        name: '火鹤',
        grade: 2,
        type: '强攻',
      },
      {
        id: 168,
        name: '雷鹰',
        grade: 3,
        type: '强攻',
      },
      {
        id: 169,
        name: '追魂燕',
        grade: 1,
      },
      {
        id: 170,
        name: '金鹰',
        grade: 2,
        type: '强攻',
      },
      {
        id: 30,
        name: '尖尾雨燕',
      },
      {
        id: 171,
        name: '闪鸟',
        grade: 1,
      },
      {
        id: 172,
        name: '电光隼',
        grade: 2,
      },
      {
        id: 173,
        name: '闪电隼',
        grade: 2,
      },
      {
        id: 174,
        name: '紫玉隼',
        grade: 3,
      },
      {
        id: 175,
        name: '银英兽',
        grade: 2,
      },
      {
        id: 176,
        name: '巨翼鹫',
        grade: 1,
        type: '强攻',
      },
      {
        id: 177,
        name: '青影神鹰',
        grade: 3,
        type: '强攻',
      },
      {
        id: 178,
        name: '剑喙蜂鸟',
        grade: 3,
      },
      {
        id: 179,
        name: '火凤凰',
        grade: 3,
        type: '强攻',
      },
    ],
  },
  {
    name: '龙类武魂',
    type: '强攻',
    mark: '龙',
    entries: [
      {
        id: 180,
        name: '金眼黑龙王',
        grade: 5,
      },
      {
        id: 17,
        name: '蓝电霸王龙',
      },
      {
        id: 181,
        name: '光明圣龙',
        grade: 4,
      },
      {
        id: 182,
        name: '黑暗圣龙',
        grade: 4,
      },
      {
        id: 48,
        name: '黄金圣龙',
      },
      {
        id: 183,
        name: '黄金龙',
        grade: 4,
      },
      {
        id: 184,
        name: '银龙',
        grade: 4,
        type: '控制',
      },
      {
        id: 185,
        name: '独角爆龙',
        grade: 3,
      },
      {
        id: 186,
        name: '海龙',
        grade: 3,
      },
      {
        id: 187,
        name: '地龙',
        grade: 1,
        type: '防御',
      },
      {
        id: 188,
        name: '红龙',
        grade: 3,
      },
      {
        id: 38,
        name: '火龙',
      },
      {
        id: 189,
        name: '赤龙',
        grade: 3,
      },
      {
        id: 190,
        name: '紫煌灭天龙',
        grade: 4,
      },
      {
        id: 191,
        name: '恐惧魔龙',
        grade: 3,
      },
      {
        id: 192,
        name: '彩虹龙',
        grade: 4,
        type: '控制',
      },
      {
        id: 193,
        name: '青炎龙',
        grade: 3,
      },
      {
        id: 194,
        name: '剑齿地龙',
        grade: 1,
        type: '防御',
      },
      {
        id: 195,
        name: '风龙',
        grade: 3,
      },
      {
        id: 196,
        name: '胭脂龙',
        grade: 3,
      },
      {
        id: 197,
        name: '吞噬龙',
        grade: 4,
      },
      {
        id: 198,
        name: '霸王龙',
        grade: 3,
      },
      {
        id: 200,
        name: '神圣巨龙',
        grade: 4,
      },
      {
        id: 201,
        name: '上古冰龙',
        grade: 4,
        type: '控制',
      },
      {
        id: 202,
        name: '光明蓝电霸王龙',
        grade: 4,
      },
      {
        id: 203,
        name: '时空之龙',
        grade: 5,
        type: '控制',
      },
      {
        id: 204,
        name: '深渊冰魔龙',
        grade: 4,
        type: '控制',
      },
      {
        id: 205,
        name: '天蓝冰噬龙',
        grade: 4,
        type: '控制',
      },
      {
        id: 206,
        name: '白龙王',
        grade: 4,
      },
      {
        id: 45,
        name: '白甲地龙',
      },
    ],
  },
  {
    name: '邪恶武魂',
    type: '控制',
    mark: '冥',
    entries: [
      {
        id: 207,
        name: '食脑兽',
        grade: 2,
      },
      {
        id: 208,
        name: '血婴',
        grade: 2,
      },
      {
        id: 209,
        name: '憎恶',
        grade: 2,
        type: '防御',
      },
      {
        id: 210,
        name: '复仇之魂',
        grade: 3,
      },
      {
        id: 211,
        name: '骷髅王',
        grade: 3,
        type: '强攻',
      },
      {
        id: 212,
        name: '巫妖',
        grade: 3,
      },
      {
        id: 18,
        name: '骨龙',
      },
      {
        id: 213,
        name: '骨龙王',
        grade: 4,
        type: '防御',
      },
      {
        id: 214,
        name: '骷髅',
        grade: 0,
        type: '强攻',
      },
      {
        id: 215,
        name: '骨杖',
        grade: 2,
        type: '敏攻',
      },
      {
        id: 216,
        name: '冥域蛇',
        grade: 2,
        type: '敏攻',
      },
      {
        id: 217,
        name: '蝎虎',
        grade: 2,
        type: '强攻',
      },
      {
        id: 218,
        name: '暗魔邪神虎',
        grade: 4,
        type: '强攻',
      },
      {
        id: 219,
        name: '血红魔傀',
        grade: 3,
      },
      {
        id: 220,
        name: '尸巫',
        grade: 3,
      },
      {
        id: 221,
        name: '僵尸',
        grade: 2,
        type: '强攻',
      },
      {
        id: 222,
        name: '恐怖骑士',
        grade: 3,
        type: '强攻',
      },
      {
        id: 223,
        name: '梦魇',
        grade: 3,
      },
      {
        id: 224,
        name: '骷髅头',
        grade: 0,
      },
      {
        id: 225,
        name: '怨灵假面',
        grade: 2,
      },
      {
        id: 226,
        name: '天蜈',
        grade: 2,
        type: '敏攻',
      },
      {
        id: 227,
        name: '幽冥剑',
        grade: 3,
        type: '敏攻',
      },
      {
        id: 228,
        name: '冥雷',
        grade: 3,
      },
      {
        id: 229,
        name: '魔蛆',
        grade: 0,
      },
      {
        id: 230,
        name: '万魂幡',
        grade: 3,
      },
      {
        id: 231,
        name: '堕落天使',
        grade: 4,
        type: '强攻',
      },
    ],
  },
  {
    name: '猿类武魂',
    type: '强攻',
    mark: '猿',
    entries: [
      {
        id: 232,
        name: '泰坦雪魔王',
        grade: 4,
        type: '防御',
      },
      {
        id: 233,
        name: '织火猴',
        grade: 3,
      },
      {
        id: 28,
        name: '大力猩猩',
      },
      {
        id: 234,
        name: '泰坦巨猿',
        grade: 4,
      },
      {
        id: 235,
        name: '大头灵猿',
        grade: 1,
      },
      {
        id: 236,
        name: '风狒狒',
        grade: 0,
      },
      {
        id: 237,
        name: '大力神猿',
        grade: 3,
      },
      {
        id: 238,
        name: '碧海灵猿',
        grade: 3,
      },
      {
        id: 239,
        name: '嗜血魔猿',
        grade: 3,
      },
      {
        id: 240,
        name: '幽灵猿',
        grade: 3,
        type: '敏攻',
      },
      {
        id: 241,
        name: '血红狒狒',
        grade: 2,
        type: '控制',
      },
      {
        id: 242,
        name: '血猿',
        grade: 1,
      },
    ],
  },
  {
    name: '狼类武魂',
    type: '敏攻',
    mark: '狼',
    entries: [
      {
        id: 243,
        name: '金狼',
        grade: 2,
        type: '强攻',
      },
      {
        id: 244,
        name: '金狼王',
        grade: 3,
        type: '强攻',
      },
      {
        id: 6,
        name: '疾风狼',
        aliases: ['疾风魔狼'],
      },
      {
        id: 245,
        name: '疾风双头狼',
        grade: 3,
      },
      {
        id: 246,
        name: '银狼',
        grade: 2,
        type: '控制',
      },
      {
        id: 247,
        name: '银月狼王',
        grade: 3,
        type: '控制',
      },
      {
        id: 248,
        name: '独狼',
        grade: 0,
      },
      {
        id: 249,
        name: '幽冥狼',
        grade: 2,
      },
      {
        id: 250,
        name: '烈火苍狼',
        grade: 2,
        type: '强攻',
      },
      {
        id: 251,
        name: '三头赤魔獒',
        grade: 3,
        type: '强攻',
      },
      {
        id: 252,
        name: '震天吼',
        grade: 3,
        type: '强攻',
      },
      {
        id: 253,
        name: '风灵狼',
        grade: 2,
        type: '控制',
      },
      {
        id: 254,
        name: '狼猿',
        grade: 2,
      },
      {
        id: 255,
        name: '紫灵狈',
        grade: 2,
      },
      {
        id: 44,
        name: '罗三炮',
      },
      {
        id: 256,
        name: '迅狼',
        grade: 1,
      },
    ],
  },
  {
    name: '熊类武魂',
    type: '防御',
    mark: '熊',
    entries: [
      {
        id: 257,
        name: '冰熊王',
        grade: 4,
      },
      {
        id: 258,
        name: '大力金刚熊',
        grade: 3,
      },
      {
        id: 259,
        name: '雪魄魔熊',
        grade: 3,
      },
      {
        id: 260,
        name: '暗金恐爪熊',
        grade: 4,
        type: '强攻',
      },
      {
        id: 261,
        name: '冰霜之熊',
        grade: 3,
      },
      {
        id: 262,
        name: '恐爪熊',
        grade: 3,
        type: '强攻',
      },
      {
        id: 263,
        name: '铁臂熊',
        grade: 2,
      },
      {
        id: 264,
        name: '金熊',
        grade: 2,
      },
      {
        id: 265,
        name: '狂暴巨熊',
        grade: 3,
        type: '强攻',
      },
      {
        id: 266,
        name: '嗜血魔熊',
        grade: 3,
        type: '强攻',
      },
      {
        id: 267,
        name: '暴金熊',
        grade: 3,
        type: '强攻',
      },
      {
        id: 268,
        name: '浣熊',
        grade: 0,
      },
    ],
  },
  {
    name: '蛇类武魂',
    type: '控制',
    mark: '蛇',
    entries: [
      {
        id: 35,
        name: '碧磷蛇皇',
      },
      {
        id: 269,
        name: '曼陀罗蛇',
        grade: 2,
      },
      {
        id: 270,
        name: '吞天蟒',
        grade: 3,
        type: '强攻',
      },
      {
        id: 271,
        name: '凤尾鸡冠蛇',
        grade: 2,
        type: '敏攻',
      },
      {
        id: 272,
        name: '美杜莎',
        grade: 3,
      },
      {
        id: 273,
        name: '九节翡翠',
        grade: 3,
      },
      {
        id: 274,
        name: '天青牛蟒',
        grade: 4,
      },
      {
        id: 275,
        name: '海蝰蛇',
        grade: 2,
      },
      {
        id: 276,
        name: '墨鳞蟒',
        grade: 2,
        type: '强攻',
      },
      {
        id: 277,
        name: '虚幻之蛇',
        grade: 3,
      },
      {
        id: 278,
        name: '森蚺',
        grade: 2,
        type: '强攻',
      },
      {
        id: 34,
        name: '碧磷蛇',
      },
    ],
  },
  {
    name: '蛛类武魂',
    type: '控制',
    mark: '蛛',
    entries: [
      {
        id: 279,
        name: '噬魂魔蛛',
        grade: 3,
      },
      {
        id: 40,
        name: '噬魂蛛皇',
      },
      {
        id: 280,
        name: '紫翼魔蛛',
        grade: 3,
      },
      {
        id: 281,
        name: '紫翼蛛皇',
        grade: 4,
      },
      {
        id: 282,
        name: '地穴魔蛛',
        grade: 3,
      },
      {
        id: 283,
        name: '人面魔蛛',
        grade: 3,
      },
      {
        id: 284,
        name: '人面蛛皇',
        grade: 4,
      },
      {
        id: 285,
        name: '死亡魔蛛',
        grade: 3,
        type: '强攻',
      },
      {
        id: 41,
        name: '死亡蛛皇',
      },
    ],
  },
  {
    name: '人形武魂',
    type: '强攻',
    mark: '灵',
    entries: [
      {
        id: 286,
        name: '双子独眼巨人',
        grade: 3,
        type: '防御',
      },
      {
        id: 287,
        name: '天使',
        grade: 2,
      },
      {
        id: 288,
        name: '治愈天使',
        grade: 2,
        type: '辅助',
      },
      {
        id: 289,
        name: '神圣天使',
        grade: 3,
      },
      {
        id: 290,
        name: '冰天雪女',
        grade: 4,
        type: '控制',
      },
      {
        id: 21,
        name: '六翼天使',
      },
      {
        id: 291,
        name: '海神',
        grade: 5,
      },
      {
        id: 292,
        name: '死灵圣法神',
        grade: 4,
        type: '控制',
      },
      {
        id: 293,
        name: '雪灵',
        grade: 3,
        type: '控制',
      },
      {
        id: 294,
        name: '食神',
        grade: 5,
        type: '食物',
      },
      {
        id: 295,
        name: '火焰领主',
        grade: 3,
      },
    ],
  },
  {
    name: '迷幻武魂',
    type: '控制',
    mark: '幻',
    entries: [
      {
        id: 296,
        name: '邪眼',
        grade: 3,
      },
      {
        id: 297,
        name: '海星',
        grade: 2,
      },
      {
        id: 298,
        name: '黑妖',
        grade: 2,
      },
      {
        id: 299,
        name: '残梦',
        grade: 3,
      },
      {
        id: 300,
        name: '鬼魅',
        grade: 3,
        type: '敏攻',
      },
      {
        id: 301,
        name: '幽灵',
        grade: 2,
        type: '敏攻',
      },
      {
        id: 302,
        name: '影子',
        grade: 0,
        type: '敏攻',
      },
      {
        id: 303,
        name: '火影',
        grade: 2,
        type: '敏攻',
      },
    ],
  },
  {
    name: '虫类武魂',
    type: '控制',
    mark: '虫',
    entries: [
      {
        id: 304,
        name: '天梦冰蚕',
        grade: 5,
      },
      {
        id: 305,
        name: '光明女神蝶',
        grade: 4,
      },
      {
        id: 306,
        name: '光明龙神蝶',
        grade: 5,
      },
      {
        id: 307,
        name: '蚁皇',
        grade: 3,
      },
      {
        id: 308,
        name: '千钧蚁',
        grade: 2,
      },
      {
        id: 309,
        name: '太阳虫',
        grade: 2,
      },
    ],
  },
  {
    name: '牛类武魂',
    type: '防御',
    mark: '牛',
    entries: [
      {
        id: 199,
        name: '饕餮神牛',
        grade: 4,
        type: '强攻',
        aliases: ['饕餮'],
      },
      {
        id: 29,
        name: '板甲巨犀',
      },
      {
        id: 310,
        name: '独角巨犀',
        grade: 3,
      },
      {
        id: 311,
        name: '铜牛',
        grade: 1,
      },
      {
        id: 312,
        name: '火云犀甲牛',
        grade: 3,
      },
      {
        id: 313,
        name: '狂犀',
        grade: 2,
        type: '强攻',
      },
      {
        id: 314,
        name: '狂牛',
        grade: 1,
        type: '强攻',
      },
      {
        id: 315,
        name: '铁角牛',
        grade: 1,
        type: '强攻',
      },
    ],
  },
  {
    name: '龟类武魂',
    type: '防御',
    mark: '龟',
    entries: [
      {
        id: 316,
        name: '玄冥龟',
        grade: 3,
      },
      {
        id: 317,
        name: '冰玄龟',
        grade: 3,
      },
      {
        id: 318,
        name: '玄龟',
        grade: 1,
      },
      {
        id: 319,
        name: '玄武',
        grade: 4,
      },
      {
        id: 320,
        name: '镜影兽',
        grade: 3,
      },
      {
        id: 321,
        name: '黄金玄武',
        grade: 5,
      },
      {
        id: 8,
        name: '铁甲龟',
      },
    ],
  },
  {
    name: '鱼类武魂',
    type: '强攻',
    mark: '鱼',
    entries: [
      {
        id: 322,
        name: '深海魔鲸',
        grade: 4,
      },
      {
        id: 323,
        name: '魔魂大白鲨',
        grade: 3,
      },
      {
        id: 324,
        name: '邪魔虎鲸',
        grade: 3,
      },
      {
        id: 325,
        name: '海马',
        grade: 1,
      },
      {
        id: 326,
        name: '人鱼',
        grade: 3,
        type: '辅助',
      },
      {
        id: 327,
        name: '魔鬼鱼',
        grade: 2,
      },
      {
        id: 328,
        name: '刺豚',
        grade: 1,
      },
      {
        id: 329,
        name: '深渊魔龙鲨',
        grade: 4,
      },
    ],
  },
  {
    name: '蝎类武魂',
    type: '控制',
    mark: '蝎',
    entries: [
      {
        id: 330,
        name: '冰碧帝皇蝎',
        grade: 4,
      },
      {
        id: 331,
        name: '粉红娘娘',
        grade: 2,
      },
      {
        id: 332,
        name: '大地之王',
        grade: 3,
        type: '强攻',
      },
    ],
  },
  {
    name: '鼠型武魂',
    type: '敏攻',
    mark: '鼠',
    entries: [
      {
        id: 333,
        name: '吸血蝙蝠',
        grade: 2,
      },
      {
        id: 334,
        name: '暗金三头蝙蝠王',
        grade: 3,
      },
      {
        id: 335,
        name: '闪电貂',
        grade: 2,
      },
      {
        id: 336,
        name: '啮齿鼬',
        grade: 1,
      },
    ],
  },
  {
    name: '星体武魂',
    type: '控制',
    mark: '星',
    entries: [
      {
        id: 337,
        name: '太阳',
        grade: 4,
        type: '强攻',
      },
      {
        id: 338,
        name: '月亮',
        grade: 4,
      },
      {
        id: 339,
        name: '天煞孤星',
        grade: 3,
      },
      {
        id: 340,
        name: '火星',
        grade: 2,
        type: '强攻',
      },
      {
        id: 341,
        name: '碎星之光',
        grade: 3,
      },
    ],
  },
  {
    name: '食物武魂',
    type: '食物',
    mark: '食',
    entries: [
      {
        id: 24,
        name: '糖豆',
      },
      {
        id: 23,
        name: '香肠',
      },
      {
        id: 342,
        name: '雪茄',
        grade: 1,
      },
      {
        id: 343,
        name: '馒头',
        grade: 0,
      },
      {
        id: 344,
        name: '橘子',
        grade: 0,
      },
      {
        id: 345,
        name: '鸡腿',
        grade: 0,
      },
      {
        id: 25,
        name: '包子',
      },
      {
        id: 26,
        name: '清露茶',
      },
      {
        id: 27,
        name: '黄金面包',
      },
    ],
  },
  {
    name: '元素武魂',
    type: '控制',
    mark: '元',
    entries: [
      {
        id: 346,
        name: '冰',
        grade: 1,
      },
      {
        id: 347,
        name: '火',
        grade: 1,
        type: '强攻',
      },
      {
        id: 348,
        name: '土',
        grade: 1,
        type: '防御',
      },
      {
        id: 349,
        name: '风',
        grade: 1,
      },
      {
        id: 350,
        name: '云',
        grade: 0,
      },
      {
        id: 351,
        name: '雪',
        grade: 1,
      },
      {
        id: 352,
        name: '雾',
        grade: 0,
      },
    ],
  },
  {
    name: '鳄类武魂',
    type: '防御',
    mark: '鳄',
    entries: [
      {
        id: 47,
        name: '金鳄',
        aliases: ['黄金鳄', '黄金鳄王'],
      },
      {
        id: 353,
        name: '麟甲兽',
        grade: 3,
      },
    ],
  },
  {
    name: '马类武魂',
    type: '敏攻',
    mark: '马',
    entries: [
      {
        id: 354,
        name: '角鳞马',
        grade: 1,
      },
      {
        id: 355,
        name: '天龙马',
        grade: 3,
      },
      {
        id: 356,
        name: '独角兽',
        grade: 3,
      },
    ],
  },
  {
    name: '兔类武魂',
    type: '敏攻',
    mark: '兔',
    entries: [
      {
        id: 357,
        name: '闪电兔',
        grade: 1,
      },
      {
        id: 22,
        name: '柔骨兔',
        aliases: ['柔骨魅兔'],
      },
      {
        id: 358,
        name: '玉兔',
        grade: 3,
      },
    ],
  },
  {
    name: '蟾类武魂',
    type: '控制',
    mark: '蟾',
    entries: [
      {
        id: 39,
        name: '三足金蟾',
      },
      {
        id: 359,
        name: '朱晴冰蟾',
        grade: 3,
      },
    ],
  },
  {
    name: '象类武魂',
    type: '防御',
    mark: '象',
    entries: [
      {
        id: 33,
        name: '钻石猛犸',
        aliases: ['钻石猛犸象'],
      },
      {
        id: 360,
        name: '皮皮象',
        grade: 0,
      },
    ],
  },
  {
    name: '狐类武魂',
    type: '控制',
    mark: '狐',
    entries: [
      {
        id: 361,
        name: '三眼魔狐',
        grade: 3,
      },
      {
        id: 362,
        name: '九尾狐',
        grade: 3,
      },
      {
        id: 363,
        name: '妖狐',
        grade: 2,
      },
    ],
  },
  {
    name: '麒麟类武魂',
    type: '强攻',
    mark: '麟',
    entries: [
      {
        id: 364,
        name: '五行麒麟',
        grade: 4,
      },
      {
        id: 365,
        name: '阴阳五行麒麟',
        grade: 5,
      },
      {
        id: 366,
        name: '天干麒麟',
        grade: 4,
      },
    ],
  },
];
const SPIRIT_CATEGORIES = Object.freeze(SPIRIT_CATALOG_GROUPS.map((group) => group.name));
const SPIRIT_NAME_INDEX = new Map();

function normalizeSpiritName(name) {
  return String(name ?? '')
    .trim()
    .replace(/\s+/g, '')
    .toLowerCase();
}

// 保存读取仍按数字 ID；名称索引用于图鉴搜索和同名/别名去重。
function findSpiritByName(name) {
  return SPIRIT_NAME_INDEX.get(normalizeSpiritName(name)) || null;
}

function filterSpiritCatalog(category = '', query = '') {
  const text = normalizeSpiritName(query);
  return SPIRITS.filter(
    (spirit) =>
      (!category || spirit.category === category) &&
      (!text ||
        [spirit.name, ...spirit.aliases].some((name) => normalizeSpiritName(name).includes(text))),
  );
}

(function registerSpiritCatalog() {
  const entries = SPIRIT_CATALOG_GROUPS.flatMap((group) =>
    group.entries.map((entry) => ({
      ...entry,
      category: group.name,
      defaultType: group.type,
      mark: group.mark,
    })),
  ).sort((a, b) => a.id - b.id);
  for (const entry of entries) {
    let spirit = SPIRITS[entry.id];
    if (spirit) {
      if (spirit.name !== entry.name) throw new Error('武魂 ID 冲突：' + entry.name);
    } else {
      if (entry.id !== SPIRITS.length || !Number.isInteger(entry.grade) || !GRADES[entry.grade])
        throw new Error('新增武魂 ID 或品质无效：' + entry.name);
      spirit = {
        id: entry.id,
        name: entry.name,
        grade: entry.grade,
        type: entry.type || entry.defaultType,
        atk: SPIRIT_QUALITY_ATTACK[entry.grade],
        mark: entry.mark,
      };
      SPIRITS.push(spirit);
    }
    spirit.category = entry.category;
    spirit.aliases = entry.aliases || [];
    for (const name of [spirit.name, ...spirit.aliases]) {
      const key = normalizeSpiritName(name);
      if (SPIRIT_NAME_INDEX.has(key)) throw new Error('武魂名称或别名重复：' + name);
      SPIRIT_NAME_INDEX.set(key, spirit);
    }
  }
  if (SPIRIT_NAME_INDEX.size < SPIRITS.length) throw new Error('武魂图鉴未完全登记');
})();
