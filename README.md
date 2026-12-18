# 明珠宇宙 · MINGZHU VERSE

全站只讲一件事：第一眼看韩明珠，是安静高冷的模范生；拆开才发现，是个靠小快乐死磕到底的活人。

| 盒子 | 阶段 | 表面 | 内核 | 道具 |
|---|---|---|---|---|
| 1 | 刚认识 | 高冷静音款 | 自带相声魂 | 折扇、麦克风 |
| 2 | 一起吃饭 | 佛系养生款 | 折耳根死敌 | 大碗、折耳根牌 |
| 3 | 天天见面 | 自律运动款 | 橘子驱动 | 跑道、橘子 |
| 4 | 成为朋友 | 冷静发呆款 | 脑内小剧场 | 半雨半晴的云 |

人物、道具、台词必须对得上；和这一盒的反差无关的内容，不要往里加。

三个页面：

- `index.html`：**首页**。首屏 → 四层反差（表面 / 内核切换）→ 说的是她，大概也是你 → 收尾。
- `launch-v1.html`：旧的红黑滚动发布页，留作备份，首页没有链接指向它。
- `play.html`：**拆盒页**。第一印象 → 四盒包装 → 拆开听她说 → 完整的她 → 做自己的反差通行证。首页里所有「开始拆盒」都通往这里。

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
| 音效、配乐 | `assets/audio/` | `AUDIO`：文件名、音量、从第几秒开始、循环到哪 |
| UGC 海报边框 | `assets/img/frame-cyber.png` 等 | `UGC.frame.cyber / y2036`（1080×1920 透明 PNG） |
| 四盒文案 | — | `BOXES`：surface 表面、core 内核、story 真事、echo 和观众有关的一句 |
| 模型里多余的道具、糊掉的招牌 | — | `BOXES[].cut`、`BOXES[].signs` |

- `.glb` 会自动缩放到统一高度并放在底座中心，自带动画会自动播放。没填就用程序生成的手办。
- 没有 mp3 时，台词用合成音“哔哔”声代替，不会报错。

## 改完怎么更新线上版

- **网页上改**（改文案最方便）：在 GitHub 打开 `js/config.js` → 点铅笔图标 → 改完点 Commit changes。
- **传图片**：在 GitHub 打开 `assets/img/` → Add file → Upload files，再去 `config.js` 填文件名。
- 提交到 `main` 分支后，线上版一两分钟自动更新。没看到变化，见文末「改完代码看不到变化？」。
- 仓库是公开的，真人照片和微信二维码传上去后任何人都能看到，先问过本人。

## 现场演示快捷键

| 键 | 作用 |
|---|---|
| `1` 到 `4` | 在货架上直接选第几盒 |
| `Space` | 拆开当前盒子 |
| `Esc` | 返回 / 关闭 |
| `P` | 直接进结尾页“完整的她” |
| `F` | 全屏 |
| `Shift + R` | 清空进度，重新开始 |

收集进度存在浏览器本地；正式演示前按一次 `Shift + R`。

## 首页说明

- 代码：`index.html`、`css/site.css`、`js/site.js`。手办造型在 `js/figure.js`，两个页面共用。
- 四盒的文案从 `js/config.js` 读取，改一处，首页和拆盒页同步；其余文案直接改 `index.html`。
- 声音默认关闭：首屏右上角的圆形按钮开配乐（标题会跟着鼓点动），导航栏的「音效」开按钮声。
- 配乐由 Mureka AI 生成，页脚已注明。两首原文件末尾各有一段约 2 秒的提示音，循环时不会播到。
- 字体：全站只用 975 圆体（`fonts/round.css`，中粗两档，SIL OFL 开源字体），已放在本地，断网可用。`fonts/fonts.css` 里的旧字体只给 `launch-v1.html` 用。
- 动画用 GSAP（`js/vendor/gsap/`，GSAP 标准免费许可）。

## 拆盒页说明

- 代码：`play.html`、`css/play.css`、`js/app.js`（流程）、`js/stage.js`（3D 场景和盒子包装）、`js/portraits.js`（包装上印的她）、`js/poster.js`（海报）。
- 盒子颜色在 `js/stage.js` 的 `PACK` 里改。
- 声音：`js/audio.js`。选盒、拆盒放主舞台配乐；结尾页、通行证页放电台配乐。点“拆开看看是不是”后自动播放，右上角按钮静音。音频文件缺了也不报错，会退回合成音。

### 配音（拆开自动播放，戳带声波的黄点重听）

每盒一条音频，由 AI 复刻的衔接句和她本人的原声拼成，字幕只在 AI 段落带标注：

| 盒子 | 文件（`assets/voice/`） | 本人原声的部分 |
|---|---|---|
| 1 | `box/talk.mp3` | 史料记载，班主任劝谏珠去德云社，珠善之。 |
| 2 | `box/eat.mp3` | 折耳根就应该灭绝。 |
| 3 | `box/run.mp3` | 加入长跑队每天跑五六公里…… |
| 4 | `box/mind.mp3` | 韩明珠，你又干了点啥丢脸的事情。 |
| 结尾页 | `ending.mp3`，点照片播放 | 整条 |

改衔接句：改 `tools/voice_gen.py` 的 `BOX` → 打开 VoiceStudio 生成 → 跑 `tools/voice_join.py` 拼接，把打印出来的起止时间抄进 `config.js` 的 `parts`。

