/* ==========================================================================
   明珠宇宙 · MINGZHU VERSE —— 内容与素材配置
   --------------------------------------------------------------------------
   团队只需要改这一个文件：
   · 文案：直接改中文字符串
   · 3D 模型：把 .glb 放进 assets/models/，把对应盒子的 model 填成路径
   · 语音：把 .mp3 放进 assets/voice/，填进 hotspots[].voice
   · 音效和配乐：放进 assets/audio/，在 AUDIO 里改文件名、音量、起止时间
   · 图片：真人照片、二维码放进 assets/img/，填进 PERSON
   · 系统播报：机器人旁白的台词在 SYS 里，音频在 assets/voice/sys/
   · ai: true 表示这句是 AI 复刻的声音，字幕上会自动带标注
   · 彩蛋道具：热区里写 prop 就会在手办旁边摆一个道具（造型在 js/eggs.js）

   全站只讲一件事：初见安静，熟悉后话多。
   每一盒都是同一个结构：surface 你以为 → core 其实 → story 真事 → echo 和你有关的一句。
   人物、道具、台词要对得上；和这一盒的反差无关的，不要往里加。
   留空（null）的素材会自动使用代码生成的占位效果，不会报错。
   ========================================================================== */

/* 生成的声音总开关。ai：复刻韩明珠音色的台词；sys：系统小机器人播报。
   改成 false，对应的声音立刻全部停用（台词退回成只有字幕的气泡），她本人的录音不受影响。 */
export const VOICE = { ai: true, sys: true };

