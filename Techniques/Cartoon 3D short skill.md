---
type: technique
tags: [technique, skill, remotion, three-js, cartoon]
source: https://github.com/mromidev/claude-animated-shorts
skill: .claude/skills/cartoon-3d-short/
---
# Cartoon 3D short skill

This is a Claude skill (`cartoon-3d-short`) for **55–70 s vertical cartoon story shorts**. Flat 2D characters with ink outlines move through a painted 3D world, with lens blur, gliding cameras, a synthesized march score and sound effects. It renders with three.js inside Remotion, with no AI video generator.

- **Use it:** tell Claude *"Use the cartoon short skill and make a short about …"*
- **Lives in:** `.claude/skills/cartoon-3d-short/` (loads automatically in sessions on this repo)
- **Upstream:** [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) (MIT code and docs)
- **Needs:** Node, Python 3, ffmpeg, and a Remotion project with `@remotion/three`

## Pipeline
1. **Topic and facts.** Pick one surprising true story with a visible cause and effect, plus an everyday analogy that explains it.
2. **Script.** Aim for about 3.7 words/s. The beats go hook → setting → escalation → snap → "Luckily… / Unluckily…" → explanation → consequence → callback twist.
3. **Voice.** Record `voice.wav` and make `words.json` word timings. Everything is timed to the words.
4. **Shot plan** in `story.ts`: `SHOTS`, `CAMS`, `XFADE`, `KICKS`, `DOF`
5. **World and characters.** Lights, two-tone shading, painted textures, ink outlines.
6. **Stills, then QA, then render.** The final export is 1440×2560 with `--scale 1.3333`.
7. **Sound.** The standard mix is music +3 dB and SFX −6 dB, with the voice unchanged.

## House rules from the skill
- No captions or labels in the video. English only. Keep the voice in one steady tone.
- Every joke must be a researched real fact.
- Story, characters and voice are always original. The references are for the look only.

## Not in this repo
The skill's reference frames and contact sheets are **private style-study material** and must never be published, so they are gitignored here. To use them, clone the upstream repo locally, e.g. into `~/.claude/skills/cartoon-3d-short/`.

## Compare
- [[Headless three.js render pipeline]]: the simpler Playwright and ffmpeg route used for [[Small Business Boom]]
- [[Beat-driven timeline]]: the same idea of timing everything to the script
