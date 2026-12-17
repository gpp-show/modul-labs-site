// Event date: a calendar drop-down drawn in the page, from today on, weeks starting Monday.
// The browser's own date picker can't be opened from a click when the site is embedded, and it looks different everywhere.
// Every .field.date on the page gets one: it holds a .date-btn (with a <span> label), a hidden <input> for the value and a .cal panel.
(() => {
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const long = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
  const short = { weekday: "short", day: "numeric", month: "short", year: "numeric" };

  const setup = (field) => {
    const btn = field.querySelector(".date-btn"), label = btn.querySelector("span"), value = field.querySelector("input[type=hidden]");
    const cal = field.querySelector(".cal"), grid = cal.querySelector(".cal-grid"), monthEl = cal.querySelector(".cal-head b");
    const [prev, next] = cal.querySelectorAll(".cal-nav"), placeholder = label.textContent;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let view = new Date(today.getFullYear(), today.getMonth(), 1), focusDay = null;

    const draw = () => {
      monthEl.textContent = view.toLocaleDateString("en-NZ", { month: "long", year: "numeric" });
      prev.disabled = view <= new Date(today.getFullYear(), today.getMonth(), 1);
      const lead = (view.getDay() + 6) % 7, days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      let html = "<span></span>".repeat(lead);
      for (let n = 1; n <= days; n++) {
        const d = new Date(view.getFullYear(), view.getMonth(), n), k = iso(d);
        html += `<button type="button" data-d="${k}" aria-label="${d.toLocaleDateString("en-NZ", long)}"${d < today ? " disabled" : ""}${k === iso(today) ? ' class="today"' : ""} aria-pressed="${k === value.value}" tabindex="-1">${n}</button>`;
      }
      grid.innerHTML = html;
      const target = grid.querySelector(`[data-d="${focusDay}"]:not(:disabled)`) || grid.querySelector('[aria-pressed="true"]') || grid.querySelector("button:not(:disabled)");
      if (target) target.tabIndex = 0;
      return target;
    };
    const open = () => {
      const picked = value.value ? new Date(value.value + "T00:00") : today;
      view = new Date(picked.getFullYear(), picked.getMonth(), 1); focusDay = iso(picked);
      cal.hidden = false; btn.setAttribute("aria-expanded", "true");
      draw()?.focus({ preventScroll: true });
      // keep the whole calendar on screen when the field sits low in the window
      const r = cal.getBoundingClientRect();
      if (r.bottom > innerHeight - 12) scrollBy({ top: r.bottom - innerHeight + 24, behavior: "smooth" });
    };
    const close = (refocus) => { cal.hidden = true; btn.setAttribute("aria-expanded", "false"); if (refocus) btn.focus(); };
    const pick = (k) => {
      value.value = k;
      label.textContent = new Date(k + "T00:00").toLocaleDateString("en-NZ", short);
      btn.classList.add("set"); close(true);
    };
    const step = (months) => { view = new Date(view.getFullYear(), view.getMonth() + months, 1); draw(); };

    btn.addEventListener("click", () => (cal.hidden ? open() : close()));
    prev.addEventListener("click", () => step(-1)); next.addEventListener("click", () => step(1));
    grid.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && !b.disabled) pick(b.dataset.d); });
    // arrows move by day / week (crossing months), Escape closes without closing whatever panel the form sits in
    cal.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); return; }
      const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      const cur = e.target.closest(".cal-grid button");
      if (!move || !cur) return;
      e.preventDefault();
      const d = new Date(cur.dataset.d + "T00:00"); d.setDate(d.getDate() + move);
      if (d < today) return;
      focusDay = iso(d);
      if (d.getMonth() !== view.getMonth()) view = new Date(d.getFullYear(), d.getMonth(), 1);
      draw()?.focus();
    });
    document.addEventListener("pointerdown", (e) => { if (!cal.hidden && !field.contains(e.target)) close(); });
    // a form reset clears the date too
    field.closest("form")?.addEventListener("reset", () => { value.value = ""; label.textContent = placeholder; btn.classList.remove("set"); close(); });
  };

  const run = () => document.querySelectorAll(".field.date").forEach(setup);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
