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
    ? "Pend."
    : `${n < 0 ? "-" : ""}${String(Math.floor(Math.abs(n) / 60)).padStart(2, "0")}:${String(Math.abs(n) % 60).padStart(2, "0")}`;
const date = (s) => s?.split("-").reverse().join("/") || "";
const weekdays = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SAB"];
function sheet(report, rows, index, total) {
  const { employee: e, company: c } = report;
  const hasPending = report.rows.some((r) => r.pending),
    bankEnabled = !!c.bankEnabled;
  const cells = (label, value) =>
    `<div><b>${label}:</b> <span>${esc(value || "—")}</span></div>`;
  const totals = (key) =>
    hasPending
      ? "Pend."
      : hh(report.rows.reduce((n, r) => n + (r[key] || 0), 0));
  const schedule =
    report.schedules?.find((s) => s.name === rows[0]?.schedule) ||
    report.schedules?.at(-1);
  const maxTimes = Math.max(4, ...report.rows.map((r) => r.times.length));
  const slots = maxTimes;
  return `<section class="sheet"><div class="top"><div class="report-brand"><span>e</span><b>ePonto<small>GESTÃO DE JORNADA</small></b></div><div>${c.logo?.startsWith("data:image/") ? `<img class="logo" src="${esc(c.logo)}">` : ""}</div><div class="page">Página ${index + 1} de ${total}<br><small>Emitido em ${new Date().toLocaleString("pt-BR")}</small></div></div><div class="title"><div><small>REGISTRO DE JORNADA</small><h1>Cartão de ponto</h1></div><b>DE ${date(report.from)} ATÉ ${date(report.to)}</b></div><div class="identity"><div class="fields">${cells("NOME DA EMPRESA", c.name)}<div class="split">${cells("CNPJ DA EMPRESA", c.cnpj)}${cells("INSCRIÇÃO ESTADUAL", c.stateRegistration)}</div>${cells("NOME DO FUNCIONÁRIO", e.name)}<div class="split">${cells("CPF DO FUNCIONÁRIO", e.cpf)}${cells("PIS DO FUNCIONÁRIO", e.pis)}</div><div class="split">${cells("CTPS DO FUNCIONÁRIO", e.ctps)}${cells("DATA DE ADMISSÃO", date(e.admission))}</div><div class="split">${cells("NOME DO CARGO", e.job)}${cells("NÚMERO DE MATRÍCULA", e.registration)}</div>${cells("NOME DO DEPARTAMENTO", e.department)}</div><div class="schedule"><h4>HORÁRIO DE TRABALHO</h4><table><thead><tr><th></th><th>ENT. 1</th><th>SAÍ. 1</th><th>ENT. 2</th><th>SAÍ. 2</th></tr></thead><tbody>${[
    1, 2, 3, 4, 5, 6, 0,
  ]
    .map((day) => {
      const d = daySchedule(
        schedule,
        `2026-10-${String(19 + (day === 0 ? 6 : day - 1)).padStart(2, "0")}`,
      );
      return `<tr><th>${weekdays[day]}</th>${Array.from({ length: 4 }, (_, i) => `<td>${d?.working ? esc(d.times[i] || "") : ""}</td>`).join("")}</tr>`;
    })
    .join("")}</tbody></table></div></div>
 <table class="punches"><thead><tr><th class="day">DIA</th><th class="plan">PREVISTO</th>${Array.from({ length: slots }, (_, i) => `<th>${i % 2 ? "SAÍ." : "ENT."} ${Math.floor(i / 2) + 1}</th>`).join("")}<th>TOTAL<br>NORMAIS</th><th>TOTAL<br>TRABALHADO</th><th>INTERVALO</th><th>TOTAL<br>NOTURNO</th><th>DIA<br>FALTA</th><th>FALTA E<br>ATRASO</th><th>HORAS<br>EXTRAS*</th><th>BANCO<br>TOTAL</th></tr></thead><tbody>${rows
   .map((r) => {
     const day = new Date(r.date + "T12:00:00Z").getUTCDay();
     let label = r.future
       ? "A realizar"
       : r.holiday
         ? "Feriado"
         : r.rest
           ? "Folga"
           : r.absence
             ? "Falta"
             : "";
     return `<tr class="${r.pending ? "pending" : ""}"><td>${date(r.date)} - ${weekdays[day]}</td><td>${esc(
       r.expectedTimes?.length
         ? r.expectedTimes
             .reduce((arr, t, i) => {
               if (i % 2) arr.push(r.expectedTimes[i - 1] + "-" + t);
               return arr;
             }, [])
             .join(" ")
         : r.holiday
           ? "FERIADO"
           : "Folga",
     )}</td>${Array.from({ length: slots }, (_, i) => `<td>${r.times[i] ? esc(r.times[i]) + (r.adjusted?.[i] ? " (I)" : "") : esc(label)}</td>`).join("")}${["normal", "worked", "interval", "night"].map((k) => `<td>${r.pending ? "Pend." : r.future ? "" : r[k] ? hh(r[k]) : ""}</td>`).join("")}<td>${!r.future && r.absence ? 1 : ""}</td><td>${r.pending ? "Pend." : r.missing ? hh(r.missing) : ""}</td><td>${r.pending ? "Pend." : r.extra ? hh(r.extra) : ""}</td><td>${bankEnabled ? (r.pending ? "Pend." : r.bank ? hh(r.bank) : "") : ""}</td></tr>`;
   })
   .join(
     "",
   )}</tbody>${index === total - 1 ? `<tfoot><tr><th colspan="${2 + slots}">TOTAIS ${hasPending ? " - PERÍODO COM PENDÊNCIAS" : ""}</th>${["normal", "worked", "interval", "night"].map((k) => `<th>${totals(k)}</th>`).join("")}<th>${hasPending ? "Pend." : report.rows.filter((r) => r.absence && !r.future).length}</th><th>${totals("missing")}</th><th>${totals("extra")}</th><th>${bankEnabled ? totals("bank") : ""}</th></tr></tfoot>` : ""}</table>
 ${
   rows.some((r) => r.pending || r.reviewed)
     ? `<div class="notes">${rows
         .filter((r) => r.pending || r.reviewed)
         .map(
           (r) =>
             `<div>${date(r.date)}: ${r.pending ? "Pendente de revisão. " : ""}${esc(r.notes)}${r.actor ? " - " + esc(r.actor) : ""}</div>`,
         )
         .join("")}</div>`
     : ""
 }
 <div class="legend">(I) = marcação incluída em revisão administrativa. Originais preservados. *Horas extras em minutos reais, sem conversão monetária.</div>${hasPending ? '<p class="notice">Os totais deste período não são definitivos: resolva as marcações pendentes.</p>' : ""}${report.schedules?.length > 1 ? '<p class="legend">Período com histórico de horários: confira o previsto de cada dia na tabela.</p>' : ""}
 <div class="signatures"><div>${esc(e.name)}</div><div>${esc(c.name || "Responsável")}</div></div><p class="management">Relatório gerencial de controle de jornada • ePonto</p></section>`;
}
const style =
  "@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{margin:0;color:#30483e;font-family:Arial,sans-serif;font-size:7px;background:white}.sheet{width:190mm;max-width:100%;margin:0 auto;break-after:page}.sheet:last-child{break-after:auto}.top{display:flex;align-items:center;justify-content:space-between;height:16mm;border-bottom:1px solid #dbe8e0}.report-brand{display:flex;align-items:center;gap:7px}.report-brand>span{display:flex;align-items:center;justify-content:center;width:25px;height:25px;border-radius:7px;background:#13876f;color:white;font-size:23px;font-weight:700;line-height:1}.report-brand>b{color:#244d3d;font-size:18px;letter-spacing:-.6px}.report-brand small{display:block;font-size:5px;letter-spacing:1.3px;color:#7f9b8d;font-weight:400;margin-top:2px}.top>div:nth-child(2){margin-left:auto;margin-right:8mm}.logo{max-width:33mm;max-height:10mm}.page{text-align:right;font-size:6px;color:#607a6b;line-height:1.8}.page small{color:#94a79c;font-size:5.5px}.title{display:flex;align-items:center;justify-content:space-between;padding:5mm 0 4mm;border-bottom:2px solid #228f73}.title small{display:block;font-size:6px;color:#8ba597;letter-spacing:1.3px;margin-bottom:5px}.title h1{font-size:23px;letter-spacing:-.7px;color:#244b3c;margin:0;font-weight:500}.title>b{background:#eef6f1;border:1px solid #deebe1;border-radius:5px;padding:8px 10px;color:#4f7b65;font-size:7px;font-weight:500}.identity{display:grid;grid-template-columns:1fr 43mm;gap:5mm;margin:4mm 0 5mm}.fields{background:#fafcfb;border:1px solid #e1eae4;border-radius:5px;padding:4px 7px}.fields>div{border-bottom:1px solid #e6eee8;min-height:13px;padding:3px 0}.fields>div:last-child{border-bottom:0}.fields b{font-size:5.5px;color:#81998b;font-weight:400}.fields span{font-size:6.5px;color:#375544}.split{display:grid;grid-template-columns:1fr 1fr;gap:6px}.schedule h4{font-weight:500;text-align:left;font-size:6px;letter-spacing:.5px;color:#5a816c;margin:2px 0 6px}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{padding:2px 1px;vertical-align:middle}.schedule th,.schedule td{text-align:center;border-bottom:1px solid #e0eae3;font-size:6px}.schedule thead{background:#edf5f0;color:#638470}.schedule tbody th{color:#638470;font-weight:400}.punches{font-size:6.4px}.punches thead th{font-size:5.5px;font-weight:500;color:#60826d;background:#edf5f0;text-align:left;line-height:1.4;padding:6px 2px;border-top:1px solid #d9e8dd;border-bottom:1px solid #d9e8dd;overflow-wrap:normal}.punches td{padding:3px 2px;border-bottom:1px solid #e5ece7;line-height:1.35;overflow-wrap:anywhere;color:#4c6857}.punches tbody tr:nth-child(even){background:#fcfdfc}.punches .day{width:21mm}.punches .plan{width:30mm}.punches tfoot th{font-size:6.5px;color:#2e684b;text-align:left;border-top:1px solid #bad6c4;background:#eff7f2;padding:7px 2px}.notes{font-size:6px;color:#7c9384;line-height:1.6;margin-top:4mm;overflow-wrap:anywhere}.legend{font-size:5.7px;margin:3mm 0;color:#99a99e}.notice{font-size:6px;color:#ad7c55;border-left:2px solid #dcb68a;padding-left:6px}.pending td{color:#ab8168}.signatures{display:flex;justify-content:space-between;margin:11mm 10mm 0;gap:20mm;text-align:center}.signatures>div{border-top:1px solid #bfd0c4;padding-top:5px;width:70mm;font-size:6.5px;color:#728e7a}.management{text-align:center;color:#9fb0a4;font-size:5.5px;margin-top:5mm}@media screen{body{background:#e7eee9;padding:24px}.sheet{background:white;box-shadow:0 4px 24px #1d44391a;padding:10mm;width:210mm;max-width:none;margin:0 auto 24px;min-height:297mm}}\n";
function reportsHTML(reports) {
  const sections = [];
  for (const r of reports) {
    const chunks = [];
    for (let i = 0; i < r.rows.length; i += 31)
      chunks.push(r.rows.slice(i, i + 31));
    if (!chunks.length) chunks.push([]);
    chunks.forEach((rows, i) =>
      sections.push(sheet(r, rows, i, chunks.length)),
    );
  }
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Cartão de ponto</title><style>${style}</style></head><body>${sections.join("")}</body></html>`;
}
const reportHTML = (report) => reportsHTML([report]);
module.exports = { reportHTML, reportsHTML };