export const PERSON = {
  name: '韩明珠',
  nameEn: 'HAN MINGZHU',
  photo: null,            // 例：'assets/img/mingzhu.jpg'（竖版 3:4 最佳）
  model: 'assets/models/mingzhu.glb?v=37', modelRotY: -Math.PI / 2,      // 她本人的模型：首页主角、核心拆解图、结尾页
  qr: null,               // 例：'assets/img/wechat-qr.png'
  surface: '安静',
  closing: '第一眼看到的，只是包装。',
  note: '下次见到韩明珠，别只看眼镜和马尾。她慢热，你先开口，三分钟后就轮不到你说话了。',
  qrHint: '扫码加好友，备注「我拆到你了」',
  bye: '以后的事我们以后再聊，明珠周刊祝您周末愉快。',
  voice: 'assets/voice/ending.mp3',   // 结尾页点她的照片播放，本人原声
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

/* 系统播报：一个一本正经的小机器人旁白，不是她的声音。只在摇盒子、发呆太久、打印时出声。 */
const sys = (file, text) => ({ src: VOICE.sys ? `assets/voice/sys/${file}.mp3` : null, text });
export const SYS = {
  shake_again: sys('shake_again', '别摇了，她在里面晕车。'),
  idle:        sys('idle', '还在犹豫？盒子里的人都等困了。'),
  pass:        sys('pass', '正在打印。结果仅供参考，本系统概不负责。'),
  alert:       { sfx: 'alert', text: '警告！检测到折耳根，系统已自动弹射。' },   // 用组里做好的警报音
};

/* 四盒，从刚认识到成为朋友，一盒比一盒了解她。
   hotspots：模型上的可点击热点。pos 为模型坐标（模型会被自动缩放到高 2 个单位、脚底在 0）。
   第一个热点是这一盒的主台词，拆开后自动播放。parts 把一条音频分成几段：
   from / ms 是起止毫秒（tools/voice_join.py 会打印），ai: true 的段落字幕带“AI 复刻”标注，其余是她本人原声。
   extra：固定摆在手办身上的小道具。
   cut：模型里和台词无关的道具，圈出来去掉；signs：模型招牌上糊掉的字，用清楚的牌子盖住。 */
const V = 37;
const TURN = -Math.PI / 2;          // 这批模型脸朝侧面，转正
export const BOXES = [
  {
    id: 'y2036-listen', key: 'talk', when: '刚认识', hue: '#4fc9f7',
    surface: '超级慢热款', core: '自带相声魂',
    hint: sys('hint_y2036_listen', '盒子里，有人在憋笑。'),
    story: '前三分钟基本不说话，熟了以后停不下来。初中熄灯后还在小声吐槽，被宿管抓到，停宿三十天。还是班主任看得准，劝她去德云社。',
    echo: '慢热的人不是不想理你，只是还在开机。',
    model: `assets/models/y2036-listen.glb?v=${V}`, modelRotY: TURN + 0.45,   // 多转一点，招牌不挡脸
    signs: [{ text: '今晚爆满', w: 0.47, h: 0.2, at: [0.715, 1.54, 0.503], ry: 0.298 }],
    hotspots: [
      { pos: [-0.22, 1.02, 0.18], label: '明珠善之', voice: 'assets/voice/box/talk-mingzhu.mp3', parts: [
        {"from": 0, "ms": 3840, "text": "超级慢热款，大概因为是安卓人，开机比较慢。", "ai": true},
        {"from": 4040, "ms": 5230, "text": "史料记载，班主任劝谏明珠去德云社，明珠善之。", "ai": true}] },
      { pos: [0.12, 1.34, 0.24], label: '麦克风', voice: 'assets/voice/box/mic-mingzhu.mp3', parts: [
        {"from": 0, "ms": 5770, "text": "小初高班主任联名认证：\n考不上大学就去德云社吧", "ai": true}] },
    ],
  },
  {
    id: 'y2036-eat', key: 'eat', when: '一起吃饭', hue: '#49d7ab',
    surface: '佛系养生款', core: '折耳根一生之敌',
    hint: sys('hint_y2036_eat', '碗筷已经摆好，就等开饭。'),
    story: '保持老式人类的生活习惯。约她吃饭最省心，去哪家都行，点什么都吃。只有折耳根不行，一口都不行。',
    echo: '再随和的人，心里也有一道绝不让步的菜。',
    model: `assets/models/y2036-eat.glb?v=${V}`, modelRotY: TURN,
    signs: [
      { text: '吃什么都行', w: 0.58, h: 0.2, at: [0.457, 1.467, -0.42] },
      { text: '折耳根\n不行', w: 0.29, h: 0.25, at: [0.366, 0.425, 0.495], rx: -0.25, bg: '#fff6e2', fg: '#c8321f' },
    ],
    hotspots: [
      { pos: [0.36, 0.66, 0.5], label: '折耳根不行', voice: 'assets/voice/box/eat-mingzhu.mp3', parts: [
        {"from": 0, "ms": 3700, "text": "要不是生物太难学，\n我早就让折耳根灭绝了", "ai": true},
        {"from": 3900, "ms": 3170, "text": "最想读的书《折耳根的自然灭绝之路》", "ai": true}] },
      { pos: [-0.05, 1.08, 0.6], label: '大碗', line: '别问推荐哪家，只要没放折耳根，我都能炫完。', voice: 'assets/voice/ai/eat_2036.mp3', ai: true },
    ],
  },
  {
    id: 'y2036-speak', key: 'run', when: '天天见面', hue: '#ffbf4d',
    surface: '自律运动款', core: '食物驱动',
    hint: sys('hint_cyber_speak', '有一个橘子，滚过去了。'),
    story: '每天跑五六公里，体育刷到满分，看着特别自律。问她怎么坚持下来的，答案不是毅力，是跑完食堂会送一个橘子。',
    echo: '撑着普通人往前跑的，常常就是这么一个小奖励。',
    model: `assets/models/y2036-speak.glb?v=${V}`, modelRotY: TURN,
    cut: [[[0.08, 0.139, -0.95], [1.1, 0.75, -0.07]], [[0.3, 0.6, -0.95], [1.1, 1.4, -0.3]], [[0.2, 0.85, -0.95], [1.1, 1.45, -0.4]], [[0.06, 0.62, -0.26], [0.22, 0.8, -0.1]],    // 画架、麦克风
      [[-0.8, 1.32, 0.2], [-0.45, 1.7, 0.45]], [[-0.85, 1.05, 0.34], [-0.62, 1.34, 0.45]]],       // 画笔
    extra: [{ type: 'orange', at: [-0.56, 1.4, 0.25], s: 1 }],      // 手里举着的橘子
    hotspots: [
      { pos: [0.28, 0.42, 0.12], front: true, label: '食堂的橘子', voice: 'assets/voice/box/run.mp3', prop: { type: 'orange', at: [0.26, 0.3, -0.06], s: 1.4 }, parts: [
        { ai: true, from: 0, ms: 1730, text: '我不是什么自律大神。' },
        { from: 2030, ms: 6190, text: '加入长跑队每天跑五六公里，没退出的原因，是因为跑完食堂会送一个橘子。' }] },
    ],
  },
  {
    id: 'cyber-ssr', key: 'mind', when: '成为朋友', hue: '#ff7f86', rarity: 'SSR',        // 最里面的一层，拆开时有金色特效
    surface: '冷静发呆款', core: '脑内小剧场',
    hint: sys('hint_v2_mind', '盒子里，好像在下小雨。'),
    story: '内心天气阴晴不定，局部地区偶有暴雨，预计一条抖音后转晴。',
    echo: '丢脸的事别人早忘了，只有你还在开会。散会吧。',
    model: `assets/models/cyber-ssr.glb?v=${V}`, modelRotY: TURN,
    hotspots: [
      { pos: [-0.72, 2.2, 0.12], label: '半雨半晴', voice: 'assets/voice/box/mind-mingzhu.mp3', prop: { type: 'cloud', at: [-0.72, 1.96, 0.1], s: 1.15 }, parts: [
        {"from": 0, "ms": 6240, "text": "明珠情绪气象台提醒您，\n当前局部地区有短时强降雨，预计三十秒后放晴。", "ai": true},
        {"from": 6440, "ms": 3950, "text": "韩明珠，你又干了点啥丢脸的事情。", "ai": false},
        {"from": 10590, "ms": 3200, "text": "情绪一般不隔夜，\n甚至不隔一条短视频", "ai": true}] },
    ],
  },
];
BOXES.forEach((b) => b.hotspots.forEach((h) => {
  if (h.parts) { h.line = h.parts.map((p) => p.text).join(''); h.ai = h.parts.some(p => p.ai); }
  if (h.ai && !VOICE.ai) { h.voice = null; h.ai = false; }
}));

/* 轮到访客：选三条反差，捏一个自己的盲盒。trait 决定小人手里拿什么（造型在 js/avatar.js） */
export const UGC = {
  frame: { cyber: null, y2036: null },   // 可选：1080×1920 透明包装框 PNG，留空则用代码绘制
  tags: [
    { face: '看着高冷', core: '其实话很多', trait: 'talk' }, { face: '看着随和', core: '其实有雷区', trait: 'root' },
    { face: '看着自律', core: '其实为了吃', trait: 'orange' }, { face: '看着在发呆', core: '其实在复盘', trait: 'weather' },
    { face: '看着外向', core: '其实要充电', trait: 'plant' }, { face: '看着靠谱', core: '其实踩着线交', trait: 'work' },
    { face: '看着平静', core: '其实心里在唱', trait: 'sing' }, { face: '看着养生', core: '其实天天熬夜', trait: 'drink' },
  ],
};
