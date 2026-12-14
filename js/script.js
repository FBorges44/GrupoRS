"use strict";

/* =====================================================================
   CONFIGURAÇÃO OFICIAL DO GRUPO RS
   ---------------------------------------------------------------------
   - OFFICIAL_WHATSAPP: lista de números oficiais (só dígitos, com 55 + DDD).
     É a ÚNICA fonte de verdade: o site inteiro (topo, hero, rodapé,
     verificador anti-golpe e links do WhatsApp) lê daqui.
   - CNPJ: preencha quando quiser exibir no rodapé (ex.: "00.000.000/0001-00").
   Object.freeze impede que outro script altere esses valores em tempo de execução.
   ===================================================================== */
const CONFIG = Object.freeze({
  OFFICIAL_WHATSAPP: Object.freeze(["5586999689918"]),
  CNPJ: "",
  COOLDOWN_SECONDS: 60,   // intervalo mínimo entre envios do formulário
  MIN_FILL_SECONDS: 4,    // formulários preenchidos rápido demais são tratados como robô
  MAX_MESSAGE: 800
});

const WA_HOST = "wa.me";
const pageLoadedAt = Date.now();

/* ---------------------------------------------------------------------
   Utilidades de telefone
   --------------------------------------------------------------------- */
const onlyDigits = value => String(value || "").replace(/\D/g, "");

/** Normaliza para 55 + DDD + número. Retorna null se não parecer um telefone brasileiro. */
function normalizeBrPhone(value) {
  let digits = onlyDigits(value).replace(/^00/, "");
  if (digits.length === 10 || digits.length === 11) digits = "55" + digits;
  if (!/^55\d{10,11}$/.test(digits)) return null;
  // Celulares antigos sem o nono dígito: 55 + DDD + 8 dígitos começando em 6-9
  if (digits.length === 12 && /[6-9]/.test(digits[4])) {
    digits = digits.slice(0, 4) + "9" + digits.slice(4);
  }
  return digits;
}

function formatBrPhone(digits) {
  const d = normalizeBrPhone(digits);
  if (!d) return digits;
  const ddd = d.slice(2, 4);
  const rest = d.slice(4);
  const split = rest.length === 9 ? 5 : 4;
  return `+55 (${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`;
}

const OFFICIAL_NUMBERS = CONFIG.OFFICIAL_WHATSAPP.map(normalizeBrPhone).filter(Boolean);
const PRIMARY_NUMBER = OFFICIAL_NUMBERS[0] || null;
const isOfficialNumber = value => {
  const n = normalizeBrPhone(value);
  return Boolean(n) && OFFICIAL_NUMBERS.includes(n);
};

/* ---------------------------------------------------------------------
   Higienização de texto (anti-injeção / anti-phishing)
   - remove caracteres invisíveis e de inversão de direção (usados para
     disfarçar links e nomes falsos)
   - remove caracteres de controle
   - neutraliza links colados no texto
   - limita o tamanho
   --------------------------------------------------------------------- */
const INVISIBLE_CHARS = /[­​-‏‪-‮⁠-⁩﻿]/g;
const CONTROL_CHARS = /[\u0000-\u0009\u000B-\u001F\u007F]/g;
const LINK_PATTERN = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|net|org|br|xyz|info|top|link|site|online|app|io|me|ly)(?:\/\S*)?\b/gi;

function sanitize(value, maxLength, { multiline = false } = {}) {
  let text = String(value ?? "")
    .normalize("NFKC")
    .replace(INVISIBLE_CHARS, "")
    .replace(CONTROL_CHARS, " ")
    .replace(LINK_PATTERN, "[link removido]");
  text = multiline
    ? text.replace(/[ ]{2,}/g, " ").replace(/\n{3,}/g, "\n\n")
    : text.replace(/\s+/g, " ");
  return text.trim().slice(0, maxLength);
}

/* ---------------------------------------------------------------------
   Protocolo de atendimento (identifica a solicitação e protege contra
   golpistas que não têm acesso a ele)
   --------------------------------------------------------------------- */
