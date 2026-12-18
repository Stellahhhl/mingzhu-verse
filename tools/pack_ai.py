"""把识别工具打成小块：assets/ai/NN.bin。网不稳时断了哪块只补哪块。
用法：python tools/pack_ai.py 源文件夹
源文件夹里要有五个文件：MediaPipe tasks-vision 1.4.0 的 vision_bundle.mjs（去掉统计上传）、vision_wasm_internal.js、vision_wasm_internal.wasm，
以及 Google 的 face_landmarker.task、hair_segmenter.tflite。跑完把打印的 PACK 一行贴进 js/faceai.js。"""
import gzip, json, sys
from pathlib import Path
src, out = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'assets/ai'
names = ['vision_bundle.mjs', 'vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'face_landmarker.task', 'hair_segmenter.tflite']
data = [(src / n).read_bytes() for n in names]
if b'odml.pa.googleapis.com' in data[0]: sys.exit('vision_bundle.mjs 里还有统计上传，先去掉')
gz, size = gzip.compress(b''.join(data), 9, mtime=0), 400_000
out.mkdir(parents=True, exist_ok=True)
for p in out.glob('*.bin'): p.unlink()
parts = [gz[i:i + size] for i in range(0, len(gz), size)]
for i, p in enumerate(parts): (out / f'{i:02d}.bin').write_bytes(p)
print('const PACK = ' + json.dumps({'parts': len(parts), 'total': len(gz), 'files': [len(d) for d in data]}) + ';')
