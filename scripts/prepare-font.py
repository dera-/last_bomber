"""Build an offline Kaisei Decol Bold atlas (Pillow required)."""
from pathlib import Path
import json, math
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent.parent
source = root / 'fonts/KaiseiDecol-Bold.ttf'
chars = set(chr(c) for c in range(32, 127))
for path in (root / 'script').glob('*.js'):
    if path.name != 'font-glyphs.js':
        chars.update(c for c in path.read_text(encoding='utf-8') if ord(c) >= 32)
font = ImageFont.truetype(str(source), 64)
missing = bytes(font.getmask('\uffff'))
assert all(bytes(font.getmask(c)) != missing for c in chars), 'Source contains characters missing from the font'
cell, columns = 88, 16
atlas = Image.new('RGBA', (cell * columns, cell * math.ceil(len(chars) / columns)))
draw = ImageDraw.Draw(atlas)
glyphs = {}
for i, c in enumerate(sorted(chars)):
    left, top, right, bottom = font.getbbox(c, anchor='ls')
    x, y = (i % columns) * cell + 2, (i // columns) * cell + 2
    draw.text((x-left, y-top), c, font=font, fill='white', anchor='ls')
    glyphs[str(ord(c))] = dict(x=x, y=y, width=right-left, height=bottom-top,
                             offsetX=left, offsetY=top+56, advanceWidth=font.getlength(c))
atlas.save(root / 'image/game-font.png')
info = dict(map=glyphs, width=64, height=64)
(root / 'script/font-glyphs.js').write_text('"use strict";\nmodule.exports = '+json.dumps(info, separators=(',', ':'))+';\n', encoding='utf-8')
config_path = root / 'game.json'
config = json.loads(config_path.read_text(encoding='utf-8'))
config['assets']['gameFont'] = dict(type='image', path='image/game-font.png', width=atlas.width, height=atlas.height)
config['assets']['fontGlyphs'] = dict(type='script', path='script/font-glyphs.js', **{'global': True})
config['assets']['fontLicense'] = dict(type='text', path='fonts/OFL.txt')
config_path.write_text(json.dumps(config, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
print(f'Built {len(chars)} glyphs: {atlas.width} x {atlas.height}')
