---
type: animation
status: rendered
format: vertical 9:16
resolution: 1080x1920
duration: 78s
fps: 30
engine: three.js
source: boom-video/
render: boom-video/out/small-business-boom-web.mp4
created: 2026-12-02
updated: 2026-12-02
tags: [animation, explainer, 3d, economics]
---
# What if America had a small-business boom?

> A 3D explainer that follows a sudden wave of new businesses from the first minute to five years out.

## Output
![[boom-video/out/small-business-boom-web.mp4]]

The full-quality master (`out/small-business-boom.mp4`) is gitignored because it is too big for GitHub. Re-render it locally.

## Specs
- **Aspect / resolution:** 9:16, 1080×1920
- **Length:** about 78 s (3.2 s intro, 14 beats, 12 s outro)
- **Audio:** none. Add music or a voiceover in an editor.
- **Engine:** three.js 0.180, rendered frame by frame in headless Chromium and encoded with ffmpeg

## Beats
| # | Counter | Caption |
|---|---|---|
| 1 | 0 min | Millions of Americans decide to start businesses. |
| 2 | 1 min | Online business filings spike. |
| 3 | 2 min | Loan and credit applications surge, but approvals take weeks. |
| 4 | 3 min | Orders for equipment and inventory hit suppliers. |
| 5 | 5 min | Payments are authorized. Most settle over the next day or two. |
| 6 | 10 min | Suppliers start filling orders from existing inventory. |
| 7 | 30 min | The national economy looks almost unchanged. |
| 8 | 60 min | Nearly all of the new businesses exist only on paper. |
| 9 | 24 h | Filings, purchases and business plans keep piling up. |
| 10 | 7 days | Online and service businesses open. Storefronts still wait on leases and permits. |
| 11 | 30 days | Workers leave old jobs. Rent, equipment and wages rise in hot sectors. Prices fall in crowded niches. |
| 12 | 6 months | Successful businesses expand. Others run out of cash and close. |
| 13 | 1 year | About 1 in 5 has closed. A few fast-growing firms create most of the new jobs. |
| 14 | 5 years | About half survive, reshaping neighborhoods, competition and local economies. |

Outro: two "The science" cards citing Census Business Formation Statistics and BLS Business Employment Dynamics.

## Visual language
- Blueprint tiles and beams stand for filings.
- Amber pulses go to lenders and cyan pulses go to suppliers.
- Green flows are payments, and crates are shipped inventory.
- Day breaks after 24 hours.
- Scaffolding means waiting on permits. Then shops open and ▲/▼ market signals appear.
- Expansions, closures, "+ JOBS" towers, and trees by year 5.

## Source files
- `boom-video/index.html`: scene, overlay and timeline (`BEATS`, `KEYS`)
- `boom-video/render.cjs`: frame renderer (see [[Headless three.js render pipeline]])
- `boom-video/README.md`: full project readme

## Render
```bash
cd boom-video && npm install && node render.cjs
```
Stills for review: `node render.cjs --stills 5,20,47,62`

## Ideas for a v2
- [ ] Voiceover + music bed
- [ ] Horizontal 16:9 cut

## Related
- [[Beat-driven timeline]]
- [[Idea Inbox]]
