/* ==========================================================================
   明珠宇宙 · MINGZHU VERSE —— 内容与素材配置
   --------------------------------------------------------------------------
   团队只需要改这一个文件：
   · 文案：直接改中文字符串
   · 3D 模型：把 .glb 放进 assets/models/，把对应盒子的 model 填成路径
   · 语音：把 .mp3 放进 assets/voice/，填进 hotspots[].voice / reality.voice
   · 音效和配乐：放进 assets/audio/，在 AUDIO 里改文件名、音量、起止时间
   · 图片：真人照片、二维码放进 assets/img/，填进 PERSON
   · 系统播报：机器人旁白的台词在 SYS 里，音频在 assets/voice/sys/
   · 全息弹窗：热区里写 card 就会在旁边投一张图，图放 assets/img/cyber/
   · ai: true 表示这句是 AI 复刻的声音，字幕上会自动带标注
   · 彩蛋道具：热区里写 prop 就会在手办旁边摆一个道具（造型在 js/eggs.js），戳它放 voice
   留空（null）的素材会自动使用代码生成的占位效果，不会报错。
   ========================================================================== */

/* 生成的声音总开关。ai：复刻韩明珠音色的台词；sys：系统小机器人播报。
   改成 false，对应的声音立刻全部停用（台词退回成只有字幕的气泡），她本人的录音不受影响。 */
export const VOICE = { ai: true, sys: true };

export const PERSON = {
  name: '韩明珠',
  nameEn: 'HAN MINGZHU',
  photo: null,            // 例：'assets/img/mingzhu.jpg'（竖版 3:4 最佳）
  qr: null,               // 例：'assets/img/wechat-qr.png'
  intro: [
    '低马尾，银框方眼镜。',
    '外表慢热高冷，熟了停不下来。',
    '23:00 准时断电，折耳根一生黑。',
    '每天跑五六公里，只为食堂橘子。',
  ],
  closing: '以后的事我们以后再聊，明珠周刊祝您周末愉快。',
  qrHint: '扫码加好友，备注「我拆到你了」',
  voice: 'assets/voice/ending.mp3',   // 进结尾页时播放，点照片可以重听
};

export const SITE = {
  title: '明珠宇宙',
  titleEn: 'MINGZHU VERSE',
  slogan: '外表慢热高冷，内核是每天靠食堂橘子续航的抽象派玩家。',
  ssrRate: 0.1,           // SSR 掉落率
};

/* 音效和配乐。vol 音量倍数（原文件响度差很多，这里拉平），from 从第几秒开始放，
   len 放多长，fade 结尾淡出；配乐 end 是循环点。时间单位都是秒。 */
export const AUDIO = {
  music: {
    stage: { src: 'assets/audio/bgm-stage.mp3', vol: 0.4, end: 160 },   // 主舞台
    radio: { src: 'assets/audio/bgm-radio.mp3', vol: 0.42, end: 193.9 },    // 现实卡、结尾页、海报页
  },
  sfx: {
    hover:     { src: 'assets/audio/hover.mp3', vol: 45, from: 0.88, len: 1.1, fade: 0.4 },     // 鼠标停在按钮 / 盲盒上
    tick:      { src: 'assets/audio/click.mp3', vol: 2.6, from: 0.215, len: 0.15, fade: 0.05 }, // 点按钮
    flip:      { src: 'assets/audio/click.mp3', vol: 2.6, from: 0.12, len: 1.2, fade: 0.4 },    // 切换宇宙 / 翻页
    shake:     { src: 'assets/audio/shake.mp3', vol: 0.7, from: 0.12, len: 1.45, fade: 0.15 },  // 摇一摇
    lidPop:    { src: 'assets/audio/lid-pop.mp3', vol: 6.5, from: 0.16, len: 1.5, fade: 0.4 },  // 盒盖弹开
    reveal:    { src: 'assets/audio/reveal.mp3', vol: 1.5, from: 0.4, len: 2.6, fade: 0.5 },   // 常规款揭晓
    revealSsr: { src: 'assets/audio/reveal-ssr.mp3', vol: 0.7, from: 0.03, len: 3.95, fade: 1 },// 隐藏款揭晓
    alert:     { src: 'assets/audio/alert-voice.mp3', vol: 1.6, from: 0.26, len: 3.4, fade: 0.1 },// 折耳根警报，后面接配音
    snap:      { src: 'assets/audio/shutter.mp3', vol: 0.8, from: 0.12, len: 1.1, fade: 0.3 },  // 维港拍照
    shutter:   { src: 'assets/audio/shutter.mp3', vol: 0.8, from: 0.12, len: 3, fade: 0.2 },    // 海报出片
  },
};

