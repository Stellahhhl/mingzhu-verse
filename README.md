# 明珠宇宙 · MINGZHU VERSE

三个页面：

- `index.html`：**首页**。首屏群像 → 01 阵容查看器 → 02 人格核心 → 03 宇宙档案 → 04 拆盒 → 05 共创。
- `launch-v1.html`：旧的红黑滚动发布页，留作备份，首页没有链接指向它。
- `play.html`：**拆盒页**。真正动手拆盲盒、收集图鉴、生成自己的盲盒海报。首页里所有「开始拆盒」都通往这里。

在线版：https://msj1122-jane.github.io/mingzhu-verse/

纯静态网站。在自己电脑上打开：

- **Mac**：双击 `start.command`（第一次可能要右键 → 打开）。浏览器会自动打开 http://localhost:5178
- **Windows**：双击 `start.bat`
- 两者都需要电脑上装有 Python 3。直接双击 index.html 打不开（浏览器禁止本地模块），必须走本地服务器。

## 换素材：只改 `js/config.js`，再把文件丢进对应文件夹

| 想换什么 | 文件放哪 | config.js 里改哪 |
|---|---|---|
| 真人照片（结尾页 + UGC） | `assets/img/` | `PERSON.photo`，竖版 3:4 最佳 |
| 微信二维码 | `assets/img/` | `PERSON.qr` |
| 建模好的手办 | `assets/models/xxx.glb` | 对应 `BOXES[].model` |
| 角色台词配音 | `assets/voice/xxx.mp3` | `BOXES[].hotspots[].voice` |
| 001 现实卡配音 | `assets/voice/` | `CORES.xxx.reality.voice` |
| 音效、配乐 | `assets/audio/` | `AUDIO`：文件名、音量、从第几秒开始、循环到哪 |
| UGC 海报边框 | `assets/img/frame-cyber.png` 等 | `UGC.frame.cyber / y2036`（1080×1920 透明 PNG） |
| 文案、属性值、SSR 概率 | — | `BOXES`、`CORES`、`SITE.ssrRate` |

- `.glb` 会自动缩放到统一高度并放在底座中心，自带动画会自动播放。没填就用程序生成的手办。
- 没有 mp3 时，台词用合成音“哔哔”声代替，不会报错。
- 加第三个系列（旧日胶片）：在 `WORLDS` 加一项，在 `BOXES` 加 4 个盒子，`world` 填新 id。

## 改完怎么更新线上版

- **网页上改**（改文案最方便）：在 GitHub 打开 `js/config.js` → 点铅笔图标 → 改完点 Commit changes。
- **传图片**：在 GitHub 打开 `assets/img/` → Add file → Upload files，再去 `config.js` 填文件名。
- 提交到 `main` 分支后，线上版一两分钟自动更新。没看到变化，见文末「改完代码看不到变化？」。
- 仓库是公开的，真人照片和微信二维码传上去后任何人都能看到，先问过本人。

## 现场演示快捷键

| 键 | 作用 |
|---|---|
| `H` | 下一盒必出 SSR（右下角会亮一个金色小点，只有你看得见） |
| `1` / `2` | 切换宇宙 |
| `Space` | 拆开当前盒子 |
| `Esc` | 返回 / 关闭 |
| `P` | 直接进结尾页 |
| `F` | 全屏 |
| `Shift + R` | 清空图鉴，重新开始 |

收集进度存在浏览器本地；正式演示前按一次 `Shift + R`。

## 首页说明

- 代码：`index.html`、`css/site.css`、`js/site.js`。手办造型在 `js/figure.js`，两个页面共用。
- 角色名、简介、人格核心、隐藏款概率从 `js/config.js` 读取，改一处，首页和拆盒页同步；其余文案直接改 `index.html`。
- 隐藏款在首页只露剪影，不显示名字，避免剧透。
- 声音默认关闭：首屏右上角的圆形按钮开配乐（标题会跟着鼓点动），导航栏的「音效」开按钮声。
- 配乐由 Mureka AI 生成，页脚已注明。两首原文件末尾各有一段约 2 秒的提示音，循环时不会播到。
- 字体：全站只用 975 圆体（`fonts/round.css`，中粗两档，SIL OFL 开源字体），已放在本地，断网可用。`fonts/fonts.css` 里的旧字体只给 `launch-v1.html` 用。
- 动画用 GSAP（`js/vendor/gsap/`，GSAP 标准免费许可）。

## 拆盒页说明

- 代码：`play.html`、`css/play.css`、`js/app.js`（流程）、`js/stage.js`（3D 场景和盒子包装）、`js/portraits.js`（图鉴头像）、`js/poster.js`（海报）。
- 盒子颜色在 `js/stage.js` 的 `PACK` 里改。
- 声音：`js/audio.js`。选盒、拆盒放主舞台配乐；现实卡、结尾页、海报页放电台配乐。进入宇宙后自动播放，右上角按钮静音。音频文件缺了也不报错，会退回合成音。

### 配音彩蛋（拆开后戳带声波的黄点）

