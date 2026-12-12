// Theme switch. Without JavaScript the site follows the system theme.
const root = document.documentElement;
const button = document.querySelector(".theme");
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : systemDark.matches);
const label = () => button.setAttribute("aria-label", `Switch to ${isDark() ? "light" : "dark"} theme`);

if (button) {
  button.hidden = false;
  label();
  systemDark.addEventListener("change", label);
  button.addEventListener("click", () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch { /* storage unavailable */ }
    label();
  });
}

// Everything below adds interaction. The pages read the same without it.
const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const make = (tag, props = {}, ...children) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
};
// Turns the text of a list item into a button, so the mouse, touch, and the keyboard all work.
const toButton = (el) => {
  const b = make("button", { type: "button" }, ...el.childNodes);
  el.append(b);
  return b;
};
const onlyOn = (items, chosen) => items.forEach((i) => i.classList.toggle("on", i === chosen));

// Reading progress and the current section in the menu
const progress = make("div", { className: "progress" });
progress.setAttribute("aria-hidden", "true");
document.body.append(progress);
const menu = $$('.top nav a[href^="#"]').map((a) => [a, document.querySelector(a.hash)]).filter(([, s]) => s);
const onScroll = () => {
  const room = root.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${room > 0 ? clamp(scrollY / room, 0, 1) : 0})`;
  let current = null;
  for (const [a, section] of menu) if (section.getBoundingClientRect().top < innerHeight * 0.4) current = a;
  if (room > 0 && scrollY >= room - 2 && menu.length) current = menu.at(-1)[0];
  for (const [a] of menu) a === current ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
};
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", onScroll);
onScroll();

// Sections ease in, and the numbers count up, the first time they are reached
if (!reduced.matches && "IntersectionObserver" in window) {
  const parts = $$(".intro, .feature > *, .repos article, .jobs > li, .offers li, .skills > div, .school, .loop li, .part, tbody tr, .proof > div")
    .filter((el) => el.getBoundingClientRect().top > innerHeight);
  const seen = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty("--d", `${Math.min(i, 5) * 0.08}s`);
      e.target.classList.add("arrive");
      e.target.classList.remove("wait");
      seen.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  parts.forEach((el) => { el.classList.add("wait"); seen.observe(el); });

  const counted = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      counted.unobserve(target);
      const text = target.dataset.count;
      const decimals = (text.split(".")[1] || "").length;
      const start = performance.now();
      const step = (now) => {
        const k = clamp((now - start) / 1100, 0, 1);
        target.textContent = k < 1 ? (text * (1 - (1 - k) ** 3)).toFixed(decimals) : text;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  });
  $$("[data-count]").forEach((el) => counted.observe(el));
}

// Lifecycle ring around the photo
const orbit = document.querySelector(".orbit");
if (orbit) {
  const stages = $$(".stages li", orbit);
  const caption = orbit.querySelector("figcaption");
  const arc = orbit.querySelector(".done");
  const pick = (li) => {
    onlyOn(stages, li);
    stages.forEach((s) => s.firstChild.setAttribute("aria-pressed", s === li));
    caption.textContent = li.dataset.note;
    arc.style.strokeDasharray = `${(stages.indexOf(li) + 1) * 25} 100`;
  };
  stages.forEach((li) => toButton(li).addEventListener("click", () => pick(li)));
  setTimeout(() => { if (!orbit.querySelector(".on")) pick(stages[0]); }, 500);
}

// Signals: synthetic traces that drift, and bump near the pointer. An orange mark flags the bump.
const canvas = document.querySelector(".signals");
if (canvas) {
  const hero = canvas.parentElement;
  const ctx = canvas.getContext("2d");
  const rows = 6;
  const pointer = { x: 0, y: 0, pull: 0, target: 0 };
  let w = 0, h = 0, time = 0, last = 0, frame = 0, visible = true, paused = reduced.matches;
  const wave = (x, r) => Math.sin(x * 0.006 + time * (0.5 + r * 0.07) + r * 2.1) * 13
    + Math.sin(x * 0.017 - time * 0.8 + r * 4.7) * 6 + Math.sin(x * 0.041 + time * 1.3 + r) * 2.5;
  const base = (r) => h * (0.1 + (r * 0.84) / (rows - 1));
  const bump = (x, r) => {
    const near = Math.exp(-(((base(r) - pointer.y) / 110) ** 2));
    return pointer.pull * near * 58 * Math.exp(-(((x - pointer.x) / 46) ** 2));
  };
  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1.5;
    let closest = 0;
    for (let r = 0; r < rows; r++) {
      if (Math.abs(base(r) - pointer.y) < Math.abs(base(closest) - pointer.y)) closest = r;
      ctx.beginPath();
      for (let x = 0; x <= w + 6; x += 6) ctx.lineTo(x, base(r) + wave(x, r) - bump(x, r));
      ctx.strokeStyle = "rgba(143, 220, 212, 0.15)";
      ctx.stroke();
    }
    if (pointer.pull > 0.05) {
      ctx.beginPath();
      ctx.arc(pointer.x, base(closest) + wave(pointer.x, closest) - bump(pointer.x, closest), 6, 0, 7);
      ctx.fillStyle = `rgba(255, 125, 85, ${0.9 * pointer.pull})`;
      ctx.fill();
    }
  };
  const tick = (now) => {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    pointer.pull += (pointer.target - pointer.pull) * Math.min(1, dt * 6);
    draw();
    run();
  };
  const run = () => {
    if (frame || paused || !visible || document.hidden) return;
    frame = requestAnimationFrame(tick);
  };
  const size = () => {
    const scale = Math.min(2, devicePixelRatio || 1);
    ({ width: w, height: h } = hero.getBoundingClientRect());
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw();
  };
  new ResizeObserver(size).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(hero);
  document.addEventListener("visibilitychange", run);
  hero.addEventListener("pointermove", (e) => {
    const box = hero.getBoundingClientRect();
    Object.assign(pointer, { x: e.clientX - box.left, y: e.clientY - box.top, target: 1 });
  });
  hero.addEventListener("pointerleave", () => { pointer.target = 0; });
  const toggle = make("button", { type: "button", className: "motion" });
  const name = () => {
    toggle.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paused ? "M7 4l13 8-13 8z" : "M6 4h4v16H6zM14 4h4v16h-4z"}"/></svg>`;
    toggle.title = paused ? "Play background motion" : "Pause background motion";
    toggle.setAttribute("aria-label", toggle.title);
  };
  toggle.addEventListener("click", () => { paused = !paused; name(); run(); });
  name();
  hero.append(toggle);
  run();
}

