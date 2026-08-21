/* Arcade-grade VFX: particles, shockwaves, screen shake, bath ambience. */

const Fx = (() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let bg;
  let fg;
  let bctx;
  let fctx;
  let w = 1;
  let h = 1;
  let dpr = 1;
  let parts = [];
  let rings = [];
  let time = 0;
  let heat = 0;
  let tags = [];
  let mode = "title";
  let shake = 0;
  let flash = 0;
  let flashRgb = "255,255,255";
  let ambientAcc = 0;
  const MAX = reduced ? 28 : 110;

  function fit() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = innerWidth;
    h = innerHeight;
    for (const c of [bg, fg]) {
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn(p) {
    if (parts.length >= MAX) parts.splice(0, parts.length - MAX + 8);
    p.max = p.max || p.life;
    parts.push(p);
  }

  function ring(x, y, color, grow) {
    rings.push({ x, y, r: 8, max: grow || 140, a: 1, color });
  }

  function burst(n, make) {
    const count = reduced ? Math.ceil(n * 0.4) : n;
    for (let i = 0; i < count; i++) spawn(make(i, count));
  }

  const api = {
    init() {
      bg = document.getElementById("fx-bg");
      fg = document.getElementById("fx-fg");
      bctx = bg.getContext("2d");
      fctx = fg.getContext("2d");
      fit();
      addEventListener("resize", fit, { passive: true });
      requestAnimationFrame(loop);
    },
    setMode(m) {
      mode = m;
      document.body.dataset.mode = m;
    },
    setHeat(v) {
      heat = v / 100;
    },
    setBath(bath) {
      tags = bath ? bath.tags.slice() : [];
      document.body.dataset.bath = bath ? bath.id : "";
    },
    wipe() {
      const el = document.getElementById("wipe");
      el.classList.remove("go");
      void el.offsetWidth;
      el.classList.add("go");
    },
    flash(rgb, amt) {
      flashRgb = rgb;
      flash = amt || 0.55;
    },
    hit(power) {
      shake = Math.max(shake, power || 0.4);
    },
    splash(cold) {
      api.hit(cold ? 0.55 : 0.38);
      api.flash(cold ? "180,230,255" : "230,210,180", 0.35);
      ring(w * 0.5, h * 0.38, cold ? "rgba(170,220,255,0.7)" : "rgba(255,210,140,0.55)", 180);
      burst(cold ? 36 : 28, () => ({
        kind: "drop",
        x: 0.5 + (Math.random() - 0.5) * 0.28,
        y: 0.4,
        vx: (Math.random() - 0.5) * 0.55,
        vy: -0.55 - Math.random() * 0.45,
        g: 1.6,
        life: 0.55 + Math.random() * 0.4,
        r: 2 + Math.random() * 5,
        color: cold ? "rgba(190,235,255,0.9)" : "rgba(255,236,210,0.85)",
      }));
    },
    sparks() {
      burst(22, () => ({
        kind: "spark",
        x: 0.5 + (Math.random() - 0.5) * 0.4,
        y: 0.55,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -0.15 - Math.random() * 0.4,
        g: 0.2,
        life: 0.5 + Math.random() * 0.5,
        r: 1 + Math.random() * 2,
        color: "rgba(255,170,60,0.95)",
      }));
    },
    stomp() {
      api.hit(0.5);
      api.flash("244,201,93", 0.28);
      ring(w * 0.5, h * 0.42, "rgba(244,201,93,0.8)", 220);
      burst(18, () => ({
        kind: "star",
        x: 0.5 + (Math.random() - 0.5) * 0.5,
        y: 0.38 + Math.random() * 0.1,
        vx: (Math.random() - 0.5) * 0.2,
        vy: -0.1 - Math.random() * 0.2,
        g: 0.15,
        life: 0.45,
        r: 3,
        color: "rgba(255,220,120,0.9)",
      }));
    },
    combo() {
      api.hit(0.45);
      api.flash("62,207,200", 0.4);
      ring(w * 0.5, h * 0.36, "rgba(62,207,200,0.85)", 260);
      burst(24, () => ({
        kind: "star",
        x: 0.5,
        y: 0.36,
        vx: (Math.random() - 0.5) * 0.7,
        vy: (Math.random() - 0.5) * 0.7,
        g: 0,
        life: 0.6,
        r: 2 + Math.random() * 3,
        color: "rgba(255,255,210,0.95)",
      }));
    },
    totonoe() {
      api.flash("180,255,230", 0.5);
      burst(40, () => ({
        kind: "petal",
        x: Math.random(),
        y: 1.05,
        vx: (Math.random() - 0.5) * 0.08,
        vy: -0.08 - Math.random() * 0.08,
        g: -0.02,
        life: 2.2 + Math.random(),
        r: 4 + Math.random() * 6,
        color: "rgba(210,255,240,0.8)",
        rot: Math.random() * 6,
      }));
    },
    ko() {
      api.hit(0.9);
      api.flash("255,40,20", 0.8);
      burst(50, () => ({
        kind: "spark",
        x: 0.5,
        y: 0.45,
        vx: (Math.random() - 0.5) * 0.9,
        vy: (Math.random() - 0.6) * 0.9,
        g: 0.4,
        life: 0.8,
        r: 2 + Math.random() * 3,
        color: "rgba(255,80,40,0.95)",
      }));
    },
    pour(kind) {
      const c =
        kind === "blood" || kind === "aphid"
          ? "rgba(160,20,40,0.85)"
          : kind === "nectar"
            ? "rgba(255,230,140,0.85)"
            : "rgba(255,196,70,0.85)";
      burst(30, () => ({
        kind: "drop",
        x: 0.5 + (Math.random() - 0.5) * 0.06,
        y: 0.22,
        vx: (Math.random() - 0.5) * 0.05,
        vy: 0.35 + Math.random() * 0.2,
        g: 0.8,
        life: 0.7,
        r: 2 + Math.random() * 3,
        color: c,
      }));
    },
    scorePop(text, cls) {
      const el = document.createElement("div");
      el.className = `popup ${cls || ""}`;
      el.textContent = text;
      el.style.left = `${48 + Math.random() * 8}%`;
      el.style.top = `${34 + Math.random() * 10}%`;
      document.getElementById("fx-layer").appendChild(el);
      setTimeout(() => el.remove(), 900);
    },
    ribbon(text) {
      const el = document.createElement("div");
      el.className = "ribbon";
      el.textContent = text;
      document.getElementById("fx-layer").appendChild(el);
      setTimeout(() => el.remove(), 1100);
    },
  };

  function ambient(dt) {
    ambientAcc += dt;
    const rate = mode === "play" ? 0.045 : 0.08;
    if (ambientAcc < rate) return;
    ambientAcc = 0;
    const steamN = 1 + (heat > 0.5 ? 1 : 0);
    for (let i = 0; i < steamN; i++) {
      spawn({
        kind: "steam",
        x: 0.15 + Math.random() * 0.7,
        y: 0.72 + Math.random() * 0.25,
        vx: (Math.random() - 0.5) * 0.03,
        vy: -0.05 - Math.random() * 0.04 - heat * 0.04,
        g: 0,
        life: 2.4 + Math.random() * 1.6,
        r: 14 + Math.random() * 28,
        color: heat > 0.7 ? "rgba(255,200,160,0.12)" : "rgba(230,220,200,0.11)",
      });
    }
    if (tags.includes("cold")) {
      spawn({
        kind: "spark",
        x: Math.random(),
        y: -0.02,
        vx: 0,
        vy: 0.12 + Math.random() * 0.1,
        g: 0.05,
        life: 1.4,
        r: 1.5,
        color: "rgba(220,245,255,0.7)",
      });
    }
    if (tags.includes("sauna") || tags.includes("monster") && tags.includes("hot")) {
      spawn({
        kind: "spark",
        x: 0.3 + Math.random() * 0.4,
        y: 0.62,
        vx: (Math.random() - 0.5) * 0.04,
        vy: -0.12 - Math.random() * 0.08,
        g: 0,
        life: 0.8,
        r: 1.6,
        color: "rgba(255,140,40,0.7)",
      });
    }
    if (tags.includes("holy") || mode === "totonoe") {
      spawn({
        kind: "star",
        x: Math.random(),
        y: Math.random() * 0.6,
        vx: 0,
        vy: -0.02,
        g: 0,
        life: 1.2,
        r: 2,
        color: "rgba(255,255,220,0.6)",
      });
    }
    if (mode === "title" || mode === "skit") {
      spawn({
        kind: "star",
        x: Math.random(),
        y: 0.2 + Math.random() * 0.4,
        vx: (Math.random() - 0.5) * 0.02,
        vy: -0.03,
        g: 0,
        life: 1.6,
        r: 1.5 + Math.random() * 2,
        color: "rgba(244,201,93,0.45)",
      });
    }
  }

  function step(dt) {
    time += dt;
    shake *= Math.pow(0.04, dt);
    flash *= Math.pow(0.002, dt);
    ambient(dt);
    for (const p of parts) {
      p.life -= dt;
      p.vy += (p.g || 0) * dt;
      p.x += (p.vx || 0) * dt;
      p.y += (p.vy || 0) * dt;
      if (p.rot != null) p.rot += dt * 2;
    }
    parts = parts.filter((p) => p.life > 0);
    for (const r of rings) {
      r.r += dt * 280;
      r.a -= dt * 1.6;
    }
    rings = rings.filter((r) => r.a > 0);
  }

  function drawSteam(ctx) {
    ctx.globalCompositeOperation = "lighter";
    for (const p of parts) {
      if (p.kind !== "steam") continue;
      const a = (p.life / p.max) * 1;
      const x = p.x * w;
      const y = p.y * h;
      const g = ctx.createRadialGradient(x, y, 0, x, y, p.r);
      g.addColorStop(0, p.color.replace(/[\d.]+\)$/, `${0.16 * a})`));
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function drawParts(ctx) {
    for (const p of parts) {
      if (p.kind === "steam") continue;
      const t = p.life / p.max;
      const x = p.x * w;
      const y = p.y * h;
      ctx.globalAlpha = Math.max(0, t);
      ctx.fillStyle = p.color;
      if (p.kind === "star") {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * 3);
        ctx.beginPath();
        ctx.moveTo(0, -p.r * 2);
        ctx.lineTo(p.r * 0.5, 0);
        ctx.lineTo(0, p.r * 2);
        ctx.lineTo(-p.r * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === "petal") {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.rot || 0);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRings(ctx) {
    ctx.lineWidth = 3;
    for (const r of rings) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.a);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function loop(ts) {
    const dt = Math.min(0.05, (loop.prev ? ts - loop.prev : 16) / 1000);
    loop.prev = ts;
    if (!document.hidden) step(dt);

    const sx = (Math.random() - 0.5) * shake * 22;
    const sy = (Math.random() - 0.5) * shake * 18;
    document.getElementById("app").style.transform = shake > 0.02 ? `translate(${sx}px,${sy}px)` : "";

    bctx.clearRect(0, 0, w, h);
    const dusk = bctx.createLinearGradient(0, 0, 0, h);
    if (mode === "totonoe") {
      dusk.addColorStop(0, "#14352f");
      dusk.addColorStop(1, "#0c1c22");
    } else if (mode === "ko") {
      dusk.addColorStop(0, "#2a0810");
      dusk.addColorStop(1, "#0a0406");
    } else if (tags.includes("cold")) {
      dusk.addColorStop(0, "#0a1422");
      dusk.addColorStop(1, "#071018");
    } else {
      dusk.addColorStop(0, "#0a1020");
      dusk.addColorStop(1, "#07080f");
    }
    bctx.fillStyle = dusk;
    bctx.fillRect(0, 0, w, h);
    drawSteam(bctx);

    fctx.clearRect(0, 0, w, h);
    drawParts(fctx);
    drawRings(fctx);
    if (flash > 0.02) {
      fctx.fillStyle = `rgba(${flashRgb},${flash})`;
      fctx.fillRect(0, 0, w, h);
    }
    if (heat > 0.72 && mode === "play") {
      fctx.fillStyle = `rgba(255,60,20,${(heat - 0.72) * 0.55})`;
      fctx.fillRect(0, 0, w, 28);
      fctx.fillRect(0, h - 28, w, 28);
    }
    requestAnimationFrame(loop);
  }

  return api;
})();
