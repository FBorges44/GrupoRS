"use strict";

/* =====================================================================
   PORTAL DO CLIENTE — Grupo RS
   ---------------------------------------------------------------------
   Os dados das obras ficam em data/obras.json e são atualizados toda
   semana pela equipe (veja docs/PORTAL.md).
   Cada obra é guardada sob uma CHAVE = SHA-256 de "CÓDIGO|CPF" (só
   dígitos). Assim o arquivo público não contém CPF nem nome do cliente:
   só quem sabe o código da obra E o CPF chega aos dados.
   Para gerar a chave de um novo cliente use portal-acesso.html.
   ===================================================================== */
const PORTAL_CONFIG = Object.freeze({
  // Mantenha igual a OFFICIAL_WHATSAPP em js/script.js
  OFFICIAL_WHATSAPP: "5586999689918",
  DATA_URL: "data/obras.json",
  STALE_DAYS: 8 // acima disso o portal avisa que a atualização semanal está atrasada
});

const STAGES = [
  { n: 1, title: "Pré-cadastro", text: "Análise do perfil e da renda" },
  { n: 2, title: "Documentação e jurídico", text: "Documentos para adquirir o imóvel" },
  { n: 3, title: "Alvará de construção", text: "Liberação na prefeitura" },
  { n: 4, title: "Cartório", text: "Registro do contrato" },
  { n: 5, title: "Construção da casa", text: "Obra em andamento" },
  { n: 6, title: "Entrega das chaves", text: "Vistoria e entrega" }
];

const $ = id => document.getElementById(id);
const onlyDigits = v => String(v || "").replace(/\D/g, "");
const normalizeCode = v => String(v || "").toUpperCase().replace(/\s+/g, "").slice(0, 20);

function formatCpf(value) {
  const d = onlyDigits(value).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}
