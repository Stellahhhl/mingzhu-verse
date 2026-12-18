"""用本机的 VoiceStudio（OmniVoice 模型）生成两种声音，干声写到 voice-src/：
   ai   —— 复刻韩明珠的音色，念 config.js 里标了 ai: true 的台词（已征得本人同意，页面上会标注）
   sys  —— 系统播报小机器人：用文字描述设计出来的音色，不模仿任何真人
用法：先打开 VoiceStudio，再运行  python3 tools/voice_gen.py ai sys        （只补缺的；加名字可以重录某几句，如 ai/cloud）
      然后跑 tools/voice_fx.py 加工成 mp3。改了 config.js 里的台词，删掉 voice-src/ 里对应的 wav 再跑。"""
import json, re, sys, time, urllib.request, uuid
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
SRC, API = ROOT / 'voice-src', 'http://127.0.0.1:3900/generate'
REF = {   # 参考录音和它的原文（必须一字不差）
  'sailor': ('real/vo_m03_sailor', '我原本以为自己唱歌还不赖，直到音乐考试唱了最拿手的《水手》。老师竟敢说我跑调很严重。'),
  'orange': ('real/vo_m03_orange', '加入长跑队每天跑五六公里，没退出的原因是因为跑完食堂会送一个橘子。'),
  'deyun':  ('real/vo_m02_deyun', '史料记载，班主任劝谏珠去德云社，珠善之。'),
}
USE = {'listen_2036': 'deyun', 'speak_2036': 'deyun', 'ssr_cyber': 'deyun', 'real_speak': 'orange', 'real_eat': 'orange'}   # 其余用 sailor，语气最活
SEED = {}          # 哪句不满意，就在这里换个种子，例如 'ai/cloud': 7
SYS_DESIGN, SYS_REF = 'child, high pitch', '欢迎来到明珠宇宙。本系统即将开始播报，请各位坐稳扶好。'

BOX = {   # 四盒的衔接句，接在她本人原声的前后，由 voice_join.py 拼成一条
    'ai/v2_talk': '刚认识的前三分钟，我基本不说话，大家都以为我是高冷静音款。其实班主任早就看穿了。',
    'ai/v2_eat': '别看我十一点准时睡觉，吃什么都行。唯独碰到折耳根，我会瞬间暴走。',
    'ai/v2_run': '我不是什么自律大神。',
    'ai/v2_mind_a': '你看我在安静发呆，其实脑子里，正在开丢脸复盘会。',
    'ai/v2_mind_b': '算了，看个视频。天晴了！',
}
def lines():
    s = (ROOT / 'js/config.js').read_text('utf-8'); out = dict(BOX)
    for line, name in re.findall(r"line: '([^']+)', voice: 'assets/voice/(ai/\w+)\.mp3'", s): out[name] = line
    for name, text in re.findall(r"sys\('(\w+)', '([^']+)'\)", s): out['sys/' + name] = text
    return out
def call(fields, audio=None):
    b = uuid.uuid4().hex; body = b''
    for k, v in fields.items(): body += f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    if audio: body += f'--{b}\r\nContent-Disposition: form-data; name="ref_audio"; filename="ref{audio.suffix}"\r\nContent-Type: application/octet-stream\r\n\r\n'.encode() + audio.read_bytes() + b'\r\n'
    r = urllib.request.Request(API, body + f'--{b}--\r\n'.encode(), {'Content-Type': f'multipart/form-data; boundary={b}'})
    return urllib.request.urlopen(r, timeout=600).read()
def make(name, text, seed):
    base = dict(text=text, language='zh', seed=seed, num_step=32, effect_preset='raw', postprocess_output='false')
    if name.startswith('sys/'):
        ref = SRC / 'sys_ref.wav'
        if not ref.exists(): ref.write_bytes(call({**base, 'text': SYS_REF, 'instruct': SYS_DESIGN, 'seed': 11}))
        return call({**base, 'ref_text': SYS_REF, 'speed': 1.0}, ref)
    src, said = REF[USE.get(name[3:], 'sailor')]
    return call({**base, 'ref_text': said}, next(SRC.glob(src + '.*')))
if __name__ == '__main__':
    want, t0 = sys.argv[1:] or ['ai', 'sys'], time.time()
    for name, text in lines().items():
        f = SRC / f'{name}.wav'
        if not (name in want or (name.split('/')[0] in want and not f.exists())): continue
        f.parent.mkdir(parents=True, exist_ok=True); f.write_bytes(make(name, text, SEED.get(name, 3)))
        print(f'{time.time()-t0:5.0f}s {name:24s}{text}', flush=True)