| 盒子 | 道具 | 配音文件（`assets/voice/`） |
|---|---|---|
| 星舰节能续航官 | 折耳根牌 | 先响警报 `alert-voice.mp3`，再接 `zheergen_cyber.mp3` |
| 早八晚十养生探店王 | 折耳根牌 | `zheergen_2036.mp3` |
| 星际喜剧外交官、爆满脱口秀主理人 | 折扇 | `deyun_cyber.mp3`、`deyun_2036.mp3` |
| 极限面板改造战士、马拉松视觉艺术家 | 橘子 | `orange_cyber.mp3`、`orange_2036.mp3` |
| 极限面板改造战士 | 《水手》歌单 | `sailor.mp3` |
| 未实施脑洞档案馆长（隐藏款） | 脑洞气泡 | `review.mp3` |
| 未实施脑洞档案馆长（隐藏款） | 天气云，戳一下放晴 | `ai/cloud.mp3`（AI 复刻） |
| 马拉松视觉艺术家 | 抢来的麦克风 | `singing.mp3`（本人清唱片段） |
| 结尾页 | 进页面自动播，点照片重听 | `ending.mp3` |

换配音：用同名文件覆盖即可。换字幕：改 `js/config.js` 里对应热区的 `line`。道具造型在 `js/eggs.js`。

### AI 语音（开关、重录、调音色）

- 总开关：`js/config.js` 的 `VOICE`。`ai` 管复刻的台词，`sys` 管系统播报；改成 `false` 就全部停用，只留字幕，本人录音不受影响。
- 改台词：改 `config.js` 里的文字 → 打开 VoiceStudio → `python3 tools/voice_gen.py ai/cloud`（写要重录的名字）→ 跑 `tools/voice_fx.py` 加工。
- 某句念得不像：在 `tools/voice_gen.py` 的 `SEED` 里给它换个数字再跑。
- 参考录音和干声在 `voice-src/`，不会上传。

### 组员的图

放在 `assets/img/cyber/` 和 `assets/img/y2036/`，都改成了站内配色，原图没有放进仓库。

| 文件 | 来自 | 用在哪 |
|---|---|---|
| `city.webp` | B 模块 公众号头像 | 赛博纪元远景、赛博款通行证背景 |
| `ban / zhu / sleep / math / hush.webp` | A 模块字卡 | 戳彩蛋时的全息弹窗（`hush` 是静音时弹出） |
| `noroot.webp` | A 模块 折耳根禁止图 | 折耳根警报 |
| `ssr.webp` | D 模块 金句卡 | 赛博纪元隐藏款揭晓 |
| `y2036/show.webp` | 另一位组员 模块a 图 9 | 2036 爆满脱口秀主理人，戳麦克风 |
| `y2036/harbour.webp` | 另一位组员 模块a 图 6 | 2036 环球独行创意策展人，戳旅行包徽章 |

换图：热区的 `card` 写文件名。城市图在 `js/stage.js` 的 `buildCyberEnv`。

### 手机版

- 拆盒页（宽度 760 px 以下）：全屏舞台，资料卡是底部抽屉，上滑或点一下把手拉开。样式在 `css/play.css` 末尾“手机”一段，抽屉逻辑在 `js/app.js` 的 `setDrawer`。
- 首页（宽度 820 px 以下）：阵容和共创改成横滑，拆盒按钮固定在底部。样式在 `css/site.css` 的“平板与手机”一段。

## 改完代码看不到变化？

浏览器会缓存旧文件。把 `index.html` 和 `play.html` 里所有的 `v=29` 一起换成更大的数字（比如 `v=29`），再刷新。

改了文案，最好再跑一次 `tools/font_subset.py`（用法写在文件开头），把新用到的字收进小字体文件，打开会更快；不跑也能正常显示。

## 素材来源

- 字体许可证见 `fonts/OFL.txt`；three.js 为 MIT 许可；GSAP 为其标准免费许可。
- 两首配乐由 Mureka AI 生成。
- `assets/voice/ai/`：AI 模仿韩明珠音色念的台词，经本人同意，仅用于本课程作品，请勿拿去做别的用途。`assets/voice/sys/`：凭空设计的系统播报声，不模仿任何人。
- 以上语音由 OmniVoice 生成（权重为 CC BY-NC，非商业用途），其中用到 Boson Higgs Audio 2 与 Meta Llama 3 的技术：Meta Llama 3 is licensed under the Meta Llama 3 Community License, Copyright © Meta Platforms, Inc. All Rights Reserved. Boson Higgs Audio 2 is licensed under the Boson Community License, Copyright © Boson AI USA, Inc. All Rights Reserved.

## 按照片捏小人

“测测我”里传的照片只在访客自己的浏览器里处理，不上传、不保存。`js/face.js` 读肤色、发色、发型、眼镜和衣服颜色，`js/avatar.js` 把它们和标签、一句话描述捏成 3D 小人。识别用的是 [face-api](https://github.com/vladmandic/face-api)（MIT，`js/vendor/face-api/`）和 `assets/face/` 里两个小模型，选了照片才下载。

## 讲台上用的快捷键

| 操作 | 作用 |
|---|---|
| `Shift+S` 或 `H`；手机连点三下左上角标志 | 下一盒必出隐藏款，右下角亮一个小点 |
| `1` / `2` | 切换宇宙 |
| `空格` | 直接拆开选中的盒子 |
| `P` | 打开结尾页 |
| `F` | 全屏 |
| `Shift+R` | 清空图鉴 |