/* 系统播报：一个一本正经的小机器人旁白，不是她的声音。
   摇一摇、拆开、解锁、打印等时刻自动放；hotspots 里的 pre / post 也可以写这里的名字，接在她说话的前面或后面。 */
const sys = (file, text) => ({ src: VOICE.sys ? `assets/voice/sys/${file}.mp3` : null, text });
export const SYS = {
  enter_cyber: sys('enter_cyber', '欢迎来到赛博纪元。请看管好您的折耳根。'),
  enter_y2036: sys('enter_y2036', '时间已快进十年。她还是不吃折耳根。'),
  shake_again: sys('shake_again', '别摇了，她在里面晕车。'),
  idle:        sys('idle', '还在犹豫？盒子里的人都等困了。'),
  ssr:         sys('ssr', '检测到隐藏款。你今天的运气，到此为止。'),
  pair:        sys('pair', '配对成功。说明书已解锁，请遵医嘱使用。'),
  take:        sys('take', '一键端盒。共计韩明珠一只，请签收。'),
  pass:        sys('pass', '正在打印。结果仅供参考，本系统概不负责。'),
  alert:       { sfx: 'alert', text: '警告！检测到折耳根，系统已自动弹射。' },   // 用组里做好的警报音
  review:      sys('review', '丢脸复盘会，现在开始。'),
  cloud:       sys('cloud', '检测到内耗，正在更换天气。'),
  recheck:     sys('recheck', '十年过去，复查一次立场。'),
  ktv:         sys('ktv', '本系统没有耳朵，不予评价。'),
};
/* 每个盒子自己的两句：hint_盒子 是摇一摇的线索，open_盒子 是拆开时的报幕 */
export const sysOf = (kind, def) => sys(`${kind}_${def.id.replace('-', '_')}`, kind === 'hint' ? def.hint : `恭喜，拆出${def.name}一只。`);

/* 两个宇宙（系列） */
export const WORLDS = {
  cyber: {
    id: 'cyber',
    series: '01',
    name: '赛博纪元',
    nameEn: 'CYBER ERA',
    code: 'EARTH-2077',
    headline: '脑洞满级版',
    headlineEn: 'IMAGINATION MAXED OUT',
    tagline: '把她的生活小事，一本正经地放大到星际级别。',
  },
  y2036: {
    id: 'y2036',
    series: '02',
    name: '2036 · 十年后',
    nameEn: 'TEN YEARS LATER',
    code: 'ANNO 2036',
    headline: '十年后剧透版',
    headlineEn: 'TEN-YEAR SPOILER',
    tagline: '提前偷看一眼，十年后的她在忙什么。',
  },
};

/* 4 个人格内核：两个系列共享，集齐同内核的一对解锁「001 现实卡」 */
export const CORES = {
  listen: {
    index: '01', name: '话痨浓人', nameEn: 'THE CHATTERBOX',
    reality: {
      title: '话痨浓人版',
      spec: '开机前 3 分钟高冷，预热完成后进入停不下来的唠嗑状态。',
      use: '聚会冷场、心情低落，需要高浓度情绪价值时使用。',
      warn: '熄灯后请调低音量，谨防宿管突击检查。',
      voice: 'assets/voice/ai/real_listen.mp3', ai: true,
      line: '我前三分钟有点高冷，你先别走，后面就停不下来了。',
    },
  },
  eat: {
    index: '02', name: '干饭早睡', nameEn: 'THE EARLY SLEEPER',
    reality: {
      title: '干饭早睡版',
      spec: '23:00 关机，07:30 开机，碳水转化率 100%。',
      use: '下课纠结吃什么、需要绝不扫兴的干饭搭子时，直接召唤。',
      warn: '约饭严禁出现折耳根，否则触发即刻灭绝模式。',
      voice: 'assets/voice/ai/real_eat.mp3', ai: true,
      line: '我十一点准时关机，约饭随时，别点折耳根就行。',
    },
  },
  speak: {
    index: '03', name: '死磕满分', nameEn: 'THE GRINDER',
    reality: {
      title: '死磕满分版',
      spec: '音准模块缺失，但毅力与审美模块超频运行。',
      use: '小组作业急需靠谱的 3D、视觉大腿，或需要有人陪你把短板死磕成满分。',
      warn: 'KTV 聚会请自动跳过《水手》。',
      voice: 'assets/voice/ai/real_speak.mp3', ai: true,
      line: '唱歌我不行，但是你的小组作业，我可以陪你死磕到底。',
    },
  },
  ssr: {
    index: '04', name: '抽象探索', nameEn: 'THE EXPLORER',
    reality: {
      title: '抽象探索版',
      spec: '脑洞容量无限，内耗自愈速度极快，具备跨语言手语沟通天赋。',
      use: '缺奇思妙想、想聊冷门八卦，或找随时出发的探索搭子。',
      warn: '偶尔会突然发呆，给自己开“丢脸复盘会”，属正常现象。',
      voice: 'assets/voice/ai/real_ssr.mp3', ai: true,
      line: '我要是突然发呆，别管我，我在开会。',
    },
  },
};

