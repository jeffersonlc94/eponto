const { daySchedule } = require("./schedules.cjs");
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const hh = (n) =>
  n == null
    ? "Pendente"
    : `${n < 0 ? "-" : ""}${String(Math.floor(Math.abs(n) / 60)).padStart(2, "0")}:${String(Math.abs(n) % 60).padStart(2, "0")}`;
const date = (s) => s?.split("-").reverse().join("/") || "—";
const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const sum = (rows, key) => rows.reduce((n, r) => n + (r[key] || 0), 0);
const pairs = (times) =>
  Array.from({ length: Math.ceil(times.length / 2) }, (_, i) => [
    times[i * 2],
    times[i * 2 + 1],
  ]);
const plannedLabel = (row) =>
  row.expectedTimes?.length
    ? pairs(row.expectedTimes)
        .map((p) => p.filter(Boolean).join(" - "))
        .join(" / ")
    : row.holiday
      ? "Feriado"
      : row.rest
        ? "Folga"
        : "Sem jornada";
const brandHeader = (c) => `<header class="document-header"><div class="company-brand">${c.logo?.startsWith("data:image/") ? `<img src="${esc(c.logo)}" alt="Logotipo da empresa">` : ""}<div><strong>${esc(c.tradeName || c.name || "Empresa não configurada")}</strong><span>CNPJ ${esc(c.cnpj || "não informado")} · IE ${esc(c.stateRegistration || "não informada")}</span>${c.tradeName && c.name ? `<span>${esc(c.name)}</span>` : ""}</div></div><div class="eponto-brand"><b>ePonto<span>RELATÓRIOS</span></b><i>e</i></div></header>`;
function detail(label, value) {
  return `<div><dt>${label}</dt><dd>${esc(value ?? "—") || "—"}</dd></div>`;
}
function sheet(report, rows, index, total) {
  const { employee: e, company: c } = report;
  const pending = report.rows.some((r) => r.pending),
    bankEnabled = !!c.bankEnabled;
  const totalValue = (key) =>
    pending ? "Pendente" : hh(sum(report.rows, key));
  const schedule =
    report.schedules?.find((s) => s.name === rows[0]?.schedule) ||
    report.schedules?.at(-1);
  const metrics = [
    ["planned", "Previstas"],
    ["worked", "Trabalhadas"],
    ["normal", "Normais"],
    ["abono", "Abono"],
    ["interval", "Intervalos"],
    ["night", "Noturnas"],
    ["extra", "Extras"],
    ["missing", "Falta / atraso"],
    ...(bankEnabled ? [["bank", "Banco"]] : []),
  ];
  const metricsCell = (r, key) =>
    r.pending
      ? '<span class="pending-value">Pend.</span>'
      : r.future
        ? "—"
        : r[key]
          ? hh(r[key])
          : "—";
  const absence = report.rows.filter((r) => r.absence && !r.future).length;
  return `<section class="sheet">
    ${brandHeader(c)}
    <div class="document-title"><div><span class="eyebrow">ACOMPANHAMENTO DE JORNADA</span><h1>Jornada em detalhe</h1><p>Cartão de ponto · ${date(report.from)} a ${date(report.to)}</p></div><div class="page-meta"><span>DIAS NO PERÍODO</span><b>${report.rows.length}</b><small>Emitido em ${new Date().toLocaleString("pt-BR")}</small></div></div>
    <section class="employee-profile"><div class="employee-name"><span>COLABORADOR</span><h2>${esc(e.name || "Funcionário")}</h2><p>${esc(e.job || "Cargo não informado")} <i>·</i> ${esc(e.department || "Departamento não informado")}</p></div><dl>${detail("Matrícula", e.registration)}${detail("Admissão", date(e.admission))}${detail("CPF", e.cpf)}${detail("PIS", e.pis)}${detail("CTPS", e.ctps)}</dl></section>
    <section class="period-summary">${[
      ["worked", "Tempo trabalhado"],
      ["normal", "Horas normais"],
      ["extra", "Horas extras"],
      ["balance", "Saldo do período"],
    ]
      .map(
        ([key, label]) =>
          `<div><span>${label}</span><strong>${totalValue(key)}</strong></div>`,
      )
      .join("")}</section>
    ${pending ? '<p class="pending-notice">PERÍODO EM REVISÃO · Os totais não são definitivos enquanto existirem marcações pendentes.</p>' : ""}
    <div class="section-title"><h3>Registro diário</h3><p>${absence} ${absence === 1 ? "dia com falta identificada" : "dias com faltas identificadas"}${pending ? " · Há dias pendentes" : ""}</p></div>
    <table class="daily-ledger"><thead><tr><th class="day-column">Dia</th><th class="records-column">Marcações e jornada prevista</th>${metrics.map(([key, label]) => `<th class="metric-${key}">${label}</th>`).join("")}</tr></thead><tbody>${rows
      .map((r) => {
        const week = weekdays[new Date(r.date + "T12:00:00Z").getUTCDay()];
        const state = r.pending
          ? "Revisar"
          : r.future
            ? "A realizar"
            : r.justificationLabels && !r.missing
              ? r.justificationLabels
              : r.holiday
                ? "Feriado"
                : r.rest
                  ? "Folga"
                  : r.absence
                    ? "Falta"
                    : "";
        const clock = pairs(r.times)
          .map(
            (pair, i) =>
              `<span class="punch-pair">${pair.map((t, j) => `${esc(t || "—")}${r.adjusted?.[i * 2 + j] ? "<sup>I</sup>" : ""}`).join("<em>→</em>")}</span>`,
          )
          .join("");
        return `<tr class="${r.pending ? "pending-row" : r.holiday || r.rest ? "rest-row" : ""}"><td class="day-cell"><b>${r.date.slice(8, 10)}.${r.date.slice(5, 7)}</b><span>${week}</span></td><td class="records-cell"><div class="record-line">${clock || `<span class="day-label">${esc(state || "Sem marcações")}</span>`}${clock && state ? `<span class="inline-state">${state}</span>` : ""}</div><div class="expected-line">Previsto: ${esc(plannedLabel(r))}</div></td>${metrics.map(([key]) => `<td>${metricsCell(r, key)}</td>`).join("")}</tr>`;
      })
      .join(
        "",
      )}</tbody><tfoot><tr><th colspan="2">${index === total - 1 ? "Total do período" : "Subtotal desta página"}</th>${metrics.map(([key]) => `<th>${pending ? "Pendente" : hh(sum(index === total - 1 ? report.rows : rows, key))}</th>`).join("")}</tr></tfoot></table>
    <section class="contract"><div class="section-title"><h3>Jornada contratual</h3><p>${esc(schedule?.name || "Não vinculada")}${schedule?.kind === "Cíclica" ? ` · Ciclo de ${schedule.cycle.length} dias · Dia 1: ${esc(date(report.scheduleBindings?.filter((a) => a.scheduleId === schedule.id && a.effective <= report.to).sort((a, b) => b.effective.localeCompare(a.effective))[0]?.cycleStart || schedule.cycleStart))}` : ""}${report.schedules?.length > 1 ? " · Consulte o previsto de cada dia para mudanças de jornada" : ""}</p></div><div class="contract-days">${
      schedule?.kind === "Cíclica"
        ? schedule.cycle
            .map(
              (row, index) =>
                `<div><strong>Dia ${index + 1}</strong><span>${
                  row.times.length
                    ? pairs(row.times)
                        .map((p) => esc(p.join(" - ")))
                        .join("<br>")
                    : "Folga"
                }</span></div>`,
            )
            .join("")
        : [1, 2, 3, 4, 5, 6, 0]
            .map((day) => {
              const d = daySchedule(
                schedule,
                `2024-01-${String(day || 7).padStart(2, "0")}`,
              );
              return `<div><strong>${weekdays[day]}</strong><span>${
                d?.working
                  ? pairs(d.times)
                      .map((p) => esc(p.filter(Boolean).join(" - ")))
                      .join("<br>")
                  : "Folga"
              }</span></div>`;
            })
            .join("")
    }</div></section>
    ${
      rows.some((r) => r.pending || r.reviewed || r.justifications?.length)
        ? `<section class="review-notes"><h3>Conferências e observações</h3>${rows
            .filter((r) => r.pending || r.reviewed || r.justifications?.length)
            .map(
              (r) =>
                `<p><b>${date(r.date)}</b> ${r.pending ? "Pendente de revisão. " : ""}${esc(r.notes)}${r.actor ? " <span>· " + esc(r.actor) + "</span>" : ""}</p>`,
            )
            .join("")}</section>`
        : ""
    }
    <div class="signatures"><div><span>CIÊNCIA DO COLABORADOR</span><strong>${esc(e.name)}</strong></div><div><span>RESPONSÁVEL PELA CONFERÊNCIA</span><strong>${esc(c.name || "Responsável")}</strong></div></div>
    <footer class="document-footer"><p>I = incluída em revisão administrativa. Registros originais preservados.<br>Horas em HH:MM, sem conversão monetária. Relatório gerencial de jornada.</p><span>ePonto · ${date(report.from)} - ${date(report.to)}</span></footer>
  </section>`;
}
const style = `@page{size:A4 portrait;margin:10mm;@bottom-right{content:"Página " counter(page) " de " counter(pages);font-family:Arial,sans-serif;font-size:6px;color:#8d9fae}}*{box-sizing:border-box}body{margin:0;background:white;color:#25374b;font-family:"Segoe UI",Arial,sans-serif;font-size:8px;font-variant-numeric:tabular-nums}.sheet{width:190mm;max-width:100%;margin:auto;break-after:page}.sheet:last-child{break-after:auto}.document-header{display:flex;justify-content:space-between;align-items:center;padding:1mm 0 2mm;border-bottom:1px solid #dce5eb}.company-brand{display:flex;align-items:center;gap:10px}.company-brand img{max-width:30mm;max-height:11mm}.company-brand strong{display:block;font-size:10px;font-weight:650}.company-brand span{display:block;color:#8a98a7;font-size:6.5px;margin-top:5px}.eponto-brand{display:flex;align-items:center;gap:8px}.eponto-brand>b{font-size:15px;color:#198b78;letter-spacing:-.5px}.eponto-brand b span{display:block;font-size:5px;letter-spacing:1.4px;color:#8b9eaa;font-weight:400;margin-top:3px}.eponto-brand i{display:flex;align-items:center;justify-content:center;background:#178d79;color:white;font-style:normal;font-weight:700;font-size:23px;width:26px;height:26px;border-radius:8px}.document-title{display:flex;justify-content:space-between;align-items:center;padding:2mm 0}.eyebrow{font-size:6px;color:#92a2b1;letter-spacing:1.5px}.document-title h1{font-size:22px;font-weight:550;letter-spacing:-.8px;line-height:1.1;margin:4px 0}.document-title p{font-size:8px;color:#7d8ea1;margin:0}.page-meta{text-align:right;font-size:25px;font-weight:300;color:#b2c0ca;line-height:1.1}.page-meta>span{display:block;font-size:5.5px;letter-spacing:1px;color:#a2b2bf}.page-meta>b{display:block;font-size:24px;font-weight:300;margin-top:4px}.page-meta small{font-size:6px;color:#9eabb7;display:block;margin-top:8px}.employee-profile{border-left:3px solid #1b927d;background:#f4f7fa;padding:6px 14px;display:flex;gap:20px;align-items:center;border-radius:0 8px 8px 0}.employee-name{min-width:40%;flex:1}.employee-name>span{font-size:5.5px;color:#8e9baa;letter-spacing:1px}.employee-name h2{font-size:14px;font-weight:600;margin:5px 0 4px;line-height:1.2}.employee-name p{font-size:7px;color:#8393a3;margin:0}.employee-name i{font-style:normal;padding:0 4px}.employee-profile dl{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 12px;margin:0;flex:1.2}.employee-profile dt{font-size:5.5px;letter-spacing:.4px;color:#94a1af}.employee-profile dd{font-size:7px;margin:2px 0 0;overflow-wrap:anywhere}.period-summary{display:grid;grid-template-columns:repeat(4,1fr);margin:2mm 0;border:1px solid #dee7ed;border-radius:8px;overflow:hidden}.period-summary>div{padding:5px 12px;border-right:1px solid #e7edf2}.period-summary>div:last-child{border:0;background:#edf7f3}.period-summary span{display:block;font-size:6.5px;color:#8b9bab}.period-summary strong{display:block;font-size:16px;font-weight:500;letter-spacing:-.6px;margin-top:3px;color:#29465a}.period-summary>div:last-child strong{color:#16866e}.section-title{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px}.section-title h3{font-size:8.5px;font-weight:600;margin:0}.section-title p{font-size:6px;color:#98a5b3;margin:0}.daily-ledger{width:100%;table-layout:fixed;border-collapse:collapse;font-size:7px}.daily-ledger th{text-align:center;font-size:6px;font-weight:500;color:#8899aa;padding:6px 2px;background:#eef3f7;border-bottom:1px solid #dfe8ef}.daily-ledger .day-column{width:12mm;text-align:left;padding-left:5px}.daily-ledger .records-column{width:65mm;text-align:left;padding-left:6px}.daily-ledger td{padding:1px 2px;text-align:center;border-bottom:1px solid #e8eef3;vertical-align:middle;line-height:1.25}.daily-ledger .day-cell{text-align:left;padding-left:6px}.day-cell b{font-size:8px;font-weight:550;display:inline-block}.day-cell>span{display:inline;font-size:6px;color:#98a8b7;margin-left:4px}.daily-ledger .records-cell{text-align:left;padding-left:6px}.record-line{display:flex;align-items:center;gap:9px;flex-wrap:wrap;min-height:8px;line-height:1.15}.punch-pair{font-size:7.5px;white-space:nowrap;color:#334d60}.punch-pair em{font-size:7px;font-style:normal;color:#b6c4cd;margin:0 4px}.punch-pair sup{font-size:5px;color:#218c75;margin-left:1px}.expected-line{font-size:5.5px;color:#9aabba;margin-top:1px;line-height:1.15}.day-label{font-size:7px;color:#91a0b0}.inline-state{color:#b58b65;font-size:5.5px;background:#fbf3e9;padding:2px 4px;border-radius:3px}.rest-row td{background:#fafcfd;color:#abb6c0}.pending-row td{color:#b18b6e}.pending-value{font-size:6px;color:#b18b6e}.daily-ledger tfoot th{font-size:6.5px;font-weight:600;background:#eaf3f0;color:#377660;border-bottom:0;padding:7px 2px}.daily-ledger tfoot th:first-child{text-align:left;padding-left:6px}.pending-notice{padding:8px 10px;border-left:2px solid #d4aa73;background:#fff9f0;color:#ac8758;font-size:6px;line-height:1.6;margin:0 0 4mm} .contract{margin-top:2mm;break-inside:avoid}.contract-days{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;border-top:1px solid #e3eaf0;padding-top:7px}.contract-days strong{display:block;font-size:6.5px;color:#668092;font-weight:600}.contract-days span{display:block;font-size:6px;color:#8c9faf;line-height:1.5;margin-top:3px}.review-notes{margin-top:2mm;break-inside:avoid}.review-notes h3{font-size:7px;margin:0 0 5px;font-weight:600}.review-notes p{font-size:6px;line-height:1.5;margin:3px 0;color:#8799aa;overflow-wrap:anywhere}.review-notes b{font-weight:600;color:#6d8495;margin-right:4px}.review-notes span{color:#9cabb7}.signatures{display:flex;gap:25mm;margin:5mm 5mm 3mm;break-inside:avoid}.signatures>div{flex:1;border-top:1px solid #cad7e0;padding-top:5px}.signatures span{display:block;font-size:5px;letter-spacing:.7px;color:#9aabb8}.signatures strong{display:block;font-size:7px;font-weight:500;color:#738b9c;margin-top:4px}.document-footer{display:flex;justify-content:space-between;align-items:end;gap:20px;padding:2mm 0;border-top:1px solid #e2eaf0;break-inside:avoid}.document-footer p{font-size:5.5px;color:#a6b2be;line-height:1.5;margin:0}.document-footer>span{font-size:5.5px;color:#8d9fae;white-space:nowrap}@media screen{body{background:#e9eff3;padding:24px}.sheet{padding:10mm;width:210mm;max-width:none;min-height:297mm;background:white;box-shadow:0 5px 30px #263e5514;margin:0 auto 24px}}`;
function reportsHTML(reports) {
  const sections = [];
  for (const report of reports) {
    const chunks = [];
    for (let i = 0; i < report.rows.length; i += 31)
      chunks.push(report.rows.slice(i, i + 31));
    if (!chunks.length) chunks.push([]);
    chunks.forEach((rows, i) =>
      sections.push(sheet(report, rows, i, chunks.length)),
    );
  }
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Cartão de ponto - ePonto</title><style>${style}</style></head><body>${sections.join("")}</body></html>`;
}
module.exports = {
  reportHTML: (report) => reportsHTML([report]),
  reportsHTML,
  brandHeader,
  esc,
  style,
};
