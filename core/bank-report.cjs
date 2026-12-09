const { brandHeader, esc, style } = require("./report.cjs");

const date = (s) => (s ? s.split("-").reverse().join("/") : "—");
const signed = (n) => {
  if (n == null) return "—";
  const abs = Math.abs(n);
  const text = `${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
  return n > 0 ? `+${text}` : n < 0 ? `-${text}` : "00:00";
};
const tone = (n) => (n > 0 ? "pos" : n < 0 ? "neg" : "");
const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const kinds = { credit: "Acréscimo", debit: "Redução", reset: "Zerar saldo" };
const ruleText = (c) =>
  c.compensateDelays
    ? "Saldo com compensação: extras somam; atrasos, saídas antecipadas e faltas descontam."
    : "Somente horas extras somam ao banco.";

const bankStyle = `
.bank-title{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin:4mm 0 3mm}
.bank-title h1{margin:0;font-size:17px;font-weight:600;color:#1f3a2d}
.bank-title p{margin:2px 0 0;color:#6b7d8c;font-size:8px}
.bank-title .eyebrow{display:block;font-size:6.5px;letter-spacing:1px;color:#16866e;font-weight:700}
.bank-title .meta{text-align:right;font-size:7px;color:#8899aa}
.bank-summary{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #dee7ed;border-radius:8px;overflow:hidden;margin-bottom:3mm}
.bank-summary>div{padding:5px 10px;border-right:1px solid #e7edf2}
.bank-summary>div:last-child{border-right:0}
.bank-summary span{display:block;font-size:6.5px;color:#8b9bab}
.bank-summary strong{display:block;margin-top:2px;font-size:14px;font-weight:600;color:#29465a}
table.bank{width:100%;border-collapse:collapse;font-size:8px}
table.bank thead{display:table-header-group}
table.bank th{padding:5px 6px;background:#eef3f7;color:#6f8294;font-size:6.5px;font-weight:600;text-align:left;border-bottom:1px solid #dfe8ef}
table.bank td{padding:4px 6px;border-bottom:1px solid #e8eef3;color:#2b3f52;background:white;text-align:left}
table.bank tr{break-inside:avoid}
table.bank .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
table.bank td.balance{font-size:9px;font-weight:700}
table.bank tfoot td{background:#f3f7f5;font-weight:700;border-top:1px solid #cfdcd5}
.pos{color:#1d5fae!important}
.neg{color:#b42318!important}
.muted{color:#8899aa!important}
.note{font-size:6.5px;color:#b45309}
.canceled td{color:#a0adb8!important;text-decoration:line-through}
h3.block{margin:5mm 0 2mm;font-size:10px;color:#1f3a2d}
.sign{display:grid;grid-template-columns:1fr 1fr;gap:16mm;margin-top:16mm;font-size:7px;color:#6b7d8c;text-align:center}
.sign div{border-top:1px solid #9fb0bd;padding-top:3px}
`;
const page = (title, body) =>
  `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>${esc(title)} - ePonto</title><style>${style}${bankStyle}</style></head><body><section class="sheet">${body}</section></body></html>`;
const footer = (text) =>
  `<footer class="document-footer"><p>${text}<br>Horas em HH:MM, sem conversão monetária. Relatório gerencial do banco de horas.</p><span>ePonto · emitido em ${new Date().toLocaleString("pt-BR")}</span></footer>`;

function bankListHTML({ company, date: at, filterLabel, rows }) {
  const sorted = [...rows].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR"),
  );
  const sum = (list) => list.reduce((n, r) => n + r.balance, 0);
  const positive = sorted.filter((r) => r.balance > 0);
  const negative = sorted.filter((r) => r.balance < 0);
  const partial = sorted.filter((r) => r.pending).length;
  return page(
    "Saldos do banco de horas",
    `${brandHeader(company)}
    <div class="bank-title"><div><span class="eyebrow">BANCO DE HORAS</span><h1>Saldos dos colaboradores</h1><p>Saldo acumulado em ${date(at)}${filterLabel ? ` · ${esc(filterLabel)}` : ""}</p></div><div class="meta">${esc(ruleText(company))}</div></div>
    <div class="bank-summary">
      <div><span>Colaboradores</span><strong>${sorted.length}</strong></div>
      <div><span>Saldo positivo (${positive.length})</span><strong class="pos">${signed(sum(positive))}</strong></div>
      <div><span>Saldo negativo (${negative.length})</span><strong class="neg">${signed(sum(negative))}</strong></div>
      <div><span>Saldo geral</span><strong class="${tone(sum(sorted))}">${signed(sum(sorted))}</strong></div>
    </div>
    <table class="bank">
      <thead><tr><th>Colaborador</th><th>Matrícula</th><th>Departamento</th><th>Início do banco</th><th class="num">Saldo</th></tr></thead>
      <tbody>${sorted
        .map(
          (r) =>
            `<tr><td><b>${esc(r.name)}</b>${r.pending ? `<br><span class="note">Saldo parcial: ${r.pending} dia(s) com batidas a conferir</span>` : ""}</td><td>${esc(r.registration || "—")}</td><td>${esc(r.department || "—")}</td><td>${date(r.start)}</td><td class="num balance ${tone(r.balance)}">${signed(r.balance)}</td></tr>`,
        )
        .join("")}</tbody>
      <tfoot><tr><td colspan="4">Saldo geral de ${sorted.length} colaborador(es)</td><td class="num ${tone(sum(sorted))}">${signed(sum(sorted))}</td></tr></tfoot>
    </table>
    ${footer(partial ? `${partial} saldo(s) parcial(is): há dias com batidas a conferir que ainda não entraram no banco.` : "Saldos sem pendências de batidas no período.")}`,
  );
}

function bankStatementHTML({ report, entries, onlyMoves }) {
  const { employee: e, company: c } = report;
  const rows = report.rows.filter(
    (r) => !onlyMoves || r.bank || r.bankAdjust,
  );
  const moved = report.bankClosing - report.bankOpening;
  return page(
    `Extrato do banco - ${e.name}`,
    `${brandHeader(c)}
    <div class="bank-title"><div><span class="eyebrow">BANCO DE HORAS · EXTRATO</span><h1>${esc(e.name)}</h1><p>${esc([e.registration && `Matrícula ${e.registration}`, e.department, e.job].filter(Boolean).join(" · ") || "—")} · Período ${date(report.from)} a ${date(report.to)}</p></div><div class="meta">${esc(ruleText(c))}</div></div>
    <div class="bank-summary">
      <div><span>Saldo anterior (até ${date(report.from)})</span><strong class="${tone(report.bankOpening)}">${signed(report.bankOpening)}</strong></div>
      <div><span>Movimento do período</span><strong class="${tone(moved)}">${signed(moved)}</strong></div>
      <div><span>Lançamentos no período</span><strong>${report.rows.filter((r) => r.bankAdjust).length}</strong></div>
      <div><span>Saldo em ${date(report.to)}</span><strong class="${tone(report.bankClosing)}">${signed(report.bankClosing)}</strong></div>
    </div>
    <table class="bank">
      <thead><tr><th>Dia</th><th class="num">Trabalhadas</th><th class="num">Banco no dia</th><th>Lançamentos</th><th class="num">Saldo</th></tr></thead>
      <tbody>${
        rows
          .map(
            (r) =>
              `<tr><td><b>${date(r.date)}</b> <span class="muted">${weekdays[new Date(r.date + "T12:00:00Z").getUTCDay()]}</span>${r.pending ? ' <span class="note">batidas a conferir</span>' : ""}</td><td class="num">${r.worked ? signed(r.worked).replace("+", "") : "—"}</td><td class="num ${tone(r.bank || 0)}">${r.bank ? signed(r.bank) : "—"}</td><td>${(r.bankEntries || []).map((x) => `<span class="${tone(x.minutes)}">${signed(x.minutes)}</span> ${esc(x.reason)}`).join("<br>") || "—"}</td><td class="num balance ${tone(r.bankBalance)}">${signed(r.bankBalance)}</td></tr>`,
          )
          .join("") ||
        '<tr><td colspan="5" class="muted">Nenhum movimento no período.</td></tr>'
      }</tbody>
      <tfoot><tr><td colspan="4">Saldo em ${date(report.to)}</td><td class="num ${tone(report.bankClosing)}">${signed(report.bankClosing)}</td></tr></tfoot>
    </table>
    ${
      entries.length
        ? `<h3 class="block">Lançamentos manuais no período</h3>
    <table class="bank"><thead><tr><th>Data</th><th>Tipo</th><th>Motivo</th><th>Responsável</th><th class="num">Horas</th></tr></thead><tbody>${entries
      .map(
        (x) =>
          `<tr class="${x.canceled ? "canceled" : ""}"><td>${date(x.date)}</td><td>${kinds[x.kind] || "—"}${x.canceled ? " (cancelado)" : ""}</td><td>${esc(x.reason)}${x.notes ? ` · ${esc(x.notes)}` : ""}</td><td>${esc(x.actor || "—")}</td><td class="num ${tone(x.minutes)}">${signed(x.minutes)}</td></tr>`,
      )
      .join("")}</tbody></table>`
        : ""
    }
    <div class="sign"><div>${esc(e.name)}</div><div>Responsável pela empresa</div></div>
    ${footer(onlyMoves ? "Extrato com os dias que tiveram movimento no banco." : "Extrato com todos os dias do período.")}`,
  );
}

module.exports = { bankListHTML, bankStatementHTML };
