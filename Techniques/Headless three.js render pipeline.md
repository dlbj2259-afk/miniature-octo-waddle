---
type: technique
tags: [technique, rendering, three-js, ffmpeg]
used-in: ["[[Small Business Boom]]"]
---
# Headless three.js render pipeline

This turns a browser animation into a **deterministic** video, so frames never drop and every render comes out identical.

## How it works
1. Serve the project folder from a tiny local HTTP server.
2. Launch headless Chromium with Playwright. Add `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` so WebGL works without a GPU.
3. Open the page with `?render`. The page sets `window.__ready = true` when it has finished loading, and it exposes:
   - `window.TOTAL`: timeline length in seconds
   - `window.renderAt(t)`: draws the exact frame for time `t` (no `requestAnimationFrame` clock)
4. For each frame `n`, call `renderAt(n / FPS)`, take a JPEG screenshot, and pipe it to ffmpeg:
   ```
   ffmpeg -f image2pipe -framerate 30 -c:v mjpeg -i - \
          -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -movflags +faststart out.mp4
   ```
5. Respect stdin back-pressure (`drain`) so memory stays flat.

## Useful flags (from `render.cjs`)
- `--stills 2,10,30` writes PNGs at those timestamps, which is fast for checking a look.
- `--from 0 --to 10 --out out/test.mp4` renders only part of the timeline.
- `--fps 30`

## Gotchas
- Make every animation a pure function of `t`. No `Math.random()` without a seed and no wall-clock time.
- `yuv420p` + `faststart` keeps the file playable on phones and in browsers.
- Software WebGL is slow (a few fps), so budget render time.

Reference implementation: `boom-video/render.cjs`
