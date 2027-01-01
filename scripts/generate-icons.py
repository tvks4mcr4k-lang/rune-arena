#!/usr/bin/env python3
"""ルーンアリーナのPWAアイコンPNGを生成する（Pillow使用）。
使い方: python3 scripts/generate-icons.py
出力: public/icons/icon-192.png / icon-512.png / icon-maskable-512.png / apple-touch-icon.png

元画像は中心合わせ済みの ~/workspace/youtube-channel/channel-icon-800.png
（エンブレム全体が収まり赤青菱形が切れない版）。正方形なのでそのまま縮小する。
maskable は安全領域（中央80%）に収める。
生成後は scripts/write-icons.js のbase64も更新すること（サーバー起動時に
write-icons.js がPNGを書き出すため、配信されるのはそちら）。
"""
import os
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
SRC = os.path.expanduser('~/workspace/youtube-channel/channel-icon-800.png')


def draw_icon(size, maskable=False):
    src = Image.open(SRC).convert('RGB')
    if not maskable:
        return src.resize((size, size), Image.LANCZOS).quantize(colors=128, method=Image.MEDIANCUT)
    canvas = Image.new('RGB', (size, size), src.getpixel((5, 5)))
    w = int(size * 0.8)
    canvas.paste(src.resize((w, w), Image.LANCZOS), ((size - w) // 2, (size - w) // 2))
    return canvas.quantize(colors=128, method=Image.MEDIANCUT)


def main():
    os.makedirs(OUT, exist_ok=True)
    draw_icon(192).save(os.path.join(OUT, 'icon-192.png'), optimize=True)
    draw_icon(512).save(os.path.join(OUT, 'icon-512.png'), optimize=True)
    draw_icon(512, maskable=True).save(os.path.join(OUT, 'icon-maskable-512.png'), optimize=True)
    draw_icon(180).save(os.path.join(OUT, 'apple-touch-icon.png'), optimize=True)
    print('icons generated')


if __name__ == '__main__':
    main()