// Heat pump platform: choose a part, or follow one reading through all of them
const trace = document.querySelector(".trace");
if (trace) {
  const parts = $$(".layers > li", trace);
  const note = make("p", { textContent: "Select a part, or follow one reading through the platform." });
  note.setAttribute("aria-live", "polite");
  const play = make("button", { type: "button", className: "tool", textContent: "Follow a reading" });
  let turn = 0;
  const show = (li) => { onlyOn(parts, li); note.textContent = li.dataset.note; };
  parts.forEach((li) => {
    toButton(li.querySelector("strong"));
    li.addEventListener("click", () => { turn++; play.disabled = false; show(li); });
  });
  play.addEventListener("click", async () => {
    const mine = ++turn;
    play.disabled = true;
    for (const li of parts) {
      show(li);
      await sleep(2300);
      if (mine !== turn) return;
    }
    play.disabled = false;
    play.textContent = "Follow it again";
  });
  trace.append(make("div", { className: "controls" }, play, note));
}

// date2deal: the orchestrator sends a task to an agent and gets a reply
const agents = document.querySelector(".agents");
if (agents) {
  const list = $$("li", agents);
  const bus = agents.querySelector(".bus");
  const dot = make("i");
  const text = make("span", { textContent: "Select an agent to send it a task" });
  text.setAttribute("aria-live", "polite");
  bus.replaceChildren(text, dot);
  let turn = 0;
  const fly = async (li, back) => {
    if (reduced.matches) return sleep(500);
    const from = bus.getBoundingClientRect(), to = li.getBoundingClientRect();
    const a = { x: from.width / 2, y: -18 }, b = { x: to.left - from.left + to.width / 2, y: to.top - from.top + 4 };
    const at = (p) => `translate(${p.x - 7}px, ${p.y}px)`;
    const path = [{ transform: at(a), opacity: 1 }, { transform: at(b), opacity: 1 }];
    await dot.animate(back ? path.reverse() : path, { duration: 650, easing: "ease-in-out" }).finished.catch(() => {});
  };
  const send = async (li) => {
    const mine = ++turn, name = li.textContent;
    dot.getAnimations().forEach((a) => a.cancel());
    onlyOn(list, null);
    text.textContent = `Task sent to ${name}`;
    await fly(li, false);
    if (mine !== turn) return;
    onlyOn(list, li);
    await sleep(700);
    if (mine !== turn) return;
    await fly(li, true);
    if (mine !== turn) return;
    text.textContent = `Reply received from ${name}`;
  };
  list.forEach((li) => toButton(li).addEventListener("click", () => send(li)));
  agents.append(make("p", { className: "small muted aside", textContent: "Illustration of the message flow, not the live system." }));
}