换配音：用同名文件覆盖即可。换字幕：改 `js/config.js` 里对应热区的 `line`。道具造型在 `js/eggs.js`。

### AI 语音（开关、重录、调音色）

- 总开关：`js/config.js` 的 `VOICE`。`ai` 管复刻的台词，`sys` 管系统播报；改成 `false` 就全部停用，只留字幕，本人录音不受影响。
- 改台词：改 `config.js` 里的文字 → 打开 VoiceStudio → `python3 tools/voice_gen.py ai/eat_2036`（写要重录的名字）→ 跑 `tools/voice_fx.py` 加工。
- 某句念得不像：在 `tools/voice_gen.py` 的 `SEED` 里给它换个数字再跑。
- 参考录音和干声在 `voice-src/`，不会上传。

### 组员的图

放在 `assets/img/cyber/` 和 `assets/img/y2036/`，都改成了站内配色，原图没有放进仓库。

| 文件 | 来自 | 用在哪 |
|---|---|---|
| `city.webp` | B 模块 公众号头像 | 货架远景、冷静蓝通行证背景 |

其余几张（字卡、折耳根禁止图、金句卡、2036 两张）和现在的主线对不上，页面不再使用，文件还留着。城市图在 `js/stage.js` 的 `buildCyberEnv`。

### 手机版

- 拆盒页（宽度 760 px 以下）：全屏舞台，资料卡是底部抽屉，上滑或点一下把手拉开。样式在 `css/play.css` 末尾“手机”一段，抽屉逻辑在 `js/app.js` 的 `setDrawer`。
- 首页（宽度 820 px 以下）：四层反差和“也是你”改成横滑，拆盒按钮固定在底部。样式在 `css/site.css` 的“平板与手机”一段。

## 改完代码看不到变化？

浏览器会缓存旧文件。把 `index.html`、`play.html` 和 `js/` 里所有的 `v=36` 一起换成更大的数字（比如 `v=37`），再刷新。

改了文案，最好再跑一次 `tools/font_subset.py`（用法写在文件开头），把新用到的字收进小字体文件，打开会更快；不跑也能正常显示。

## 素材来源

- 字体许可证见 `fonts/OFL.txt`；three.js 为 MIT 许可；GSAP 为其标准免费许可。
- 两首配乐由 Mureka AI 生成。
- `assets/voice/ai/`：AI 模仿韩明珠音色念的台词，经本人同意，仅用于本课程作品，请勿拿去做别的用途。`assets/voice/sys/`：凭空设计的系统播报声，不模仿任何人。
- 以上语音由 OmniVoice 生成（权重为 CC BY-NC，非商业用途），其中用到 Boson Higgs Audio 2 与 Meta Llama 3 的技术：Meta Llama 3 is licensed under the Meta Llama 3 Community License, Copyright © Meta Platforms, Inc. All Rights Reserved. Boson Higgs Audio 2 is licensed under the Boson Community License, Copyright © Boson AI USA, Inc. All Rights Reserved.

## 按照片捏小人

“测测我”里传的照片只在访客自己的浏览器里处理，不上传、不保存。`js/face.js` 读肤色、发色、发型、眼镜和衣服颜色，`js/doll.js` 按这些特征给真模型换装，`js/avatar.js` 再配上标签和一句话描述对应的道具。识别先用 `js/faceai.js` 里的 [MediaPipe](https://github.com/google-ai-edge/mediapipe)（Google，Apache-2.0）：478 点人脸加头发分割，首次约下载 8 MB，打开表单时就开始取。程序和模型压缩后切成 21 小块放在 `assets/ai/`，网断了只补断的那块。12 秒内没下完，先用原来的 face-api（MIT，约 1.9 MB）捏一个，准的下好后自动重捏。

升级 MediaPipe：从 npm 和 Google 官网下载那五个文件，在 `vision_bundle.mjs` 里去掉自带的使用统计上传（搜 `odml.pa.googleapis.com`，把它所在的 `flush` 改成直接清空），再跑 `tools/pack_ai.py`。

小人和韩明珠用的是同一个模型：`tools/avatar_parts.py` 从 `assets/models/mingzhu.glb` 拆出身体、马尾、发圈、眼镜，修掉镜框印子，产出 `assets/avatar/doll.glb` 和颜色分区图 `mask.png`。换了 `mingzhu.glb` 才需要重跑，用法写在文件开头。

- 加颜色：改 `js/avatar.js` 的 `OPTIONS`。加发型：在 `js/doll.js` 的 `hairParts` 里加一种。
- 脸是照着每张照片现捏的：`js/face.js` 找出五官位置、头发区域、眼镜和胡子，`js/facemold.js` 量出脸型、眼睛、眉毛、鼻子、嘴和平均脸差多少，把差别放大一点，重新画一张手办脸贴到模型上，再按脸型改下巴、脸颊和鼻子的形状。成品是手办风格的神似，不是照片复制。
- 没传照片时用模型原来的脸。衣服款式所有人一样。
- 选“露额头”或“利落短发”时，`js/doll.js` 会拆掉原来的头发，换成光头加新头发。
- `assets/avatar/face.png` 是没有五官的空白脸和深度图，由 `tools/avatar_face.py` 从 `doll.glb` 算出来。换了模型要重跑。
- 侧脸可能找不到，会提示换照片。扎在脑后的头发正面看不见，会当成短发，访客可以在下面自己改。
- 模型没下载下来时，会退回用圆球圆柱拼的旧小人。
