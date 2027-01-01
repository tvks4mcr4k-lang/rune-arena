#!/usr/bin/env python3
"""ルーンアリーナのPWAアイコンPNGを生成する（Pillow使用）。
使い方: python3 scripts/generate-icons.py
出力: public/icons/icon-192.png / icon-512.png / icon-maskable-512.png / apple-touch-icon.png

デザインはYouTubeバナーのフラットロゴそのもの（金のカード線画＋菱形ルーン＋
赤青の菱形）を切り抜いて濃紺地に置いたもの。元画像は
~/workspace/youtube-channel/ のバナーwebp（切り抜き範囲は下記EMBLEM_BOX）。
生成後は scripts/write-icons.js のbase64も更新すること（サーバー起動時に
write-icons.js がPNGを書き出すため、配信されるのはそちら）。
"""
import os
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
SRC = os.path.expanduser(
    '~/workspace/youtube-channel/'
    'media-generation-youtube-channel-banner-wide-16-0-1c648fd2-354a-47ab-bd0a-36e2db9dab9c.webp')
EMBLEM_BOX = (840, 320, 1720, 880)  # バナー2560x1440内のエンブレム範囲
BG = (1, 15, 53)                    # #010f35 濃紺（バナー地色）


def emblem():
    return Image.open(SRC).convert('RGB').crop(EMBLEM_BOX)


def draw_icon(size, maskable=False):
    em = emblem()
    canvas = Image.new('RGB', (size, size), BG)
    # maskable は安全領域（中央80%）に収める
    w = int(size * (0.76 if maskable else 0.94))
    h = int(em.height * w / em.width)
    canvas.paste(em.resize((w, h), Image.LANCZOS), ((size - w) // 2, (size - h) // 2))
    return canvas.quantize(colors=128, method=Image.MEDIANCUT)


def main():
    os.makedirs(OUT, exist_ok=True)
    draw_icon(192).save(os.path.join(OUT, 'icon-192.png'), optimize=True)
    draw_icon(512).save(os.path.join(OUT, 'icon-512.png'), optimize=True)
    draw_icon(512, maskable=True).save(os.path.join(OUT, 'icon-maskable-512.png'), optimize=True)
    draw_icon(180).save(os.path.join(OUT, 'apple-touch-icon.png'), optimize=True)
    print('icons generated in', os.path.normpath(OUT))


if __name__ == '__main__':
    main()