// Skills: choose a project to see which ones it used
const skills = document.querySelector(".skills");
if (skills) {
  const used = {
    "Heat pump platform": "Python, SHAP, Captum, RAG, ChromaDB, BM25, MLflow, Prefect, Docker, GitHub Actions, CI/CD",
    "date2deal": "Python, LangGraph, A2A protocol, REST APIs, Web scraping",
    "LLM/VLM evaluation": "LLM/VLM evaluation, Model benchmarking, Data annotation, Error analysis, AI alignment",
    "RL agent evaluation": "Reinforcement learning, Error analysis",
    "Smart retail": "Python, Computer vision, LangChain, SQL",
    "Taxi trips": "Python, XGBoost, MLflow, Prefect, FastAPI, Docker",
    "Research assistant": "Python, RAG, LangChain, LangSmith",
    "Gmail agent": "Python, LangGraph, LangSmith, Docker",
  };
  const chips = $$(".chips li", skills);
  const buttons = Object.entries(used).map(([project, names]) => {
    const b = make("button", { type: "button", className: "tool", textContent: project });
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true";
      buttons.forEach((x) => x.setAttribute("aria-pressed", String(on && x === b)));
      const set = new Set(on ? names.split(", ") : []);
      chips.forEach((c) => c.classList.toggle("on", set.has(c.textContent)));
      skills.classList.toggle("picking", on);
    });
    return b;
  });
  skills.before(make("div", { className: "picker" }, make("p", { textContent: "Choose a project to see the skills behind it." }), make("div", {}, ...buttons)));
}

// Case study: what a 3.3% average error means at a given COP
const scale = document.querySelector(".scale[data-mape]");
if (scale) {
  const svg = scale.querySelector("svg");
  const x = (cop) => 20 + ((cop - 1) / 5) * 600;
  const input = make("input", { type: "range", min: "1.5", max: "5.5", step: "0.1", value: "3" });
  const out = make("output");
  const [low, mid, high, title] = $$("text", svg);
  svg.querySelector(".axis").nextElementSibling.setAttribute("height", "20");
  const set = () => {
    const cop = Number(input.value), error = cop * Number(scale.dataset.mape);
    const band = svg.querySelector(".band-mark");
    band.setAttribute("x", x(cop - error));
    band.setAttribute("width", x(cop + error) - x(cop - error));
    svg.querySelector(".true").setAttribute("d", `M${x(cop)} 28v36`);
    low.textContent = "1.00"; high.textContent = "6.00"; mid.textContent = cop.toFixed(2); title.textContent = "average error";
    for (const t of [mid, title]) t.setAttribute("x", x(cop));
    out.textContent = `${(cop - error).toFixed(2)} to ${(cop + error).toFixed(2)}`;
    svg.setAttribute("aria-label", `Scale from a COP of 1 to 6. The average error around ${cop.toFixed(2)} runs from ${out.textContent}.`);
  };
  input.addEventListener("input", set);
  scale.prepend(make("label", {}, "Move the COP of the unit", input));
  scale.querySelector("label").after(out);
  set();
}

// Contact: copy the address
const mail = document.querySelector('.contact p a[href^="mailto:"]');
if (mail && navigator.clipboard) {
  const copy = make("button", { type: "button", className: "button copy", textContent: "Copy my email address" });
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(mail.textContent); copy.textContent = "Address copied"; } catch { copy.textContent = "Select the address above to copy it"; }
    setTimeout(() => { copy.textContent = "Copy my email address"; }, 2500);
  });
  document.querySelector(".contact .actions").append(copy);
}
