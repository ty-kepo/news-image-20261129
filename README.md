# The World in One Day — Sunday 29 November 2026

[![make.fun · news-image-20261129](https://make.fun/badge/news-image-20261129.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![rank](https://make.fun/badge/news-image-20261129/ty-kepo/news-image-20261129/rank.svg)](https://make.fun/bounty/news-image-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![reward](https://make.fun/badge/news-image-20261129/ty-kepo/news-image-20261129/reward.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)

A make.fun entry for the bounty
[Sum up 29 November's world news in one image](https://make.fun/bounty/news-image-20261129):
a 1024×1024 newspaper front page that sums up Sunday 29 November 2026 in one
image — 36 verified world news stories, drawn by a program, not by an AI image
generator.

## The image

`entry.png` is a dense front page: the headline **"THE WORLD IN ONE DAY"**,
thirteen numbered story panels — each with a small scene drawn by code
(Taipei 101, a Madrid skyline, a tanker at Hormuz, a tennis court, a bank,
server racks and more) — a "WHERE IT HAPPENED" world map with 24 red
location dots, a UTC timeline strip, a list of 23 more stories, and a
"DATE CHECK" footer proving every story happened or was first reported on
that day. The design is deliberately rich and full — never plain.

## How it is made

`main.ts` (Node 22, standard library only) draws the whole image from scratch:
its own PNG encoder (zlib + CRC32), its own 5×7 bitmap font, its own
continent outlines, and thirteen hand-drawn scenes. It reads no network and
no files beyond the script itself. Running it twice produces byte-identical
output (deterministic).

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png (1024x1024, under 1 MiB)
```

## Stories

All 36 stories, with sources, are listed in [STORIES.md](STORIES.md).
Every story happened, or was first reported, on Sunday 29 November 2026.
Stories from other days (the 100th Macy's parade on Saturday 28 November,
the US Thanksgiving storm of 26 November, the Merkury sinking of 22
November) were left out on purpose and are named in the image's DATE CHECK
footer.
