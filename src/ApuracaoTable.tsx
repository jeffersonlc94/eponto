import React, { useState } from "react";
const fmt = (n: any) =>
  n == null
    ? "—"
    : `${n < 0 ? "-" : ""}${String(Math.floor(Math.abs(n) / 60)).padStart(2, "0")}:${String(Math.abs(n) % 60).padStart(2, "0")}`;
const week = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const groupNames: any = {
  apuração: "Horas e presença",
  cálculo: "Saldos e cálculo",
  ajuste: "Histórico e ajustes",
};
const columns = [
  ["normal", "Total normais", "apuração"],
  ["worked", "Total trabalhado", "apuração"],
  ["abono", "Abono", "apuração"],
  ["interval", "Intervalo", "apuração"],
  ["night", "Total noturno", "apuração"],
  ["planned", "Horas previstas", "cálculo"],
  ["absence", "Dia falta", "apuração"],
  ["late", "Atraso entrada", "cálculo"],
  ["missing", "Falta e atraso", "cálculo"],
  ["extra", "Horas extras", "apuração"],
  ["bank", "Banco total", "cálculo"],
  ["balance", "Saldo", "cálculo"],
] as const;
export function ApuracaoTable({
  report,
  canManage,
  onReview,
  onJustify,
  onlyIssues = false,
}: any) {
  const [groups, setGroups] = useState<any>({
    apuração: true,
    cálculo: false,
    ajuste: false,
  });
  const pending = report.rows.some((r: any) => r.pending),
    slots = Math.max(6, ...report.rows.map((r: any) => r.times.length));
  const visible = columns.filter((c) => groups[c[2]]);
  const rows = onlyIssues
    ? report.rows.filter(
        (r: any) =>
          !r.future &&
          (r.pending ||
            r.absence ||
            r.missing > 0 ||
            r.late > 0 ||
            r.extra > 0),
      )
    : report.rows;
  return (
    <div className="apuracao ep-apuracao">
      <div className="period-overview">
        <div>
          <small>HORAS TRABALHADAS</small>
          <strong>
            {fmt(
              report.rows.reduce((n: number, r: any) => n + (r.worked || 0), 0),
            )}
          </strong>
          <span>
            {pending ? "Total parcial do período" : "Total do período"}
          </span>
        </div>
        <div>
          <small>DIAS COM MARCAÇÕES</small>
          <strong>
            {report.rows.filter((r: any) => r.times.length > 0).length}
          </strong>
          <span>Registros para conferência</span>
        </div>
        <div className={pending ? "overview-warning" : "overview-clear"}>
          <small>REVISÃO</small>
          <strong>{report.rows.filter((r: any) => r.pending).length}</strong>
          <span>
            {pending ? "Dias aguardando revisão" : "Nenhum dia pendente"}
          </span>
        </div>
      </div>
      {onlyIssues && (
        <p className="form-help">
          Exibindo {rows.length} dia(s) com ocorrências. Os resumos e totais
          consideram todo o período.
        </p>
      )}
      {onlyIssues && !rows.length && (
        <p className="banner" role="status">
          Nenhuma ocorrência encontrada para este funcionário no período.
        </p>
      )}
      <div className="apuracao-tools">
        <details className="column-menu">
          <summary>Exibir colunas</summary>
          <div>
            {Object.keys(groups).map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={groups[k]}
                  onChange={(e) =>
                    setGroups({ ...groups, [k]: e.target.checked })
                  }
                />
                {groupNames[k]}
              </label>
            ))}
          </div>
        </details>
        <span className="display-label">Mostrar</span>
        {Object.keys(groups).map((k) => (
          <label className="column-toggle" key={k}>
            {groupNames[k]}{" "}
            <input
              type="checkbox"
              checked={groups[k]}
              onChange={(e) => setGroups({ ...groups, [k]: e.target.checked })}
            />
          </label>
        ))}
        <span className="status-legend">
          Clique em um horário para revisar.
        </span>
      </div>
      {pending && (
        <div className="banner">
          Há dias pendentes. Os totais apresentados são parciais e não podem ser
          usados como fechamento definitivo.
        </div>
      )}
      <div className="table-wrap apuracao-scroll">
        <table>
          <thead>
            <tr>
              <th className="fixed-day">Dia</th>
              <th>Situação</th>
              <th className="planned-column">Jornada</th>
              {Array.from({ length: slots }, (_, i) => (
                <th key={i}>
                  {i % 2 ? "Saída" : "Entrada"} {Math.floor(i / 2) + 1}
                </th>
              ))}
              {visible.map((c) => (
                <th key={c[0]}>{c[1]}</th>
              ))}
              {groups.ajuste && (
                <>
                  <th>Observações</th>
                  <th>Responsável</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((r: any) => {
              const rest = r.holiday
                ? "Feriado"
                : r.rest
                  ? "Folga"
                  : r.future
                    ? "A realizar"
                    : r.absence
                      ? "Falta"
                      : "";
              return (
                <tr
                  key={r.date}
                  data-date={r.date}
                  className={
                    r.holiday ? "holiday-row" : r.rest ? "rest-row" : ""
                  }
                >
                  <td className="fixed-day">
                    <strong>
                      {r.date.slice(8, 10)}/{r.date.slice(5, 7)}
                    </strong>
                    <small>
                      {week[new Date(r.date + "T12:00:00Z").getUTCDay()]}
                    </small>
                  </td>
                  <td className="day-state">
                    <button
                      type="button"
                      className={
                        "state-button " +
                        (r.pending || r.absence
                          ? "bad"
                          : r.rest || r.future
                            ? "rest"
                            : r.extra
                              ? "extra"
                              : "ok")
                      }
                      title={
                        r.pending
                          ? "Revisar marcações"
                          : r.absence
                            ? "Falta identificada"
                            : r.notes || "Dia conferido"
                      }
                      disabled={!canManage || r.future}
                      onClick={() => onReview(r)}
                    >
                      <i />{" "}
                      {r.pending
                        ? "Revisar"
                        : r.abono && !r.missing
                          ? "Abonado"
                          : r.absence
                            ? "Falta"
                            : r.holiday
                              ? "Feriado"
                              : r.rest
                                ? "Folga"
                                : r.future
                                  ? "Previsto"
                                  : r.extra
                                    ? "Com extras"
                                    : "Conferido"}
                    </button>
                    {r.justificationLabels && (
                      <span className="justification-label">
                        {r.justificationLabels}
                      </span>
                    )}
                    {canManage && (
                      <button
                        className="link justify-day"
                        type="button"
                        onClick={() => onJustify(r)}
                        aria-label={`Ajustes do dia ${r.date}`}
                      >
                        Ajustes do dia
                      </button>
                    )}
                  </td>
                  <td className="planned-column">
                    {r.expectedTimes
                      ?.reduce((arr: string[], t: string, i: number) => {
                        if (i % 2) arr.push(r.expectedTimes[i - 1] + "–" + t);
                        return arr;
                      }, [])
                      .map((t: string) => <div key={t}>{t}</div>) || rest}
                  </td>
                  {Array.from({ length: slots }, (_, i) => (
                    <td
                      key={i}
                      className={
                        (r.adjusted?.[i] ? "adjusted-cell " : "") +
                        (!r.times[i] &&
                        rest === "Falta" &&
                        i < (r.expectedTimes?.length || 0)
                          ? "missing-cell"
                          : "")
                      }
                    >
                      <button
                        className="punch-cell"
                        type="button"
                        disabled={
                          !canManage || r.future || (!!rest && rest !== "Falta")
                        }
                        onClick={() => onReview(r, i)}
                        title={
                          r.adjusted?.[i]
                            ? "Marcação incluída em revisão"
                            : canManage
                              ? "Clique para revisar a marcação"
                              : ""
                        }
                      >
                        {r.times[i] ||
                          (r.holiday || r.rest
                            ? rest
                            : (r.future || r.absence || r.pending) &&
                                i < (r.expectedTimes?.length || 0)
                              ? rest || "Falta"
                              : "")}
                        {r.adjusted?.[i] && <sup> I</sup>}
                      </button>
                    </td>
                  ))}
                  {visible.map(([key]) => (
                    <td key={key} className="calculation-cell">
                      {key === "absence"
                        ? r.absence && !r.future
                          ? 1
                          : ""
                        : r.pending
                          ? "—"
                          : r.future
                            ? ""
                            : r[key]
                              ? fmt(r[key])
                              : ""}
                    </td>
                  ))}
                  {groups.ajuste && (
                    <>
                      <td className="notes-cell">{r.notes}</td>
                      <td>{r.actor}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3}>Total {pending ? "parcial" : ""}</th>
              <td colSpan={slots} />
              {visible.map(([key]) => (
                <th key={key}>
                  {key === "absence"
                    ? report.rows.filter((r: any) => r.absence && !r.future)
                        .length
                    : fmt(
                        report.rows.reduce(
                          (n: number, r: any) => n + (r[key] || 0),
                          0,
                        ),
                      )}
                  {pending && key !== "planned" && <small>*</small>}
                </th>
              ))}
              {groups.ajuste && <td colSpan={2} />}
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="apuracao-caption">
        <span>
          Horários em HH:MM • Marcações com destaque verde foram incluídas em
          revisão (I).
        </span>
        {pending && (
          <span>* Valores parciais: existem dias sem apuração conclusiva.</span>
        )}
      </div>
    </div>
  );
}
