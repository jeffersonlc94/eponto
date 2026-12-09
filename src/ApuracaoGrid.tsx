import React from "react";
import {
  CircleCheck,
  CircleAlert,
  CircleX,
  ArrowUpRight,
  FileCheck,
  Minus,
  CalendarClock,
  Pencil,
  Clock3,
} from "lucide-react";

export type HourFormat = "hhmm" | "decimal";
export const formatMinutes = (n: any, format: HourFormat = "hhmm") => {
  if (n == null) return "—";
  const sign = n < 0 ? "−" : "";
  const abs = Math.abs(n);
  if (format === "decimal")
    return sign + (abs / 60).toFixed(2).replace(".", ",");
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
};
const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const week = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export const columnGroups: any = {
  apuracao: "Horas do dia",
  calculo: "Detalhamento",
  banco: "Banco de horas",
  ajuste: "Observações",
};
const columns = [
  ["worked", "Trabalhadas", "apuracao"],
  ["night", "Adic. noturno", "apuracao"],
  ["missing", "Faltas / atrasos", "apuracao"],
  ["abono", "Abonadas", "apuracao"],
  ["extra", "Extras", "apuracao"],
  ["planned", "Previstas", "calculo"],
  ["normal", "Normais", "calculo"],
  ["interval", "Intervalo", "calculo"],
  ["balance", "Saldo do dia", "calculo"],
  ["bank", "Banco no dia", "banco"],
  ["bankAdjust", "Lançamentos", "banco"],
  ["bankRun", "Saldo acumulado", "banco"],
] as const;
const signed = new Set(["balance", "bank", "bankAdjust", "bankRun"]);

export function dayStatus(row: any) {
  if (row.pending)
    return { label: "Conferir batidas", kind: "pending", Icon: CircleAlert };
  if (row.future)
    return { label: "A realizar", kind: "future", Icon: CalendarClock };
  if (row.absence) return { label: "Falta", kind: "absence", Icon: CircleX };
  if (row.missing > 0)
    return {
      label: row.late > 0 ? "Atraso" : "Horas em aberto",
      kind: "absence",
      Icon: CircleX,
    };
  if (row.abono) return { label: "Justificado", kind: "justified", Icon: FileCheck };
  if (row.extra > 0)
    return { label: "Hora extra", kind: "extra", Icon: ArrowUpRight };
  if (row.holiday) return { label: "Feriado", kind: "rest", Icon: Minus };
  if (row.dsrLost && !row.times.length)
    return { label: "DSR perdido (falta na semana)", kind: "absence", Icon: CircleX };
  if (row.dsr && !row.times.length) return { label: "DSR", kind: "rest", Icon: Minus };
  if (row.rest) return { label: "Folga", kind: "rest", Icon: Minus };
  return { label: "Normal", kind: "ok", Icon: CircleCheck };
}
const explanation = (row: any) =>
  row.pending
    ? "A sequência de marcações está incompleta ou fora de ordem. Revise as batidas para liberar o cálculo do dia."
    : row.absence
      ? "Não há marcações em um dia com jornada prevista. Inclua as batidas ou registre a ausência, folga ou abono."
      : row.missing > 0
        ? "Parte da jornada prevista ficou sem cobertura. Confira as marcações e registre uma justificativa quando houver."
        : row.abono
          ? "A ausência deste dia possui lançamento registrado. Consulte o histórico em Ajustar."
          : row.extra > 0
            ? "Trabalho além da jornada prevista. Confira as marcações e as regras da jornada."
            : "Dia sem ocorrências.";

function deviation(row: any, i: number) {
  const time = row.times[i],
    expected = row.expectedTimes?.[i];
  if (!time || !expected || row.pending || row.times.length !== row.expectedTimes.length)
    return "";
  const diff = toMinutes(time) - toMinutes(expected);
  if (Math.abs(diff) <= 10) return "";
  const entry = i % 2 === 0;
  return (entry ? diff > 0 : diff < 0) ? "is-late" : "is-over";
}

