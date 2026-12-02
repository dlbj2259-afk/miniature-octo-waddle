---
type: technique
tags: [technique, timing, captions]
used-in: ["[[Small Business Boom]]"]
---
# Beat-driven timeline

Structure the whole animation as a list of **beats**. Each beat is one caption plus one story moment, and the timing comes from the text.

## Pattern
```js
const BEATS = [
  { k: 'm', v: 0, cap: '[Millions] of Americans decide to start businesses.' },
  // k = counter unit, v = counter value, [brackets] = highlighted words
];
const INTRO = 3.2, OUTRO = 12.0;
let acc = INTRO;
for (const b of BEATS) { b.d = /* duration from caption length */; b.start = acc; acc += b.d; }
```
- The **duration comes from caption length**, so reading pace stays even.
- A separate `KEYS` array holds camera keyframes indexed by beat position. Interpolate between them with a smoothstep.
- `[word]` marks highlighted words in word-by-word captions.
- A progress bar with one tick per beat shows how far along the viewer is.

## Why
To edit the story, you only change the text. Timing, captions, progress bar and camera all follow.

Used in [[Small Business Boom]].