/* 8 款盲盒
   hotspots：模型上的可点击热点。pos 为模型坐标（模型会被自动缩放到高 2 个单位、脚底在 0）。
   用代码占位模型时，pos 已与占位造型对齐；换成 .glb 后按新模型微调即可。 */
export const BOXES = [
  /* ---------------- 系列一 · 赛博纪元 ---------------- */
  {
    id: 'cyber-listen', world: 'cyber', core: 'listen', rarity: 'R',
    name: '星际喜剧外交官', nameEn: 'STANDUP AMBASSADOR',
    hint: '注意！盒内传出宿管阿姨的脚步声。',
    dossier: '慢热只是开机预热，一旦熟络就是聊天永动机。初中创下熄灯后悄悄吐槽学校、被宿管抓获停宿 30 天的战绩，如今靠一张嘴平息星际冷战。',
    stats: [['聊天续航', 99], ['冷场抢救', 96], ['熄灯后音量', 30]],
    model: 'assets/models/cyber-listen.glb?v=29', modelRotY: -Math.PI / 2,
    hotspots: [
      { pos: [0.32, 1.06, 0.37], label: '口头禅', line: '我去，这个表述好尴尬，我没有什么口头禅吧，我感觉！', voice: 'assets/voice/ai/listen_cyber.mp3', ai: true, card: 'ban' },
      { pos: [-0.36, 0.85, 0.61], label: '折扇', line: '史料记载，班主任劝谏珠去德云社，珠善之。', voice: 'assets/voice/deyun_cyber.mp3', card: 'zhu' },
    ],
  },
  {
    id: 'cyber-eat', world: 'cyber', core: 'eat', rarity: 'R',
    name: '星舰节能续航官', nameEn: 'STARSHIP POWER SAVER',
    hint: '检测到一盘韭黄炒鸡蛋，正在晃动。',
    dossier: '拒绝赛博熬夜的古老人类。每晚 23:00 准时断电，次日七八点自动开机。一盘韭黄炒鸡蛋或杏鲍菇炒肉就能续航拉满，唯独折耳根会触发系统死机。',
    stats: [['准时断电', 100], ['碳水转化', 100], ['折耳根耐受', 0]],
    model: 'assets/models/cyber-eat.glb?v=29', modelRotY: -Math.PI / 2,   // Tripo 生成；自带折耳根牌子，所以不再另摆 prop
    hotspots: [
      { pos: [-0.18, 1.04, 0.45], label: '炒菜盘', line: '没人觉得韭黄炒鸡蛋，和杏鲍菇炒肉，很神圣吗？', voice: 'assets/voice/ai/eat_cyber.mp3', ai: true, card: 'sleep' },
      { pos: [0.63, 0.87, 0.3], label: '折耳根警报', pre: 'alert', line: '折耳根就应该灭绝。', voice: 'assets/voice/zheergen_cyber.mp3', card: 'noroot' },
    ],
  },
  {
    id: 'cyber-speak', world: 'cyber', core: 'speak', rarity: 'R',
    name: '极限面板改造战士', nameEn: 'STAT GRINDER',
    hint: '有一个橘子，滚过去了。',
    dossier: '跳远拿尺子量出 1.2 米，音乐考唱《水手》被老师判“跑调很严重”。面板废柴一个，但硬靠每天五六公里把体育刷成满分，顺手还能画出齐白石神韵的小虾。',
    stats: [['毅力', 100], ['体育', 100], ['音准', 3]],
    model: 'assets/models/cyber-speak.glb?v=29', modelRotY: -Math.PI / 2,
    hotspots: [
      { pos: [0, 0.19, 0.6], label: '跳远成绩', line: '跳远一米二，拿尺子量的，不接受复核。', voice: 'assets/voice/ai/speak_cyber.mp3', ai: true },
      { pos: [0.38, 0.26, 0.48], label: '食堂的橘子', line: '加入长跑队每天跑五六公里，没退出的原因，是因为跑完食堂会送一个橘子。', voice: 'assets/voice/orange_cyber.mp3' },
      { pos: [0.68, 0.37, 0.35], label: '《水手》', line: '我原本以为自己唱歌还不赖，直到音乐考试唱了最拿手的《水手》，老师竟敢说我跑调很严重。', voice: 'assets/voice/sailor.mp3' },
    ],
  },
  {
    id: 'cyber-ssr', world: 'cyber', core: 'ssr', rarity: 'SSR',
    name: '未实施脑洞档案馆长', nameEn: 'CURATOR OF UNBUILT IDEAS',
    hint: '正在抽取灵魂。本盒已自动剔除数学元素。',
    dossier: '脑内每秒刷新 100 个抽象点子，实施率 0%。高中曾立志竞选省长、把数学踢出河南高考。偶尔在脑海里开丢脸复盘会，但情绪气象站一秒就能多云转晴。',
    stats: [['脑洞产量', 100], ['自愈速度', 98], ['实施率', 0]],
    model: 'assets/models/cyber-ssr.glb?v=29', modelRotY: -Math.PI / 2,
    hotspots: [
      { pos: [0.3, 0.77, 0.63], label: '脑洞档案', line: '今日新增点子一百个，已实施零个，进度正常。', voice: 'assets/voice/ai/ssr_cyber.mp3', ai: true, card: 'math' },
      { pos: [-0.53, 1.49, 0.28], label: '脑洞气泡', pre: 'review', line: '韩明珠，你又干了点啥丢脸的事情。', voice: 'assets/voice/review.mp3', prop: { type: 'bubble', at: [-0.68, 1.95, 0.1] } },
      { pos: [0.62, 1.65, 0.22], label: '半雨半晴', pre: 'cloud', line: '刚才还在内耗……算了，换个场景看个视频，天晴了！', voice: 'assets/voice/ai/cloud.mp3', ai: true, prop: { type: 'cloud', at: [0.72, 1.98, 0.1], s: 1.15 } },
    ],
  },

  /* ---------------- 系列二 · 2036 十年后 ---------------- */
  {
    id: 'y2036-listen', world: 'y2036', core: 'listen', rarity: 'R',
    name: '爆满脱口秀主理人', nameEn: 'SOLD-OUT STANDUP HOST',
    hint: '盒子里，有人在憋笑。',
    dossier: '虽然没真去德云社，但把生活里的丢脸小事全攒成了段子。高浓度 ENFJ 现场发功，专治各种聚会冷场与情绪低落。',
    stats: [['上座率', 100], ['段子库存', 98], ['高冷时长', 3]],
    model: 'assets/models/y2036-listen.glb?v=29', modelRotY: -Math.PI / 2,
    hotspots: [
      { pos: [0.25, 1.12, 0.36], label: '麦克风', line: '小初高班主任联名认证：天生吃喜剧这碗饭。', voice: 'assets/voice/ai/listen_2036.mp3', ai: true, card: 'show' },
      { pos: [-0.32, 0.8, 0.45], label: '折扇', line: '史料记载，班主任劝谏珠去德云社，珠善之。', voice: 'assets/voice/deyun_2036.mp3' },
    ],
  },
  {
    id: 'y2036-eat', world: 'y2036', core: 'eat', rarity: 'R',
    name: '早八晚十养生探店王', nameEn: 'EARLY-BIRD FOOD CRITIC',
    hint: '碗筷已经摆好，就等开饭。',
    dossier: '别人探店挑三拣四，她的最高评价是“能吃，都挺神圣”。早上八点准时打卡，晚上十点准时下播睡觉，天王老子来了也不能耽误老式人类养生。',
    stats: [['光盘率', 100], ['准点下播', 100], ['挑剔程度', 1]],
    model: 'assets/models/y2036-eat.glb?v=29', modelRotY: -Math.PI / 2,
    hotspots: [
      { pos: [-0.25, 0.86, 0.5], label: '大碗', line: '别问推荐哪家，只要没放折耳根，我都能炫完。', voice: 'assets/voice/ai/eat_2036.mp3', ai: true },
      { pos: [-0.54, 0.35, 0.46], label: '折耳根', pre: 'recheck', line: '折耳根就应该灭绝。', voice: 'assets/voice/zheergen_2036.mp3', prop: { type: 'zheergen', at: [-0.76, 0, 0.4], ry: 0.3 } },
    ],
  },
  {
    id: 'y2036-speak', world: 'y2036', core: 'speak', rarity: 'R',
    name: '马拉松视觉艺术家', nameEn: 'MARATHON VISUAL ARTIST',
    hint: '有人一边画画，一边原地小跑。',
    dossier: '白天搞 3D 和视觉设计，晚上在跑道死磕刷圈。只要想做，就能用最笨的毅力死磕到底，前提是 KTV 别把麦递给她。',
    stats: [['执行力', 100], ['审美', 97], ['握麦资格', 0]],
    model: 'assets/models/y2036-speak.glb?v=29', modelRotY: -Math.PI / 2,
    hotspots: [
      { pos: [0.72, 0.96, 0.24], label: '水墨虾', line: '虽然当年的画纸早丢了，但齐白石的神韵永存。', voice: 'assets/voice/ai/speak_2036.mp3', ai: true },
      { pos: [0.46, 0.29, 0.53], label: '食堂的橘子', line: '加入长跑队每天跑五六公里，没退出的原因，是因为跑完食堂会送一个橘子。', voice: 'assets/voice/orange_2036.mp3' },
      { pos: [-0.37, 1.44, 0.37], label: '抢到麦了', line: '（清唱中……）', voice: 'assets/voice/singing.mp3', post: 'ktv', prop: { type: 'mic', at: [0.78, 1.16, 0.3] } },
    ],
  },
  {
    id: 'y2036-ssr', world: 'y2036', core: 'ssr', rarity: 'SSR',
    name: '环球独行创意策展人', nameEn: 'SOLO-TRAVEL CURATOR',
    hint: '背包拉链已经拉好，随时准备出发。',
    dossier: '背着包独自闯荡港澳，在维港被两个韩国小姐姐拉着拍照。两边的英语都很塑料，全程手语居然畅通无阻。永远在路上收集奇思妙想的独行侠。',
    stats: [['说走就走', 100], ['手语等级', 98], ['行程规划', 2]],
    model: 'assets/models/y2036-ssr.glb?v=29', modelRotY: -Math.PI / 2,
    hotspots: [
      { pos: [0.31, 0.87, 0.38], label: '旅行包徽章', line: '难道我看着很善良么？在维港，靠纯手语完成了跨国摄影外交。', voice: 'assets/voice/ai/ssr_2036.mp3', ai: true, card: 'harbour' },
      { pos: [0, 1.02, 0.62], label: '拍一张', line: '三，二，一，茄子！', voice: 'assets/voice/ai/cheese.mp3', ai: true, post: 'snap' },
    ],
  },
];