function generateProtocol() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O e 1/I
  const bytes = new Uint8Array(5);
  (window.crypto || window.msCrypto).getRandomValues(bytes);
  const code = Array.from(bytes, b => alphabet[b % alphabet.length]).join("");
  const now = new Date();
  const date = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  return `RS-${date}-${code}`;
}

/** Monta o link do WhatsApp e confere que o destino é exatamente o número oficial. */
function buildWhatsAppUrl(text) {
  if (!PRIMARY_NUMBER) return null;
  const raw = `https://${WA_HOST}/${PRIMARY_NUMBER}?text=${encodeURIComponent(text)}`;
  try {
    const url = new URL(raw);
    const ok = url.protocol === "https:" && url.hostname === WA_HOST && url.pathname === `/${PRIMARY_NUMBER}`;
    return ok ? url.href : null;
  } catch {
    return null;
  }
}

function openExternal(href) {
  const link = document.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/* ---------------------------------------------------------------------
   Armazenamento local seguro (pode falhar em modo privado)
   --------------------------------------------------------------------- */
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* ignora */ } }
};

/* =====================================================================
   Preenche o número oficial em todos os pontos da página
   ===================================================================== */
const officialLabel = PRIMARY_NUMBER ? formatBrPhone(PRIMARY_NUMBER) : "Não configurado";
document.querySelectorAll(".js-official-number").forEach(el => { el.textContent = officialLabel; });

const footerCnpj = document.getElementById("footerCnpj");
if (CONFIG.CNPJ) footerCnpj.textContent = `CNPJ ${CONFIG.CNPJ}`;
else footerCnpj.remove();

document.getElementById("year").textContent = new Date().getFullYear();

/* =====================================================================
   Navegação
   ===================================================================== */
const header = document.getElementById("siteHeader");
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

function setMenu(open) {
  mainNav.classList.toggle("open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
}
menuToggle.addEventListener("click", () => setMenu(!mainNav.classList.contains("open")));
mainNav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && mainNav.classList.contains("open")) {
    setMenu(false);
    menuToggle.focus();
  }
});

window.addEventListener("scroll", () => {
  header.classList.toggle("is-scrolled", window.scrollY > 10);
}, { passive: true });

