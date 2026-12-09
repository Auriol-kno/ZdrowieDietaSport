"""Resize the approved artwork only; requires Pillow. No generative edits."""
from pathlib import Path
from PIL import Image
import json
import sys
root = Path(__file__).resolve().parents[1]
source = Image.open(sys.argv[1]).convert('RGB')
if source.width != source.height:
    raise SystemExit('Expected square approved artwork; do not crop automatically')
catalog = root / 'ios/App/App/Assets.xcassets/AppIcon.appiconset'
entries = []
for idiom, sizes in [('iphone', [(20,[2,3]),(29,[2,3]),(40,[2,3]),(60,[2,3])]), ('ipad',[(20,[1,2]),(29,[1,2]),(40,[1,2]),(76,[1,2]),(83.5,[2])]), ('ios-marketing',[(1024,[1])])]:
    for size, scales in sizes:
        for scale in scales:
            pixels = int(size*scale)
            name = 'AppIcon-512@2x.png' if pixels == 1024 else f'AppIcon-{pixels}.png'
            source.resize((pixels,pixels),Image.Resampling.LANCZOS).save(catalog/name)
            entries.append(dict(idiom=idiom,size=f'{size}x{size}',scale=f'{scale}x',filename=name))
(catalog/'Contents.json').write_text(json.dumps(dict(images=entries,info=dict(author='xcode',version=1)),indent=2)+'\n')
for name, pixels in [('icon-512.png',512),('icon-192.png',192),('apple-touch-icon.png',180)]:
    source.resize((pixels,pixels),Image.Resampling.LANCZOS).save(root/'icons'/name)
print(f'Validated RGB icon catalog: {len(entries)} entries')
