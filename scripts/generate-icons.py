#!/usr/bin/env python3
"""ルーンアリーナのPWAアイコンPNGを生成する（Pillow使用）。
使い方: python3 scripts/generate-icons.py
出力: public/icons/icon-192.png / icon-512.png / icon-maskable-512.png / apple-touch-icon.png
"""
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
BG = (27, 16, 53, 255)        # #1b1035
GOLD = (255, 210, 63, 255)    # #ffd23f
RED = (217, 4, 41, 255)
BLUE = (67, 97, 238, 255)
WHITE = (255, 255, 255, 255)


def draw_icon(size, maskable=False):
    img = Image.new('RGBA', (size, size), BG)
    d = ImageDraw.Draw(img)
    # maskable は安全領域（中央80%）に収める
    pad = size * 0.20 if maskable else size * 0.08
    cx = cy = size / 2
    r = size / 2 - pad
    # ルーンの菱形（二重）
    for rr, color, width in [(r, GOLD, max(4, size // 28)), (r * 0.72, WHITE, max(3, size // 40))]:
        d.polygon([(cx, cy - rr), (cx + rr, cy), (cx, cy + rr), (cx - rr, cy)],
                  outline=color, width=width)
    # 中央の剣（斜めの刃＋鍔＋柄）
    blade = r * 0.95
    w = max(4, size // 22)
    d.line([(cx - blade * 0.55, cy + blade * 0.55), (cx + blade * 0.62, cy - blade * 0.62)],
           fill=WHITE, width=w)
    # 剣先
    tip = (cx + blade * 0.78, cy - blade * 0.78)
    d.polygon([tip,
               (cx + blade * 0.45, cy - blade * 0.62),
               (cx + blade * 0.62, cy - blade * 0.45)], fill=WHITE)
    # 鍔
    gx, gy = cx - blade * 0.42, cy + blade * 0.42
    d.line([(gx - blade * 0.22, gy - blade * 0.22), (gx + blade * 0.22, gy + blade * 0.22)],
           fill=GOLD, width=w)
    # 赤vs青の点（チーム戦の象徴）
    dot = max(5, size // 18)
    d.ellipse([cx - r * 0.95 - dot, cy - dot, cx - r * 0.95 + dot, cy + dot], fill=RED)
    d.ellipse([cx + r * 0.95 - dot, cy - dot, cx + r * 0.95 + dot, cy + dot], fill=BLUE)
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    draw_icon(192).save(os.path.join(OUT, 'icon-192.png'))
    draw_icon(512).save(os.path.join(OUT, 'icon-512.png'))
    draw_icon(512, maskable=True).save(os.path.join(OUT, 'icon-maskable-512.png'))
    draw_icon(180).save(os.path.join(OUT, 'apple-touch-icon.png'))
    print('icons generated in', os.path.normpath(OUT))


if __name__ == '__main__':
    main()