if ("IntersectionObserver" in window) {
  const navLinks = [...mainNav.querySelectorAll("a[href^='#']:not(.button)")];
  const sections = navLinks.map(a => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  const navObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(a => a.classList.toggle("is-current", a.getAttribute("href") === `#${entry.target.id}`));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  sections.forEach(s => navObserver.observe(s));
}

/* =====================================================================
   Unidades → pré-seleciona o serviço no formulário
   ===================================================================== */
const serviceSelect = document.getElementById("service");
document.querySelectorAll(".service-link[data-service]").forEach(link => {
  link.addEventListener("click", () => { serviceSelect.value = link.dataset.service; });
});

// Vindo de uma página de serviço (index.html?servico=Construção+civil#contato): pré-seleciona o interesse.
// Só aceita valores da lista branca abaixo.
try {
  const requested = new URLSearchParams(window.location.search).get("servico");
  const serviceMap = {
    "Construção civil": "Construir no meu terreno",
    "Projetos de engenharia": "Gerência de obra",
    "Avaliação de imóvel": "Avaliação de imóvel"
  };
  if (requested && Object.prototype.hasOwnProperty.call(serviceMap, requested)) serviceSelect.value = serviceMap[requested];
} catch { /* ignora */ }

/* =====================================================================
   Lançamento: quebra-cabeça que revela uma peça por dia
   ---------------------------------------------------------------------
   Configuração no HTML (#puzzle): data-start (dia da 1ª peça),
   data-cols x data-rows (total de peças = total de dias) e data-image.
   Os dias contam no horário de Teresina (UTC-3, sem horário de verão).
   Prévia para a equipe: index.html?pecas=5#lancamento mostra 5 peças.
   ===================================================================== */
const puzzle = document.getElementById("puzzle");
if (puzzle) {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const W = 1200, H = 900;
  const cols = Math.max(2, Number(puzzle.dataset.cols) || 4);
  const rows = Math.max(2, Number(puzzle.dataset.rows) || 3);
  const total = cols * rows;
  const pw = W / cols, ph = H / rows;
  const DAY = 86400000, TZ_OFFSET = -3 * 3600000;
  const startUtc = Date.parse(`${puzzle.dataset.start}T00:00:00Z`) - TZ_OFFSET; // meia-noite em Teresina
  const svg = document.getElementById("puzzleSvg");

  // Gerador pseudoaleatório fixo: todos os visitantes veem o mesmo desenho e a mesma ordem.
  let seed = 2112;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const hEdge = [...Array(rows + 1)].map((_, r) => [...Array(cols)].map(() => (r === 0 || r === rows ? 0 : (rand() > .5 ? 1 : -1))));
  const vEdge = [...Array(rows)].map(() => [...Array(cols + 1)].map((_, c) => (c === 0 || c === cols ? 0 : (rand() > .5 ? 1 : -1))));
  const order = [...Array(total).keys()];
  for (let k = order.length - 1; k > 0; k--) { const m = Math.floor(rand() * (k + 1)); [order[k], order[m]] = [order[m], order[k]]; }

  // Borda com encaixe: (x0,y0)→(x1,y1); nx,ny = direção absoluta do encaixe; v = +1/-1/0
  function edge(x0, y0, x1, y1, nx, ny, v) {
    if (!v) return `L${x1.toFixed(1)},${y1.toFixed(1)}`;
    const L = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / L, dy = (y1 - y0) / L;
    const P = (a, b) => `${(x0 + dx * a * L + nx * b * L * v).toFixed(1)},${(y0 + dy * a * L + ny * b * L * v).toFixed(1)}`;
    return `L${P(.36, 0)} C${P(.42, .02)} ${P(.29, .24)} ${P(.5, .24)} C${P(.71, .24)} ${P(.58, .02)} ${P(.64, 0)} L${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  function piecePath(r, c) {
    const x = c * pw, y = r * ph;
    return `M${x},${y} ` +
      edge(x, y, x + pw, y, 0, 1, hEdge[r][c]) + " " +
      edge(x + pw, y, x + pw, y + ph, 1, 0, vEdge[r][c + 1]) + " " +
      edge(x + pw, y + ph, x, y + ph, 0, 1, hEdge[r + 1][c]) + " " +
      edge(x, y + ph, x, y, 1, 0, vEdge[r][c]) + " Z";
  }
  const make = (tag, attrs) => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
  };
  const dayLabel = n => {
    const d = new Date(startUtc + TZ_OFFSET + n * DAY);
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  };

  // Quantas peças já foram reveladas hoje
  const todayIndex = Math.floor((Date.now() - startUtc) / DAY);
  let revealed = Math.min(Math.max(todayIndex + 1, 0), total);
  try {
    const preview = new URLSearchParams(window.location.search).get("pecas");
    if (preview !== null && /^\d{1,2}$/.test(preview)) revealed = Math.min(Number(preview), total);
  } catch { /* ignora */ }

  // Foto (com alternativa se assets/quebra-cabeca.jpg ainda não existir)
  const photo = make("image", { x: 0, y: 0, width: W, height: H, preserveAspectRatio: "xMidYMid slice" });
  svg.append(photo);
  const probe = new Image();
  probe.onload = () => photo.setAttribute("href", probe.src);
  probe.onerror = () => photo.setAttribute("href", puzzle.dataset.fallback);
  probe.src = puzzle.dataset.image;

  const lines = make("g", { class: "puzzle-lines" });
  const covers = make("g", { class: "puzzle-covers" });
  svg.append(lines, covers);

  const pieceByDay = [];
  order.forEach((pieceIndex, day) => {
    const r = Math.floor(pieceIndex / cols), c = pieceIndex % cols;
    const d = piecePath(r, c);
    lines.append(make("path", { d }));
    const g = make("g", { class: "puzzle-piece" });
    g.append(make("path", { d }));
    const label = make("text", { x: c * pw + pw / 2, y: r * ph + ph / 2 + 4, "text-anchor": "middle" });
    label.textContent = dayLabel(day);
    const sub = make("text", { x: c * pw + pw / 2, y: r * ph + ph / 2 + 34, "text-anchor": "middle", class: "puzzle-sub" });
    sub.textContent = "peça do dia";
    g.append(label, sub);
    covers.append(g);
    pieceByDay[day] = g;
  });
  // peças de hoje e anteriores saem; a de hoje por último, com destaque
  const playReveal = () => {
    for (let day = 0; day < revealed; day++) {
      const g = pieceByDay[day];
      const isToday = day === revealed - 1 && revealed > 0;
      g.style.animationDelay = reduceMotionPuzzle ? "0s" : `${isToday ? 300 + day * 70 : day * 70}ms`;
      g.classList.add(isToday ? "is-today" : "is-revealed");
    }
  };
  const reduceMotionPuzzle = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if ("IntersectionObserver" in window && !reduceMotionPuzzle) {
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { playReveal(); io.disconnect(); }
    }, { threshold: .35 });
    io.observe(puzzle);
  } else {
    playReveal();
  }

  const caption = document.getElementById("puzzleCaption");
  caption.textContent = revealed >= total
    ? "Quebra-cabeça completo! Conheça o novo projeto do Grupo R&S."
    : revealed === 0
      ? `As peças começam a aparecer em ${dayLabel(0)}. São ${total} peças, uma por dia.`
      : `${revealed} de ${total} peças reveladas · última peça em ${dayLabel(total - 1)}`;

  // Contagem para a próxima peça
  const launchBox = document.getElementById("launchCountdown");
  const launchStatus = document.getElementById("launchStatus");
  const units = {
    days: launchBox.querySelector("[data-unit='days']"),
    hours: launchBox.querySelector("[data-unit='hours']"),
    minutes: launchBox.querySelector("[data-unit='minutes']")
  };
  const tick = () => {
    if (revealed >= total) {
      launchBox.classList.add("is-live");
      launchStatus.textContent = "Todas as peças foram reveladas!";
      return false;
    }
    const next = startUtc + Math.max(todayIndex + 1, 0) * DAY;
    const diff = Math.max(next - Date.now(), 0);
    const totalMinutes = Math.floor(diff / 60000);
    units.days.textContent = String(Math.floor(totalMinutes / 1440));
    units.hours.textContent = String(Math.floor((totalMinutes % 1440) / 60)).padStart(2, "0");
    units.minutes.textContent = String(totalMinutes % 60).padStart(2, "0");
    launchStatus.textContent = revealed === 0 ? "Primeira peça em" : "Próxima peça em";
    launchStatus.style.order = "-1";
    if (diff === 0) window.location.reload();
    return true;
  };
  if (tick()) setInterval(tick, 30000);
}

/* =====================================================================
   Diário de obra (data/diario.json)
   ===================================================================== */
const diaryList = document.getElementById("diaryList");
if (diaryList) {
  const fmtDate = iso => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return "";
    const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    return `${m[3]} ${months[Number(m[2]) - 1]} ${m[1]}`;
  };
  const safePhoto = src => (typeof src === "string" && /^assets\/[\w\-/.]+\.(?:jpe?g|png|webp)$/i.test(src) ? src : "");
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  fetch("data/diario.json", { cache: "no-store" })
    .then(r => (r.ok ? r.json() : Promise.reject()))
    .then(data => {
      const items = (Array.isArray(data.entradas) ? data.entradas : [])
        .slice().sort((a, b) => String(b.data).localeCompare(String(a.data))).slice(0, 9);
      diaryList.replaceChildren();
      if (!items.length) { diaryList.append(el("li", "diary-empty", "Em breve, as primeiras fotos das nossas obras.")); return; }
      items.forEach(item => {
        const li = el("li", "diary-item");
        const photo = safePhoto(item.foto);
        if (photo) {
          const img = el("img");
          img.src = photo;
          img.alt = String(item.foto_alt || item.titulo || "Foto da obra");
          img.loading = "lazy";
          li.append(img);
        }
        const body = el("div", "diary-body");
        const meta = el("div", "diary-meta");
        meta.append(el("time", "", fmtDate(item.data)), el("span", "", String(item.obra || "")));
        body.append(meta, el("h3", "", String(item.titulo || "")), el("p", "", String(item.texto || "")));
        li.append(body);
        diaryList.append(li);
      });
    })
    .catch(() => { diaryList.replaceChildren(el("li", "diary-empty", "Não foi possível carregar o diário agora.")); });
}

/* =====================================================================
   Localização: rotas no Uber, Google Maps e Waze
   ---------------------------------------------------------------------
   Para o Uber marcar o ponto exato, preencha LAT/LNG (pegue no Google
   Maps: clique com o botão direito no local → copie as coordenadas).
   ===================================================================== */
const OFFICE = Object.freeze({
  NAME: "Grupo R&S",
  ADDRESS: "R. Walfran Batista, 351 - São João, Teresina - PI, 64046-470",
  LAT: null,
  LNG: null
});
(() => {
  const uber = document.getElementById("rideUber");
  if (!uber) return;
  const q = encodeURIComponent(OFFICE.ADDRESS);
  const hasCoords = Number.isFinite(OFFICE.LAT) && Number.isFinite(OFFICE.LNG);
  const uberParams = new URLSearchParams({ action: "setPickup", pickup: "my_location" });
  uberParams.set("dropoff[nickname]", OFFICE.NAME);
  uberParams.set("dropoff[formatted_address]", OFFICE.ADDRESS);
  if (hasCoords) {
    uberParams.set("dropoff[latitude]", String(OFFICE.LAT));
    uberParams.set("dropoff[longitude]", String(OFFICE.LNG));
  }
  uber.href = `https://m.uber.com/ul/?${uberParams.toString()}`;
  document.getElementById("rideMaps").href = `https://www.google.com/maps/dir/?api=1&destination=${hasCoords ? `${OFFICE.LAT},${OFFICE.LNG}` : q}`;
  document.getElementById("rideWaze").href = hasCoords
    ? `https://waze.com/ul?ll=${OFFICE.LAT},${OFFICE.LNG}&navigate=yes`
    : `https://waze.com/ul?q=${q}&navigate=yes`;
})();

/* =====================================================================
   Portfólio: filtros e ampliação
   ===================================================================== */
const portfolioFilters = document.querySelectorAll(".portfolio-filter");
const portfolioItems = document.querySelectorAll(".portfolio-item");
portfolioFilters.forEach(filter => {
  filter.addEventListener("click", () => {
    const category = filter.dataset.filter;
    portfolioFilters.forEach(button => {
      const active = button === filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    portfolioItems.forEach(item => {
      item.hidden = category !== "all" && item.dataset.category !== category;
    });
  });
});

const lightbox = document.getElementById("portfolioLightbox");
const lightboxImage = document.getElementById("lightboxImage");
const lightboxCaption = document.getElementById("lightboxCaption");
portfolioItems.forEach(item => {
  item.addEventListener("click", () => {
    const image = item.querySelector("img");
    const label = item.querySelector(".portfolio-label");
    lightboxImage.src = image.src;
    lightboxImage.alt = image.alt;
    lightboxCaption.textContent = `${label.querySelector("span").textContent} — ${label.querySelector("strong").textContent}`;
    lightbox.showModal();
  });
});
document.getElementById("lightboxClose").addEventListener("click", () => lightbox.close());
lightbox.addEventListener("click", event => { if (event.target === lightbox) lightbox.close(); });

/* =====================================================================
   Verificador anti-golpe
   ===================================================================== */
const verifyForm = document.getElementById("verifyForm");
const verifyResult = document.getElementById("verifyResult");

function showVerify(type, title, text) {
  verifyResult.className = `verify-result is-${type}`;
  verifyResult.replaceChildren();
  const strong = document.createElement("strong");
  strong.textContent = title;
  verifyResult.append(strong, document.createTextNode(text));
}

verifyForm.addEventListener("submit", event => {
  event.preventDefault();
  const input = document.getElementById("verifyPhone").value;
  const normalized = normalizeBrPhone(input);

  if (!normalized) {
    showVerify("warn", "Número incompleto.", " Digite o número com DDD, por exemplo (86) 99999-9999.");
    return;
  }
  if (isOfficialNumber(normalized)) {
    showVerify("ok", "✓ Este é um canal oficial do Grupo RS.",
      ` ${formatBrPhone(normalized)}. Mesmo assim, confira se a pessoa informa o seu número de protocolo.`);
  } else {
    showVerify("bad", "✕ Este número NÃO é do Grupo RS.",
      ` ${formatBrPhone(normalized)} não está na nossa lista oficial. Não faça pagamentos nem envie códigos. Bloqueie e denuncie o contato.`);
  }
});

/* =====================================================================
   Máscara de telefone e contador de caracteres
   ===================================================================== */
function maskPhone(input) {
  const d = onlyDigits(input.value).slice(0, 11);
  let out = d;
  if (d.length > 2) out = `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length > 7) out = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
  input.value = out;
}
/* CPF: máscara e validação dos dígitos verificadores */
function isValidCpf(value) {
  const d = onlyDigits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const check = len => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]);
}
function formatCpf(value) {
  const d = onlyDigits(value).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}
const cpfField = document.getElementById("cpf");
cpfField.addEventListener("input", () => { cpfField.value = formatCpf(cpfField.value); });

/** Data de nascimento (AAAA-MM-DD) → idade em anos, ou null se inválida. */
function ageFrom(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || "");
  if (!m) return null;
  const birth = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (birth.getMonth() !== Number(m[2]) - 1) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) age--;
  return age;
}
const formatDateBr = iso => iso.split("-").reverse().join("/");

["phone", "verifyPhone"].forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener("input", () => {
    if (!onlyDigits(el.value).startsWith("55") || onlyDigits(el.value).length <= 11) maskPhone(el);
  });
});

const messageField = document.getElementById("message");
const charCount = document.getElementById("charCount");
messageField.addEventListener("input", () => {
  charCount.textContent = `${messageField.value.length} / ${CONFIG.MAX_MESSAGE}`;
});

/* =====================================================================
   Diálogo de confirmação antes de abrir o WhatsApp
   ===================================================================== */
const waDialog = document.getElementById("waDialog");
const waProtocol = document.getElementById("waProtocol");
const waPreview = document.getElementById("waPreview");
let pendingWhatsApp = null;

function askToOpenWhatsApp({ text, protocol, onConfirm }) {
  const url = buildWhatsAppUrl(text);
  if (!url) {
    showFormMessage("Não foi possível validar o canal oficial do WhatsApp. Tente novamente mais tarde.", true);
    return;
  }
  pendingWhatsApp = { url, onConfirm };
  waProtocol.textContent = protocol;
  waPreview.textContent = text;
  waDialog.showModal();
}

document.getElementById("waCancel").addEventListener("click", () => {
  pendingWhatsApp = null;
  waDialog.close();
});
document.getElementById("waConfirm").addEventListener("click", () => {
  if (!pendingWhatsApp) return;
  const { url, onConfirm } = pendingWhatsApp;
  pendingWhatsApp = null;
  waDialog.close();
  openExternal(url);
  if (typeof onConfirm === "function") onConfirm();
});
waDialog.addEventListener("click", event => {
  if (event.target === waDialog) { pendingWhatsApp = null; waDialog.close(); }
});

/* Botão flutuante: também passa pela confirmação e gera protocolo */
document.getElementById("whatsappCta").addEventListener("click", () => {
  const protocol = generateProtocol();
  const text = `Olá, Grupo RS! Gostaria de conversar sobre um serviço.\nProtocolo do site: ${protocol}`;
  askToOpenWhatsApp({ text, protocol });
});

/* =====================================================================
   Formulário de contato
   ===================================================================== */
const contactForm = document.getElementById("contactForm");
const formMessage = document.getElementById("formMessage");
const submitButton = contactForm.querySelector(".form-submit");

function showFormMessage(text, isError = false) {
  formMessage.textContent = text;
  formMessage.classList.add("visible");
  formMessage.classList.toggle("is-error", isError);
}

function setFieldError(id, message) {
  const input = document.getElementById(id);
  const field = input.closest(".field");
  let error = field.querySelector(".field-error");
  if (!message) {
    field.classList.remove("has-error");
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
    if (error) error.remove();
    return;
  }
  if (!error) {
    error = document.createElement("span");
    error.className = "field-error";
    error.id = `${id}-error`;
    field.appendChild(error);
  }
  error.textContent = message;
  field.classList.add("has-error");
  input.setAttribute("aria-invalid", "true");
  input.setAttribute("aria-describedby", error.id);
}

contactForm.querySelectorAll("input, select, textarea").forEach(el => {
  el.addEventListener("input", () => setFieldError(el.id, ""));
  el.addEventListener("change", () => setFieldError(el.id, ""));
});

const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:"]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

function validate(data) {
  const errors = {};
  if (data.name.length < 3 || !/[A-Za-zÀ-ÿ]/.test(data.name)) errors.name = "Informe seu nome.";
  if (!isValidCpf(data.cpf)) errors.cpf = "Informe um CPF válido.";
  const age = ageFrom(data.birth);
  if (age === null || age > 120) errors.birth = "Informe sua data de nascimento.";
  else if (age < 18) errors.birth = "O pré-cadastro é para maiores de 18 anos.";
  if (!data.income) errors.income = "Selecione a faixa de renda.";
  if (!normalizeBrPhone(data.phone)) errors.phone = "Informe um telefone válido com DDD.";
  if (data.city.length < 2) errors.city = "Informe a cidade ou o bairro.";
  if (!data.service) errors.service = "Selecione uma opção.";
  if (data.email && !EMAIL_PATTERN.test(data.email)) errors.email = "Informe um e-mail válido ou deixe em branco.";
  if (!data.consent) errors.consent = "É necessário concordar para continuar.";
  return errors;
}

const ALLOWED = {
  income: ["Até R$ 2.850", "De R$ 2.850 a R$ 4.700", "De R$ 4.700 a R$ 8.600", "De R$ 8.600 a R$ 12.000", "Acima de R$ 12.000"],
  service: ["Quero comprar minha casa", "Construir no meu terreno", "Avaliação de imóvel", "Gerência de obra"]
};
const pick = (value, list) => (list.includes(value) ? value : "");

contactForm.addEventListener("submit", event => {
  event.preventDefault();
  formMessage.classList.remove("visible");

  const fd = new FormData(contactForm);

  // 1) Robôs: campo-armadilha preenchido ou envio rápido demais → descarta em silêncio
  if (String(fd.get("website") || "").trim() !== "") return;
  if ((Date.now() - pageLoadedAt) / 1000 < CONFIG.MIN_FILL_SECONDS) {
    showFormMessage("Aguarde alguns segundos e tente novamente.", true);
    return;
  }

  // 2) Limite de envios
  const last = Number(store.get("grs_last_submit")) || 0;
  const wait = Math.ceil(CONFIG.COOLDOWN_SECONDS - (Date.now() - last) / 1000);
  if (wait > 0) {
    showFormMessage(`Você enviou uma solicitação há pouco. Aguarde ${wait}s para enviar outra.`, true);
    return;
  }

  // 3) Higienização + lista branca de opções
  const data = {
    name: sanitize(fd.get("name"), 80),
    cpf: onlyDigits(fd.get("cpf")).slice(0, 11),
    birth: String(fd.get("birth") || "").slice(0, 10),
    income: pick(fd.get("income"), ALLOWED.income),
    phone: sanitize(fd.get("phone"), 20),
    city: sanitize(fd.get("city"), 60),
    service: pick(fd.get("service"), ALLOWED.service),
    message: sanitize(fd.get("message"), CONFIG.MAX_MESSAGE, { multiline: true }),
    consent: fd.get("consent") === "on",
    email: ""
  };
  // e-mail não passa pelo filtro de links (precisa do domínio); é validado pelo padrão abaixo
  data.email = String(fd.get("email") || "").normalize("NFKC").replace(INVISIBLE_CHARS, "").replace(/\s/g, "").slice(0, 120);

  // 4) Validação
  const errors = validate(data);
  ["name", "cpf", "birth", "income", "phone", "city", "service", "email", "consent"].forEach(id => setFieldError(id, errors[id] || ""));
  const firstError = Object.keys(errors)[0];
  if (firstError) {
    document.getElementById(firstError).focus();
    showFormMessage("Confira os campos destacados.", true);
    return;
  }

  if (!PRIMARY_NUMBER) {
    showFormMessage("O WhatsApp oficial não está configurado. Ajuste OFFICIAL_WHATSAPP em js/script.js.", true);
    return;
  }

  // 5) Mensagem com protocolo
  const protocol = generateProtocol();
  const lines = [
    "Olá, Grupo RS! Quero fazer meu pré-cadastro.",
    `Protocolo do site: ${protocol}`,
    "",
    `Nome: ${data.name}`,
    `CPF: ${formatCpf(data.cpf)}`,
    `Data de nascimento: ${formatDateBr(data.birth)}`,
    `Renda familiar: ${data.income}`,
    `Telefone: ${formatBrPhone(data.phone)}`,
    `Cidade / bairro: ${data.city}`,
    `Interesse: ${data.service}`
  ];
  if (data.email) lines.push(`E-mail: ${data.email}`);
  if (data.message) lines.push("", `Observações: ${data.message}`);

  askToOpenWhatsApp({
    text: lines.join("\n"),
    protocol,
    onConfirm() {
      store.set("grs_last_submit", String(Date.now()));
      contactForm.reset();
      charCount.textContent = `0 / ${CONFIG.MAX_MESSAGE}`;
      showFormMessage(`Pré-cadastro preparado com o protocolo ${protocol}. Envie a mensagem no WhatsApp e guarde esse número: nossa equipe vai citá-lo na resposta.`);
      submitButton.disabled = true;
      setTimeout(() => { submitButton.disabled = false; }, CONFIG.COOLDOWN_SECONDS * 1000);
    }
  });
});

/* =====================================================================
   Animações
   ===================================================================== */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Barra de progresso da leitura
const progressBar = document.getElementById("scrollProgress");
if (progressBar && !reduceMotion) {
  let ticking = false;
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progressBar.style.transform = `scaleX(${max > 0 ? Math.min(window.scrollY / max, 1) : 0})`;
    ticking = false;
  };
  window.addEventListener("scroll", () => {
    if (!ticking) { requestAnimationFrame(updateProgress); ticking = true; }
  }, { passive: true });
  updateProgress();
}

// Contadores dos pilares
const counters = document.querySelectorAll("[data-count]");
if (counters.length && "IntersectionObserver" in window && !reduceMotion) {
  const countObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = Number(el.dataset.count) || 0;
      const start = performance.now();
      const duration = 1100;
      const step = now => {
        const t = Math.min((now - start) / duration, 1);
        el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
        if (t < 1) requestAnimationFrame(step);
      };
      el.textContent = "0";
      requestAnimationFrame(step);
      countObserver.unobserve(el);
    });
  }, { threshold: 0.6 });
  counters.forEach(el => countObserver.observe(el));
}

/* Revelação ao rolar */
if ("IntersectionObserver" in window && !reduceMotion) {
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.body.classList.add("has-reveal");
  document.querySelectorAll(".service-card, .step, .ride-card, .atuacao-card, .portal-features li, .about-copy, .about-visual, .rule, .verifier, .contact-panel, .portfolio-item, .faq-list, .area-list li, .commitment")
    .forEach(target => {
      target.classList.add("reveal");
      revealObserver.observe(target);
    });
}