function formatPhone(d) {
  return `+55 (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
}
function parseDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso || "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null;
}
function formatDate(iso, withTime = false) {
  const d = parseDate(iso);
  if (!d) return "—";
  const opts = { day: "2-digit", month: "2-digit", year: "numeric" };
  if (withTime) Object.assign(opts, { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleString("pt-BR", opts);
}
const toISODate = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
}

document.querySelectorAll(".js-official-number").forEach(el => { el.textContent = formatPhone(PORTAL_CONFIG.OFFICIAL_WHATSAPP); });

let dataCache = null;
async function loadData() {
  if (dataCache) return dataCache;
  const res = await fetch(PORTAL_CONFIG.DATA_URL, { cache: "no-store" });
  if (!res.ok) throw new Error("dados indisponíveis");
  dataCache = await res.json();
  return dataCache;
}

/* ---------------------------------------------------------------------
   Login
   --------------------------------------------------------------------- */
const loginForm = $("portalLogin");
const portalMsg = $("portalMsg");
const cpfInput = $("obraCpf");
cpfInput.addEventListener("input", () => { cpfInput.value = formatCpf(cpfInput.value); });

function showMsg(el, text, isError = true) {
  el.textContent = text;
  el.classList.toggle("is-error", isError);
}

let failedAttempts = 0;
loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  const code = normalizeCode($("obraCode").value);
  const cpf = onlyDigits(cpfInput.value);
  if (code.length < 4) return showMsg(portalMsg, "Informe o código da obra.");
  if (cpf.length !== 11) return showMsg(portalMsg, "Informe o CPF completo do titular.");
  if (failedAttempts >= 5) return showMsg(portalMsg, "Muitas tentativas. Confira os dados com a nossa equipe pelo WhatsApp oficial.");
  if (!window.crypto || !crypto.subtle) return showMsg(portalMsg, "Seu navegador não suporta o acesso seguro. Atualize o navegador.");

  showMsg(portalMsg, "Buscando sua obra...", false);
  try {
    const [data, key] = await Promise.all([loadData(), sha256Hex(`${code}|${cpf}`)]);
    const obra = data.obras && Object.prototype.hasOwnProperty.call(data.obras, key) ? data.obras[key] : null;
    if (!obra) {
      failedAttempts++;
      return showMsg(portalMsg, "Não encontramos uma obra com esses dados. Confira o código e o CPF ou fale com a nossa equipe.");
    }
    failedAttempts = 0;
    showMsg(portalMsg, "", false);
    renderObra(obra, data);
  } catch {
    showMsg(portalMsg, "Não foi possível carregar os dados agora. Tente novamente em instantes.");
  }
});

$("portalDemo").addEventListener("click", async () => {
  try {
    const data = await loadData();
    if (data.demo) renderObra(data.demo, data, true);
  } catch {
    showMsg(portalMsg, "Não foi possível carregar a demonstração agora.");
  }
});

$("portalLogout").addEventListener("click", () => {
  currentObra = null;
  $("portalPanel").hidden = true;
  loginForm.reset();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

/* ---------------------------------------------------------------------
   Painel da obra
   --------------------------------------------------------------------- */
let currentObra = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderObra(obra, data, isDemo = false) {
  currentObra = obra;
  const stage = Math.min(Math.max(Number(obra.etapa_atual) || 1, 1), STAGES.length);

  $("pnCode").textContent = isDemo ? "Demonstração" : `Obra ${obra.codigo || ""}`;
  $("pnTitle").textContent = obra.titulo || "Sua obra";
  $("pnPlace").textContent = obra.local || "";
  $("pnUpdated").textContent = formatDate(obra.atualizado_em);

  const updated = parseDate(obra.atualizado_em);
  const days = updated ? Math.floor((Date.now() - updated.getTime()) / 86400000) : null;
  $("pnUpdatedNote").textContent = days !== null && days > PORTAL_CONFIG.STALE_DAYS
    ? "Atualização semanal pendente. Nossa equipe publica em breve."
    : "Atualizado semanalmente";

  const alertText = obra.aviso || data.aviso_geral || "";
  const alertBox = $("pnAlert");
  alertBox.hidden = !alertText;
  alertBox.replaceChildren(el("strong", "", "Fique atento: "), document.createTextNode(alertText));

  // Linha do tempo
  const timeline = $("pnTimeline");
  timeline.replaceChildren();
  const prazos = obra.prazos || {};
  STAGES.forEach(s => {
    const status = s.n < stage ? "done" : s.n === stage ? "current" : "todo";
    const li = el("li", `is-${status}`);
    li.append(el("span", "tl-dot", status === "done" ? "✓" : String(s.n)));
    const body = el("div", "tl-body");
    body.append(el("strong", "", s.title), el("span", "", prazos[s.n] || s.text));
    if (status === "current") body.append(el("em", "", "Etapa atual"));
    li.append(body);
    timeline.append(li);
  });

  // Andamento
  const progress = Math.min(Math.max(Number(obra.progresso_obra) || 0, 0), 100);
  $("pnProgressFill").style.width = `${progress}%`;
  $("pnProgressBar").setAttribute("aria-valuenow", String(progress));
  $("pnProgress").textContent = `${progress}%`;
  $("pnForecast").textContent = obra.previsao_entrega ? `Previsão de entrega: ${obra.previsao_entrega}` : "";

  // Agenda
  $("pnResponsible").textContent = obra.responsavel ? `Responsável pelo seu atendimento: ${obra.responsavel}` : "";
  $("pnNextVisit").textContent = obra.proxima_visita
    ? `Próximo compromisso confirmado: ${formatDate(obra.proxima_visita, true)}`
    : "Nenhum compromisso agendado no momento.";
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  $("scDate").min = toISODate(tomorrow);
  showMsg($("scheduleMsg"), "", false);

  // Atualizações semanais (mais recentes primeiro)
  const list = $("pnUpdates");
  list.replaceChildren();
  const updates = Array.isArray(obra.atualizacoes) ? [...obra.atualizacoes] : [];
  updates.sort((a, b) => String(b.data).localeCompare(String(a.data)));
  if (!updates.length) list.append(el("li", "portal-empty", "As atualizações da sua obra aparecerão aqui toda semana."));
  updates.forEach(u => {
    const li = el("li");
    li.append(el("time", "", formatDate(u.data)), el("strong", "", u.titulo || "Atualização"));
    if (u.texto) li.append(el("p", "", u.texto));
    list.append(li);
  });

  $("portalPanel").hidden = false;
  $("portalPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------------------------------------------------------------------
   Agenda: pedido de agendamento pelo WhatsApp oficial
   --------------------------------------------------------------------- */
$("scheduleForm").addEventListener("submit", event => {
  event.preventDefault();
  const msg = $("scheduleMsg");
  if (!currentObra) return;
  const dateValue = $("scDate").value;
  const date = parseDate(dateValue);
  if (!date || dateValue < $("scDate").min) return showMsg(msg, "Escolha uma data a partir de amanhã.");
  if (date.getDay() === 0 || date.getDay() === 6) return showMsg(msg, "Atendemos de segunda a sexta. Escolha um dia útil.");

  const period = $("scPeriod").value;
  const reason = $("scReason").value;
  const greeting = currentObra.responsavel ? `Olá, ${String(currentObra.responsavel).split(" ")[0]}!` : "Olá, Grupo RS!";
  const text = [
    `${greeting} Gostaria de agendar pelo Portal do Cliente.`,
    `Obra: ${currentObra.codigo || "demonstração"}`,
    `Motivo: ${reason}`,
    `Data preferida: ${formatDate(dateValue)} · ${period}`,
    "Aguardo a confirmação do horário."
  ].join("\n");

  const href = `https://wa.me/${PORTAL_CONFIG.OFFICIAL_WHATSAPP}?text=${encodeURIComponent(text)}`;
  const link = document.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.append(link);
  link.click();
  link.remove();
  showMsg(msg, "Pedido aberto no WhatsApp oficial. Envie a mensagem e aguarde a confirmação da nossa equipe.", false);
});

/* Abrir direto a demonstração com portal-cliente.html#demo */
const openDemoFromHash = () => { if (window.location.hash === "#demo") $("portalDemo").click(); };
openDemoFromHash();
window.addEventListener("hashchange", openDemoFromHash);