if (!VOICE.ai) [...BOXES.flatMap((b) => b.hotspots), ...Object.values(CORES).map((c) => c.reality)].forEach((h) => { if (h.ai) { h.voice = null; h.ai = false; } });

/* UGC 复刻生成器：标签 → 内核 → 不同宇宙的职业 */
export const UGC = {
  frame: { cyber: null, y2036: null },   // 可选：1080×1920 透明包装框 PNG，留空则用代码绘制
  tags: [
    { label: '23 点准时断电', core: 'eat', trait: 'sleep' }, { label: '折耳根一生黑', core: 'eat', trait: 'root' },
    { label: '食堂橘子驱动', core: 'speak', trait: 'orange' }, { label: '熄灯话痨选手', core: 'listen', trait: 'talk' },
    { label: '把数学踢出高考', core: 'ssr', trait: 'math' }, { label: '一秒多云转晴', core: 'ssr', trait: 'weather' },
    { label: '维港手语十级', core: 'listen', trait: 'travel' }, { label: 'KTV 音准刺客', core: 'speak', trait: 'sing' },
  ],
  jobs: {
    listen: { cyber: '星际喜剧外交官', y2036: '爆满脱口秀主理人' },
    eat:    { cyber: '星舰节能续航官', y2036: '养生探店王' },
    speak:  { cyber: '极限面板改造战士', y2036: '马拉松视觉艺术家' },
    ssr:    { cyber: '脑洞档案馆长', y2036: '独行创意策展人' },
  },
};
