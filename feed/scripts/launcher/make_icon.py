"""The Mac launcher's icon: the app's play tile (DRCS orange to PPV teal) on a dark rounded square."""
import sys
from PIL import Image, ImageDraw

S = 1024
out = sys.argv[1]
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle((60, 60, S - 60, S - 60), radius=210, fill=(11, 13, 16, 255))
# gradient tile
tile = Image.new("RGBA", (680, 486))
a, b = (242, 165, 65), (60, 198, 176)
px = tile.load()
for y in range(486):
    for x in range(680):
        t = (x / 680 + y / 486) / 2
        px[x, y] = tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)
mask = Image.new("L", tile.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, 679, 485), radius=146, fill=255)
img.paste(tile, (172, 269), mask)
d.polygon([(439, 415), (439, 609), (609, 512)], fill=(11, 13, 16, 255))
img.save(out)