export function ApuracaoGrid({
  rows,
  allRows,
  groups,
  format,
  canManage,
  expanded,
  onToggle,
  onReview,
  onJustify,
}: any) {
  const fmt = (n: any) => formatMinutes(n, format);
  const slots = Math.max(
    4,
    ...allRows.map((r: any) =>
      Math.max(r.times.length, r.expectedTimes?.length || 0),
    ),
  );
  const pairs = Math.ceil(slots / 2);
  const value = (row: any, key: string) =>
    key === "bankRun" ? row.bankBalance : row[key];
  const visible = columns.filter((c) => groups[c[2]]);
  const pending = allRows.some((r: any) => r.pending);
  const total = (key: string) =>
    key === "bankRun"
      ? allRows.at(-1)?.bankBalance
      : allRows.reduce((n: number, r: any) => n + (r[key] || 0), 0);
  const tone = (key: string, n: any) =>
    n == null || !n
      ? ""
      : key === "missing"
        ? "is-negative"
        : key === "extra"
          ? "is-positive"
          : signed.has(key)
            ? n < 0
              ? "is-negative"
              : "is-positive"
            : "";
  const span = slots + 1;
  return (
    <div className="ap-grid apuracao ep-apuracao">
      <div className="table-wrap apuracao-scroll">
        <table>
          <thead>
            <tr>
              <th className="ap-col-day" scope="col">
                Dia
              </th>
              <th className="ap-col-week" scope="col">
                <span className="sr-only">Dia da semana</span>
              </th>
              <th className="ap-col-state" scope="col">
                <span className="sr-only">Situação</span>
              </th>
              <th className="ap-col-plan" scope="col">
                Jornada
              </th>
              {Array.from({ length: slots }, (_, i) => (
                <th
                  key={i}
                  scope="col"
                  className={`ap-col-punch ${i % 2 ? "is-exit" : "is-entry"}`}
                >
                  {i % 2 ? "Saída" : "Entrada"} {Math.floor(i / 2) + 1}
                </th>
              ))}
              {visible.map(([key, label]) => (
                <th key={key} scope="col" className="ap-col-num">
                  {label}
                </th>
              ))}
              {groups.ajuste && (
                <>
                  <th scope="col" className="ap-col-notes">
                    Observações
                  </th>
                  <th scope="col">Responsável</th>
                </>
              )}
              <th className="ap-col-actions" scope="col">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row: any) => {
              const state = dayStatus(row);
              const isExpanded = expanded === row.date;
              const weekDay = new Date(row.date + "T12:00:00Z").getUTCDay();
              const blank = !row.times.length;
              const fullDayLabel = blank
                ? row.holiday
                  ? row.holidayName || "Feriado"
                  : row.rest
                    ? row.dsrLost
                      ? "DSR perdido"
                      : row.dsr
                        ? "DSR"
                        : "Folga"
                    : row.future
                      ? ""
                      : row.abono && !row.missing
                        ? row.justificationLabels || "Justificado"
                        : row.absence
                          ? "Ausente · nenhuma batida registrada"
                          : ""
                : "";
              return (
                <React.Fragment key={row.date}>
                  <tr
                    data-date={row.date}
                    className={[
                      `is-${state.kind}`,
                      row.holiday && "is-holiday",
                      (weekDay === 0 || weekDay === 6) && "is-weekend",
                      isExpanded && "is-expanded",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={(e) => {
                      if (!(e.target as HTMLElement).closest("button, a, input"))
                        onToggle(row.date);
                    }}
                  >
                    <td className="ap-col-day">
                      {row.date.slice(8, 10)}/{row.date.slice(5, 7)}
                    </td>
                    <td className="ap-col-week">{week[weekDay]}</td>
                    <td className="ap-col-state">
                      <button
                        type="button"
                        className={`ap-state ap-day-open ${state.kind}`}
                        aria-expanded={isExpanded}
                        aria-controls={`day-detail-${row.date}`}
                        aria-label={`${row.date.slice(8, 10)}/${row.date.slice(5, 7)}: ${state.label}. Ver detalhes`}
                        title={`${state.label}${row.justificationLabels ? " · " + row.justificationLabels : ""}`}
                        onClick={() => onToggle(row.date)}
                      >
                        <state.Icon size={15} />
                      </button>
                    </td>
                    <td className="ap-col-plan">
                      {row.expectedTimes?.length > 0 &&
                        Array.from(
                          { length: Math.ceil(row.expectedTimes.length / 2) },
                          (_, p) => (
                            <span key={p}>
                              {row.expectedTimes[p * 2]}–
                              {row.expectedTimes[p * 2 + 1] || ""}
                            </span>
                          ),
                        )}
                    </td>
                    {fullDayLabel ? (
                      <td
                        colSpan={slots}
                        className={`ap-full-day ${row.holiday ? "holiday" : row.dsrLost ? "dsr-lost" : row.rest ? "rest" : row.absence && !row.abono ? "absent" : "justified"}`}
                      >
                        {row.absence && !row.abono && canManage ? (
                          <button
                            type="button"
                            className="ap-absent-fill"
                            title="Incluir as batidas deste dia"
                            onClick={() => onReview(row, 0)}
                          >
                            {fullDayLabel}
                          </button>
                        ) : (
                          fullDayLabel
                        )}
                      </td>
                    ) : (
                      Array.from({ length: slots }, (_, i) => {
                        const time = row.times[i];
                        const missing =
                          !time &&
                          !row.future &&
                          (i < row.times.length + (row.times.length % 2) ||
                            (row.absence &&
                              i < (row.expectedTimes?.length || 0)));
                        const label = time || (missing ? "--:--" : "");
                        return (
                          <td
                            key={i}
                            className={[
                              "ap-punch",
                              i % 2 ? "is-exit" : "is-entry",
                              row.adjusted?.[i] && "is-adjusted",
                              missing && "is-missing",
                              row.pending && time && "is-pending",
                              time && deviation(row, i),
                              row.future && "is-future",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                          >
                            {label || (canManage && !row.future && !row.rest) ? (
                              <button
                                type="button"
                                className="punch-cell"
                                disabled={!canManage || row.future}
                                aria-label={`${i % 2 ? "Saída" : "Entrada"} ${Math.floor(i / 2) + 1}: ${time || "não registrada"}`}
                                title={
                                  row.adjusted?.[i]
                                    ? "Batida incluída em revisão · clique para editar"
                                    : missing
                                      ? "Batida não registrada · clique para incluir"
                                      : canManage
                                        ? "Clique para revisar as batidas do dia"
                                        : ""
                                }
                                onClick={() => onReview(row, i)}
                              >
                                {label}
                                {row.adjusted?.[i] && <sup>I</sup>}
                              </button>
                            ) : null}
                          </td>
                        );
                      })
                    )}
                    {visible.map(([key]) => {
                      const n = value(row, key);
                      return (
                        <td
                          key={key}
                          className={`ap-num ${row.pending && !["planned", "bankRun", "bankAdjust"].includes(key) ? "is-muted" : tone(key, n)}`}
                        >
                          {row.future && !["planned", "bankRun", "bankAdjust"].includes(key)
                            ? ""
                            : row.pending && !["planned", "bankRun", "bankAdjust"].includes(key)
                              ? "—"
                              : n
                                ? fmt(n)
                                : ""}
                        </td>
                      );
                    })}
                    {groups.ajuste && (
                      <>
                        <td className="ap-col-notes" title={row.notes}>
                          {row.justificationLabels || row.notes}
                        </td>
                        <td className="ap-col-actor">{row.actor}</td>
                      </>
                    )}
                    <td className="ap-col-actions">
                      {canManage && (
                        <button
                          type="button"
                          className="ap-edit justify-day"
                          aria-label={`Ajustes do dia ${row.date}`}
                          title="Ajustar o dia: ausência, folga, abono ou batidas"
                          onClick={() => onJustify(row)}
                        >
                          <Pencil size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr className="ap-expanded-row">
                      <td colSpan={4 + span + visible.length + (groups.ajuste ? 2 : 0)}>
                        <div
                          id={`day-detail-${row.date}`}
                          className={`ap-day-detail ${state.kind}`}
                        >
                          <div className="ap-day-detail-text">
                            <strong>
                              <state.Icon size={16} />
                              {new Date(row.date + "T12:00:00").toLocaleDateString(
                                "pt-BR",
                                { weekday: "long", day: "2-digit", month: "long" },
                              )}{" "}
                              · {state.label}
                            </strong>
                            <p>{explanation(row)}</p>
                            {row.notes && <p className="ap-day-notes">{row.notes}</p>}
                          </div>
                          <dl>
                            <div>
                              <dt>Jornada</dt>
                              <dd>{row.schedule}</dd>
                            </div>
                            <div>
                              <dt>Previstas</dt>
                              <dd>{fmt(row.planned)}</dd>
                            </div>
                            <div>
                              <dt>Trabalhadas</dt>
                              <dd>{row.pending ? "Pendente" : fmt(row.worked || 0)}</dd>
                            </div>
                            <div>
                              <dt>Intervalo</dt>
                              <dd>{row.pending ? "Pendente" : fmt(row.interval || 0)}</dd>
                            </div>
                            <div>
                              <dt>Abono</dt>
                              <dd>{fmt(row.abono || 0)}</dd>
                            </div>
                            {row.actor && (
                              <div>
                                <dt>Responsável</dt>
                                <dd>{row.actor}</dd>
                              </div>
                            )}
                          </dl>
                          {canManage && (
                            <div className="ap-detail-actions">
                              <button
                                className={row.pending ? "" : "secondary"}
                                type="button"
                                disabled={row.future}
                                onClick={() => onReview(row)}
                              >
                                <Clock3 size={15} />
                                Editar batidas
                              </button>
                              <button
                                type="button"
                                className="secondary justify-day"
                                onClick={() => onJustify(row)}
                              >
                                <Pencil size={15} />
                                Ausência, folga ou abono
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={4 + slots} scope="row">
                Total do período{pending ? " · parcial" : ""}
              </th>
              {visible.map(([key]) => {
                const n = total(key);
                return (
                  <td key={key} className={`ap-num ${tone(key, n)}`}>
                    {n ? fmt(n) : ""}
                  </td>
                );
              })}
              {groups.ajuste && <td colSpan={2} />}
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
