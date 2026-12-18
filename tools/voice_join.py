"""把每盒那句话拼成一条：前半句（AI 复刻）+ 她本人的原声。成品在 assets/voice/box/，并打印每段的起止时间，抄进 config.js 的 parts。
   uv run --offline --no-project --python 3.12 --with pedalboard --with pyloudnorm python tools/voice_join.py"""
import numpy as np
from voice_fx import *
JOIN = {   # 盒子: [(干声, 风格, 尾巴, 美化参数, 后面停多久)]
  'talk': [('ai/v2_talk', 'real', .25, {'air': 3.5}, .25), ('real/vo_m02_deyun', 'stage', .7, {}, 0)],
  'eat':  [('ai/v2_eat', 'real', .2, {'air': 3.5}, .15), ('real/vo_m01_zheergen', 'real', .3, {'air': 3.5}, 0)],
  'run':  [('ai/v2_run', 'real', .25, {'air': 3.5}, .3), ('real/vo_m03_orange', 'real', .3, {'air': 6}, 0)],
  'mind': [('ai/v2_mind_a', 'real', .3, {'air': 3.5}, .25), ('real/vo_m04_review', 'mind', 1.0, {'air': 6}, .25), ('ai/v2_mind_b', 'real', .3, {'air': 3.5}, 0)],
}
import voice_fx as fx
keep = {}; fx.save = lambda n, y: None
for k, seg in JOIN.items():
    out, marks, at = [], [], 0
    for src, st, tail, kw, gap in seg:
        y = fx.render('x', src, st, tail, kw); g = np.zeros((2, int(gap * SR)), np.float32)
        marks.append((round(at * 1000), round(y.shape[1] / SR * 1000))); out += [y, g]; at += (y.shape[1] + g.shape[1]) / SR
    z = np.concatenate(out, 1); (OUT / 'box').mkdir(exist_ok=True)
    with AudioFile(str(OUT / f'box/{k}.mp3'), 'w', SR, 2, quality=128) as f: f.write(z)
    print(k, round(at, 2), marks)
y = fx.render('x', 'sys/hint_v2_mind', 'sys', .35, {'mud': -5, 'air': 3})
with AudioFile(str(OUT / 'sys/hint_v2_mind.mp3'), 'w', SR, 2, quality=128) as f: f.write(y)
