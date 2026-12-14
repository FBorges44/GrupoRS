"use strict";

/* =====================================================================
   VERSÃO NATALINA — neve caindo + recado de boas festas
   ---------------------------------------------------------------------
   Fica ativa até NATAL_ATE (horário de Teresina). Depois disso some
   sozinha. O visitante pode desligar a neve no botão ❄ (fica salvo).
   ===================================================================== */
(() => {
  const NATAL_ATE = "2027-01-06"; // Dia de Reis
  const FLAKES = 90;

  const today = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  if (today > NATAL_ATE) return;
  document.documentElement.classList.add("is-natal");

  // Recado na barra de aviso (só na versão natalina)
  const notice = document.querySelector(".notice-inner p");
  if (notice) {
    const msg = document.createElement("span");
    msg.className = "notice-natal";
    msg.textContent = "🎄 Boas festas do Grupo R&S! ";
    notice.prepend(msg);
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = !reduceMotion;
  try { if (localStorage.getItem("grs_neve") === "off") enabled = false; } catch { /* ignora */ }

  const canvas = document.createElement("canvas");
  canvas.className = "snow-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "snow-toggle";
  document.body.append(toggle);

  let w = 0, h = 0, dpr = 1, flakes = [], raf = null;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const count = () => Math.round(FLAKES * Math.min(1, w / 1200) + 25);
  const makeFlake = (anyY = true) => ({
    x: Math.random() * w,
    y: anyY ? Math.random() * h : -10,
    r: 1 + Math.random() * 2.6,
    vy: .35 + Math.random() * .9,
    sway: Math.random() * Math.PI * 2,
    swaySpeed: .006 + Math.random() * .012,
    alpha: .45 + Math.random() * .5
  });

  const frame = () => {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.sway += f.swaySpeed;
      f.y += f.vy;
      f.x += Math.sin(f.sway) * .45;
      if (f.y > h + 10) Object.assign(f, makeFlake(false));
      if (f.x < -10) f.x = w + 10; else if (f.x > w + 10) f.x = -10;
      ctx.globalAlpha = f.alpha;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    resize();
    flakes = Array.from({ length: count() }, () => makeFlake(true));
    ctx.fillStyle = "#FFFFFF";
    canvas.hidden = false;
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    ctx.clearRect(0, 0, w, h);
    canvas.hidden = true;
  };
  const render = () => {
    toggle.textContent = enabled ? "❄ Neve: ligada" : "❄ Neve: desligada";
    toggle.setAttribute("aria-pressed", String(enabled));
    if (enabled && !document.hidden) start(); else stop();
  };

  toggle.addEventListener("click", () => {
    enabled = !enabled;
    try { localStorage.setItem("grs_neve", enabled ? "on" : "off"); } catch { /* ignora */ }
    render();
  });
  window.addEventListener("resize", () => { if (raf) { resize(); ctx.fillStyle = "#FFFFFF"; } });
  document.addEventListener("visibilitychange", render);
  render();
})();
