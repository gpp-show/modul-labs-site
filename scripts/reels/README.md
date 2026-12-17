# Instagram reels (9:16) — how they were made, 16 Dec 2026

Not part of the site. These files plus three small hooks made `exports/reels/*.mp4`.

1. Copy `web/` somewhere scratch, add `<script src="reel.js"></script>` before `</body>` (as `index_reel.html`), put `reel.js` beside it.
2. Hooks in the scratch copy only:
   - `js/hero.js`, record block: after `g.drawImage(canvas, 0, 0);` add `window.__reelOverlay?.(g, out.width, out.height);`
   - `js/assembly.js`: `const REC = new URLSearchParams(location.search).has("recordhow");`; pixel ratio 2 when REC; skip
     `adaptQuality` and every `requestAnimationFrame(frame)` when REC; after `section.classList.add("ready")` expose
     `window.__how = { frame, canvas, setLast(v) { last = v; }, get state() { return { phase, t, wait, rest, step: shownStep, ratio, visible }; } }`.
3. `python3 receiver.py <frames_dir> 5190`, viewport 540x960.
   - Hero: open `index_reel.html?record=2`; frames arrive for the second full loop (~1490).
   - How it works: open `index_reel.html?recordhow#how`, then run `__startHowRec()` in the console (one build + pack-out, ~1090 frames).
4. `ffmpeg -framerate 30 -i f%05d.jpg -f lavfi -i anullsrc=r=48000:cl=stereo -shortest -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -c:a aac -movflags +faststart out.mp4`

Text stays above 80% of the height: Instagram's caption and buttons cover the bottom fifth.
