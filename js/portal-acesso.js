"use strict";
/* Gerador de chave do Portal do Cliente (uso interno). A chave é SHA-256 de "CÓDIGO|CPF". */
const form = document.getElementById("accessForm");
const out = document.getElementById("acOutput");
form.addEventListener("submit", async event => {
  event.preventDefault();
  const code = document.getElementById("acCode").value.toUpperCase().replace(/\s+/g, "").slice(0, 20);
  const cpf = document.getElementById("acCpf").value.replace(/\D/g, "");
  if (code.length < 4 || cpf.length !== 11) {
    out.textContent = "Informe o código da obra e o CPF completo (11 dígitos).";
    return;
  }
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${code}|${cpf}`));
  const key = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
  const today = new Date().toISOString().slice(0, 10);
  const entry = {
    codigo: code,
    titulo: "Casa 2 quartos",
    local: "Zona Sul · Teresina – PI",
    etapa_atual: 1,
    progresso_obra: 0,
    previsao_entrega: "",
    responsavel: "",
    proxima_visita: "",
    atualizado_em: today,
    prazos: {},
    atualizacoes: [{ data: today, titulo: "Pré-cadastro recebido", texto: "Seu cadastro está em análise." }]
  };
  out.textContent = `"${key}": ${JSON.stringify(entry, null, 2)}`;
});
