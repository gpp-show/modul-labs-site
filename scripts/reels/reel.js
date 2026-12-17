// Scratch-only: draws text into recorded reel frames (hero), and records How it works on a fixed clock.
(() => {
  const FG = "#EDEDEA", SOFT = "#D0D0CD", MUTED = "#A6A6A3", LINE = "rgba(237,237,234,.16)";
  const textBox = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const logo = new Image(); logo.src = "logo/White-Wordmark1.svg";

  // ---------- hero: "YOUR NEXT" + the typed room, where and how the page sets them ----------
  let n = 0;
  window.__reelOverlay = (g, W) => {
    const stage = document.getElementById("stage"), R = W / stage.clientWidth, top0 = stage.getBoundingClientRect().top;
    const h1 = document.querySelector(".headline h1"), cs = getComputedStyle(h1);
    g.save();
    g.font = `600 ${parseFloat(cs.fontSize) * R}px "BDO Grotesk"`;
    g.letterSpacing = `${parseFloat(cs.letterSpacing) * R}px`;
    g.fillStyle = FG; g.textBaseline = "alphabetic";
    g.shadowColor = "rgba(8,8,9,.35)"; g.shadowBlur = 24;
    const draw = (el, text) => {
      if (!text) return;
      const r = textBox(el), m = g.measureText(text);
      g.fillText(text, r.left * R, (r.top - top0) * R + m.fontBoundingBoxAscent);
    };
    draw(h1.querySelector(".fixed"), "YOUR NEXT");
    const typed = document.getElementById("typed");
    draw(typed, typed.textContent.toUpperCase());
    // the caret blinks once a second, as on the page
    n++;
    if (Math.floor(n / 15) % 2 === 0) {
      const c = h1.querySelector(".caret").getBoundingClientRect();
      g.shadowBlur = 0; g.fillRect(c.left * R, (c.top - top0) * R, c.width * R, c.height * R);
    }
    g.restore();
    // the Modul wordmark, small, at the foot
    const lw = W * 0.26, lh = lw * logo.naturalHeight / logo.naturalWidth;
    if (logo.complete && logo.naturalWidth) { g.globalAlpha = 0.9; g.drawImage(logo, (W - lw) / 2, g.canvas.height - lh - W * 0.2, lw, lh); g.globalAlpha = 1; }
  };

  // ---------- How it works: fixed clock, the copy drawn over the build ----------
  if (!new URLSearchParams(location.search).has("recordhow")) return;
  document.head.insertAdjacentHTML("beforeend", "<style>.what-lede{display:none!important} #how .what-copy{padding-bottom:27svh!important}</style>");   // the copy sits higher, clear of Instagram's caption, and the stand frames above it
  const FPS = 30, UP = "http://127.0.0.1:5190/upload?name=";
  const out = document.createElement("canvas"), g = out.getContext("2d");
  const wrap = (text, width) => {
    const words = text.split(/\s+/), lines = []; let line = "";
    for (const w of words) { const t = line ? line + " " + w : w; if (g.measureText(t).width > width && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line); return lines;
  };
  const steps = [...document.querySelectorAll("#how .how-steps li")].map((li) => ({ name: li.querySelector("b").textContent, text: li.querySelector("p").textContent.replace(/ /g, " ") }));
  let shown = 0, prev = 0, since = 99, frameNo = 0;
  window.__howRec = { done: false, frames: 0 };
  const compose = () => {
    const pin = document.querySelector("#how .what-pin"), R = 2, W = pin.clientWidth * R, H = pin.clientHeight * R;
    out.width = W; out.height = H;
    // the section's own backdrop
    g.fillStyle = "#0E0E0F"; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W * 0.64, H * 0.54); g.scale(W * 0.66, H * 0.74);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grd.addColorStop(0, "#5a5a60"); grd.addColorStop(0.42, "#3e3e43"); grd.addColorStop(0.76, "#232326"); grd.addColorStop(1, "#0E0E0F");
    g.fillStyle = grd; g.fillRect(-2, -2, 4, 4); g.restore();
    g.drawImage(window.__how.canvas, 0, 0, W, H);
    // the dark wash under the words (as the page's phone layout)
    const wash = g.createLinearGradient(0, H * 0.42, 0, H);
    wash.addColorStop(0, "rgba(14,14,15,0)"); wash.addColorStop(0.38, "rgba(14,14,15,.82)"); wash.addColorStop(1, "rgba(14,14,15,.94)");
    g.fillStyle = wash; g.fillRect(0, H * 0.42, W, H * 0.58);
    // words: heading where the page puts it, then the step being played
    const pr = pin.getBoundingClientRect(), h2 = document.querySelector("#how h2"), hcs = getComputedStyle(h2), hb = textBox(h2);
    const x = hb.left * R, pad = x;
    g.fillStyle = FG; g.textBaseline = "alphabetic";
    g.font = `600 ${parseFloat(hcs.fontSize) * R * 1.35}px "BDO Grotesk"`; g.letterSpacing = `${parseFloat(hcs.letterSpacing) * R * 1.35}px`;
    // the block ends at 80% of the height (Instagram's caption and buttons cover the rest); measure the tallest step
    const BODY = W * 0.039, LH = BODY * 1.38;
    g.save(); g.font = `400 ${BODY}px "BDO Grotesk"`; const maxLines = Math.max(...steps.map((st) => wrap(st.text, W - pad * 2).length)); g.restore();
    const headA = g.measureText("H").fontBoundingBoxAscent;
    const blockH = headA + W * 0.05 + W * 0.075 + W * 0.065 + (maxLines - 1) * LH;
    let y = H * 0.8 - blockH + headA;
    g.fillText("HOW IT WORKS", x, y);
    // four ticks: which step this is
    y += W * 0.05;
    const tw = (W - pad * 2 - 3 * 12) / 4;
    for (let i = 0; i < 4; i++) { g.fillStyle = i === shown ? FG : LINE; g.fillRect(x + i * (tw + 12), y, tw, 4); }
    // the step: fades across when it changes
    const drawStep = (s, alpha) => {
      if (alpha <= 0) return;
      g.globalAlpha = alpha;
      let yy = y + W * 0.075;
      g.fillStyle = FG; g.font = `500 ${W * 0.034}px "BDO Grotesk"`; g.letterSpacing = `${W * 0.034 * 0.06}px`;
      g.fillText(s.name.toUpperCase(), x, yy);
      yy += W * 0.065;
      g.fillStyle = SOFT; g.font = `400 ${BODY}px "BDO Grotesk"`; g.letterSpacing = "0px";
      for (const line of wrap(s.text, W - pad * 2)) { g.fillText(line, x, yy); yy += LH; }
      g.globalAlpha = 1;
    };
    // the old step fades out, then the new one fades in (never both at once)
    drawStep(steps[prev], 1 - since / 0.25);
    drawStep(steps[shown], Math.min(1, (since - 0.25) / 0.3));
    // the Modul wordmark at the top
    const lw = W * 0.26, lh = lw * logo.naturalHeight / logo.naturalWidth;
    if (logo.complete && logo.naturalWidth) { g.globalAlpha = 0.9; g.drawImage(logo, (W - lw) / 2, W * 0.12, lw, lh); g.globalAlpha = 1; }
  };
  window.__startHowRec = async () => {
    let now = 0, packed = false;
    window.__how.setLast(0);
    for (;;) {
      now += 1000 / FPS;
      window.__how.frame(now);
      const st = window.__how.state;
      if (st.step !== shown) { prev = shown; shown = st.step; since = 0; } else since += 1 / FPS;
      if (st.phase === "pack") packed = true;
      if (packed && st.phase === "build") break;            // one whole loop: kit, build, pack-out
      compose();
      const blob = await new Promise((r) => out.toBlob(r, "image/jpeg", 0.93));
      frameNo++;
      await fetch(UP + `f${String(frameNo).padStart(5, "0")}.jpg`, { method: "POST", body: blob });
      window.__howRec.frames = frameNo;
    }
    window.__howRec.done = true;
  };
})();
