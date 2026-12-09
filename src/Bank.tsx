import React, { useEffect, useState } from "react";
import {
  Search,
  CalendarDays,
  Plus,
  Minus,
  RotateCcw,
  FileText,
  X,
  TrendingUp,
  TrendingDown,
  Users,
  TriangleAlert,
  Ban,
  Check,
  Wallet,
  Settings2,
  Printer,
} from "lucide-react";
import "./bank.css";

const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = () => localDate(new Date());
const br = (date?: string) => (date ? date.split("-").reverse().join("/") : "—");
export const signed = (n: any) => {
  if (n == null) return "—";
  const abs = Math.abs(n);
  const text = `${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
  return n > 0 ? `+${text}` : n < 0 ? `−${text}` : "00:00";
};
const parseHours = (text: string) => {
  const m = text.trim().match(/^(\d{1,4})(?:[:hH](\d{1,2}))?$/);
  if (!m) return NaN;
  const minutes = Number(m[2] || 0);
  return minutes > 59 ? NaN : Number(m[1]) * 60 + minutes;
};
const tone = (n: number) => (n > 0 ? "pos" : n < 0 ? "neg" : "");
const reasons = [
  "Pagamento de horas extras",
  "Folga compensatória",
  "Desconto em folha",
  "Ajuste de saldo inicial",
  "Acordo de compensação",
  "Fechamento do banco",
  "Correção de lançamento",
];
const kinds: any = {
  credit: ["Acrescentar horas", Plus],
  debit: ["Diminuir horas", Minus],
  reset: ["Zerar saldo", RotateCcw],
};
const initials = (name: string) =>
  name
    .split(" ")
    .filter((n) => /^[A-Za-zÀ-ÿ]/.test(n))
    .slice(0, 2)
    .map((n) => n[0])
    .join("");

function Avatar({ employee }: any) {
  return (
    <span className="bnk-avatar">
      {employee?.photo ? (
        <img src={employee.photo} alt="" />
      ) : (
        initials(employee?.name || "?")
      )}
    </span>
  );
}

function EntryDialog({ employee, balance, date, busy, error, onClose, onSave }: any) {
  const [kind, setKind] = useState("credit");
  const [day, setDay] = useState(date);
  const [hours, setHours] = useState("");
  const [reason, setReason] = useState("");
  const [other, setOther] = useState("");
  const [notes, setNotes] = useState("");
  const minutes = parseHours(hours);
  const finalReason = reason === "Outro" ? other.trim() : reason;
  const after =
    balance == null
      ? null
      : kind === "reset"
        ? 0
        : Number.isFinite(minutes)
          ? balance + (kind === "debit" ? -minutes : minutes)
          : null;
  const valid =
    !!day &&
    !!finalReason &&
    (kind === "reset" || (Number.isFinite(minutes) && minutes > 0));
  return (
    <div
      className="overlay"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form
        className="bnk-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bnk-dialog-title"
        onKeyDown={(e) => e.key === "Escape" && !busy && onClose()}
        onSubmit={(e) => {
          e.preventDefault();
          if (valid)
            onSave({
              employeeId: employee.id,
              date: day,
              kind,
              minutes: kind === "reset" ? undefined : minutes,
              reason: finalReason,
              notes,
            });
        }}
      >
        <header>
          <div className="bnk-dialog-person">
            <Avatar employee={employee} />
            <div>
              <h2 id="bnk-dialog-title">Lançamento no banco de horas</h2>
              <p>{employee.name}</p>
            </div>
          </div>
          <button
            type="button"
            className="icon"
            aria-label="Fechar"
            disabled={busy}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>
        <div className="bnk-dialog-body">
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <div className="bnk-kinds" role="radiogroup" aria-label="Tipo de lançamento">
            {Object.entries(kinds).map(([value, [text, Icon]]: any) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={kind === value}
                className={value}
                onClick={() => setKind(value)}
              >
                <Icon size={16} />
                {text}
              </button>
            ))}
          </div>
          <div className="bnk-fields">
            <label>
              Data
              <input
                type="date"
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            </label>
            {kind !== "reset" && (
              <label>
                Horas
                <input
                  autoFocus
                  inputMode="numeric"
                  placeholder="Ex.: 12:30"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                />
              </label>
            )}
            <label className="bnk-wide">
              Motivo
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="">Selecionar motivo</option>
                {reasons.map((r) => (
                  <option key={r}>{r}</option>
                ))}
                <option>Outro</option>
              </select>
            </label>
            {reason === "Outro" && (
              <label className="bnk-wide">
                Descreva o motivo
                <input
                  value={other}
                  maxLength={120}
                  onChange={(e) => setOther(e.target.value)}
                />
              </label>
            )}
            <label className="bnk-wide">
              Observação
              <textarea
                rows={2}
                value={notes}
                placeholder="Ex.: pago na folha de dezembro."
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
          </div>
          <div className="bnk-preview">
            <div>
              <span>Saldo atual</span>
              <strong className={tone(balance || 0)}>{signed(balance)}</strong>
            </div>
            <span className="bnk-arrow">→</span>
            <div>
              <span>Depois do lançamento</span>
              <strong className={tone(after || 0)}>{signed(after)}</strong>
            </div>
          </div>
          <p className="bnk-hint">
            {kind === "reset"
              ? "Zerar gera um lançamento com o valor exato do saldo na data escolhida, para ele ficar em 00:00."
              : "O saldo atual mostrado é o da data consultada na lista. Lançamentos em outra data contam a partir dela."}{" "}
            O lançamento fica registrado com seu nome e pode ser cancelado depois.
          </p>
        </div>
        <footer>
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button disabled={busy || !valid}>
            <Check size={16} /> {busy ? "Salvando…" : "Lançar"}
          </button>
        </footer>
      </form>
    </div>
  );
}

function BankSettings({ company, busy, enabling, onSave, onClose }: any) {
  const [rule, setRule] = useState(company.compensateDelays ? "balance" : "extras");
  const [start, setStart] = useState(company.bankStart || "");
  return (
    <form
      className="bnk-settings"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          ...company,
          bankEnabled: true,
          compensateDelays: rule === "balance",
          bankStart: start,
        });
      }}
    >
      <h4>
        <Settings2 size={16} /> {enabling ? "Habilitar o banco de horas" : "Regras do banco de horas"}
      </h4>
      <div className="bnk-rules" role="radiogroup" aria-label="Regra do banco">
        {[
          ["balance", "Saldo com compensação", "Horas extras somam e atrasos, saídas antecipadas e faltas descontam do banco."],
          ["extras", "Somente horas extras", "Apenas as horas extras entram no banco; atrasos e faltas não descontam."],
        ].map(([value, title, text]) => (
          <label key={value} className={rule === value ? "is-on" : ""}>
            <input
              type="radio"
              name="bankRule"
              checked={rule === value}
              onChange={() => setRule(value)}
            />
            <span>
              <b>{title}</b>
              <small>{text}</small>
            </span>
          </label>
        ))}
      </div>
      <label className="bnk-start">
        Início do banco de horas
        <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        <small>
          Data a partir da qual o saldo acumula. Em branco, conta desde a
          primeira batida importada de cada funcionário.
        </small>
      </label>
      <footer>
        {onClose && (
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
        )}
        <button disabled={busy}>
          <Check size={16} /> {enabling ? "Habilitar banco de horas" : "Salvar regras"}
        </button>
      </footer>
    </form>
  );
}

function CancelDialog({ entry, busy, onClose, onConfirm }: any) {
  const [reason, setReason] = useState("");
  return (
    <div
      className="overlay"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form
        className="bnk-dialog small"
        role="dialog"
        aria-modal="true"
        onSubmit={(e) => {
          e.preventDefault();
          if (reason.trim()) onConfirm(reason.trim());
        }}
      >
        <header>
          <h2>Cancelar lançamento?</h2>
          <button type="button" className="icon" aria-label="Fechar" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="bnk-dialog-body">
          <p className="bnk-hint">
            {br(entry.date)} · {entry.reason} ·{" "}
            <b className={tone(entry.minutes)}>{signed(entry.minutes)}</b>. O
            lançamento continua no histórico, marcado como cancelado.
          </p>
          <label className="bnk-wide">
            Motivo do cancelamento
            <input
              autoFocus
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        </div>
        <footer>
          <button type="button" className="secondary" onClick={onClose}>
            Voltar
          </button>
          <button className="danger" disabled={busy || !reason.trim()}>
            Cancelar lançamento
          </button>
        </footer>
      </form>
    </div>
  );
}

function Statement({ employee, state, date, canManage, call, onClose, onEntry, onCancel, onPrint }: any) {
  const [from, setFrom] = useState(date.slice(0, 8) + "01");
  const [to, setTo] = useState(date);
  const [onlyMoves, setOnlyMoves] = useState(true);
  const [data, setData] = useState<any>(null);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let alive = true;
    setProblem("");
    call("report", { employeeId: employee.id, from, to })
      .then((r: any) => alive && setData(r))
      .catch((e: any) => alive && setProblem(e.message));
    return () => {
      alive = false;
    };
  }, [employee.id, from, to, state]);
  const entries = (state.bankEntries || []).filter(
    (e: any) => e.employeeId === employee.id,
  );
  const rows = (data?.rows || []).filter(
    (r: any) => !onlyMoves || r.bank || r.bankAdjust,
  );
  return (
    <section className="bnk-statement">
      <header>
        <div className="bnk-person">
          <Avatar employee={employee} />
          <div>
            <h3>Extrato · {employee.name}</h3>
            <p>{employee.department || "Sem departamento"}</p>
          </div>
        </div>
        <div className="bnk-statement-tools">
          <input type="date" aria-label="De" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          <span>até</span>
          <input type="date" aria-label="Até" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          <button
            type="button"
            className="secondary"
            onClick={() =>
              onPrint(
                { kind: "statement", employeeId: employee.id, from, to, onlyMoves },
                `Extrato do banco · ${employee.name}`,
              )
            }
          >
            <Printer size={15} /> Imprimir extrato
          </button>
          {canManage && (
            <button type="button" onClick={onEntry}>
              <Plus size={15} /> Lançar
            </button>
          )}
          <button type="button" className="icon" aria-label="Fechar extrato" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </header>
      {problem && <div className="error">{problem}</div>}
      {data && (
        <>
          <div className="bnk-balances">
            <div>
              <span>Saldo anterior ({br(from)})</span>
              <strong className={tone(data.bankOpening)}>{signed(data.bankOpening)}</strong>
            </div>
            <div>
              <span>Movimento do período</span>
              <strong className={tone(data.bankClosing - data.bankOpening)}>
                {signed(data.bankClosing - data.bankOpening)}
              </strong>
            </div>
            <div>
              <span>Saldo em {br(to)}</span>
              <strong className={tone(data.bankClosing)}>{signed(data.bankClosing)}</strong>
            </div>
          </div>
          <label className="bnk-only">
            <input type="checkbox" checked={onlyMoves} onChange={(e) => setOnlyMoves(e.target.checked)} />
            Somente dias com movimento
          </label>
          <div className="table-wrap">
            <table className="bnk-table">
              <thead>
                <tr>
                  <th>Dia</th>
                  <th className="num">Trabalhadas</th>
                  <th className="num">Banco no dia</th>
                  <th>Lançamentos</th>
                  <th className="num">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r: any) => (
                  <tr key={r.date} className={r.pending ? "is-pending" : ""}>
                    <td>
                      <b>{br(r.date)}</b>{" "}
                      <small>
                        {new Date(r.date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short" })}
                      </small>
                      {r.pending && <em> · batidas a conferir</em>}
                    </td>
                    <td className="num">{r.worked ? signed(r.worked).replace("+", "") : "—"}</td>
                    <td className={`num ${tone(r.bank || 0)}`}>{r.bank ? signed(r.bank) : "—"}</td>
                    <td>
                      {(r.bankEntries || []).map((e: any, i: number) => (
                        <span key={i} className={`bnk-chip ${tone(e.minutes)}`}>
                          {signed(e.minutes)} · {e.reason}
                        </span>
                      ))}
                    </td>
                    <td className={`num bnk-run ${tone(r.bankBalance)}`}>{signed(r.bankBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && <p className="bnk-empty">Nenhum movimento no período.</p>}
          </div>
        </>
      )}
      <h4>Lançamentos manuais</h4>
      {entries.length ? (
        <ul className="bnk-entries">
          {entries.map((e: any) => (
            <li key={e.id} className={e.canceled ? "is-canceled" : ""}>
              <span className={`bnk-entry-value ${tone(e.minutes)}`}>{signed(e.minutes)}</span>
              <span>
                <b>{e.reason}</b>
                <small>
                  {br(e.date)} · {kinds[e.kind]?.[0]} · {e.actor}
                  {e.notes ? ` · ${e.notes}` : ""}
                  {e.canceled ? ` · Cancelado por ${e.canceledBy}: ${e.cancelReason}` : ""}
                </small>
              </span>
              {canManage && !e.canceled && (
                <button type="button" className="link" onClick={() => onCancel(e)}>
                  <Ban size={14} /> Cancelar
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="bnk-empty">Nenhum lançamento manual para este funcionário.</p>
      )}
    </section>
  );
}

export function BankPage({ state, employees, canManage, admin, busy, error, call, act, onPrint }: any) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const saveSettings = (company: any) =>
    act(async () => {
      await call("save", { type: "company", data: company });
      setSettingsOpen(false);
    }, company.bankEnabled && state.company.bankEnabled ? "Regras do banco atualizadas." : "Banco de horas habilitado.");
  const lastImported = state.records.reduce(
    (m: string, r: any) => (r.date > m && r.date <= today() ? r.date : m),
    "",
  );
  const [date, setDate] = useState(lastImported || today());
  const [summary, setSummary] = useState<any>(null);
  const [problem, setProblem] = useState("");
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [filter, setFilter] = useState("");
  const [entryFor, setEntryFor] = useState<any>(null);
  const [statementFor, setStatementFor] = useState<any>(null);
  const [canceling, setCanceling] = useState<any>(null);
  useEffect(() => {
    let alive = true;
    setProblem("");
    call("bankSummary", { date })
      .then((r: any) => alive && setSummary(r))
      .catch((e: any) => alive && setProblem(e.message));
    return () => {
      alive = false;
    };
  }, [date, state]);
  if (summary && !summary.enabled)
    return (
      <section className="panel bnk">
        <div className="bnk-off">
          <Wallet size={30} />
          <strong>Banco de horas desabilitado</strong>
          <p>
            {admin
              ? "Escolha a regra e, se quiser, a data de início. Depois de habilitar, a página mostra o saldo de cada funcionário."
              : "Peça a um administrador para habilitar o banco de horas."}
          </p>
        </div>
        {admin && <BankSettings company={state.company} busy={busy} enabling onSave={saveSettings} />}
      </section>
    );
  const byId = new Map(employees.map((e: any) => [e.id, e]));
  const rows = (summary?.rows || [])
    .map((r: any) => ({ ...r, employee: byId.get(r.employeeId) }))
    .filter((r: any) => r.employee);
  const visible = rows
    .filter(
      (r: any) =>
        (!department || r.employee.department === department) &&
        (!filter ||
          (filter === "pos" ? r.balance > 0 : filter === "neg" ? r.balance < 0 : r.balance === 0)) &&
        `${r.employee.name} ${r.employee.registration || ""}`
          .toLocaleLowerCase("pt-BR")
          .includes(query.toLocaleLowerCase("pt-BR")),
    )
    .sort((a: any, b: any) => a.employee.name.localeCompare(b.employee.name, "pt-BR"));
  const positive = rows.filter((r: any) => r.balance > 0);
  const negative = rows.filter((r: any) => r.balance < 0);
  const sum = (list: any[]) => list.reduce((n, r) => n + r.balance, 0);
  const max = Math.max(1, ...rows.map((r: any) => Math.abs(r.balance)));
  const balanceOf = (id: string) => rows.find((r: any) => r.employeeId === id)?.balance ?? null;
  return (
    <section className="panel bnk">
      <div className="bnk-head">
        <div>
          <h3>Saldos do banco de horas</h3>
          <p>
            {state.company.compensateDelays
              ? "Regra: extras somam e atrasos/faltas descontam (saldo com compensação)."
              : "Regra: somente horas extras somam ao banco."}{" "}
            Saldo acumulado desde o início do banco de cada funcionário.
            {lastImported && date > lastImported &&
              " Atenção: dias depois da última importação ainda não têm batidas e contam como falta."}
          </p>
        </div>
        {admin && (
          <button
            type="button"
            className="secondary bnk-rules-btn"
            onClick={() => setSettingsOpen(!settingsOpen)}
          >
            <Settings2 size={15} /> Regras
          </button>
        )}
        <label className="bnk-date">
          <CalendarDays size={15} />
          Saldo em
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          {lastImported && date !== lastImported && (
            <button type="button" className="link" onClick={() => setDate(lastImported)}>
              última importação ({br(lastImported)})
            </button>
          )}
        </label>
      </div>
      {settingsOpen && (
        <BankSettings
          company={state.company}
          busy={busy}
          onSave={saveSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      <dl className="bnk-stats">
        <div className="pos">
          <TrendingUp size={18} />
          <dt>Saldo positivo</dt>
          <dd>{signed(sum(positive))}</dd>
          <small>{positive.length} funcionário(s)</small>
        </div>
        <div className="neg">
          <TrendingDown size={18} />
          <dt>Saldo negativo</dt>
          <dd>{signed(sum(negative))}</dd>
          <small>{negative.length} funcionário(s)</small>
        </div>
        <div>
          <Users size={18} />
          <dt>Saldo geral</dt>
          <dd className={tone(sum(rows))}>{signed(sum(rows))}</dd>
          <small>{rows.length} funcionário(s)</small>
        </div>
        <div className={rows.some((r: any) => r.pending) ? "warn" : ""}>
          <TriangleAlert size={18} />
          <dt>Saldos parciais</dt>
          <dd>{rows.filter((r: any) => r.pending).length}</dd>
          <small>com batidas a conferir</small>
        </div>
      </dl>
      <div className="bnk-tools">
        <label className="bnk-search">
          <Search size={15} />
          <input
            placeholder="Buscar funcionário"
            aria-label="Buscar funcionário"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select aria-label="Departamento" value={department} onChange={(e) => setDepartment(e.target.value)}>
          <option value="">Todos os departamentos</option>
          {[...new Set(employees.map((e: any) => e.department).filter(Boolean))].sort().map((d: any) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <button
          type="button"
          className="secondary bnk-print"
          disabled={!visible.length}
          onClick={() =>
            onPrint(
              {
                kind: "list",
                date,
                ids: visible.map((r: any) => r.employeeId),
                filterLabel: [
                  department ? `Departamento: ${department}` : "Todos os departamentos",
                  filter === "pos"
                    ? "somente saldos positivos"
                    : filter === "neg"
                      ? "somente saldos negativos"
                      : filter === "zero"
                        ? "somente saldos zerados"
                        : "",
                  query ? `busca "${query}"` : "",
                ]
                  .filter(Boolean)
                  .join(" · "),
              },
              "Saldos do banco de horas",
            )
          }
        >
          <Printer size={15} /> Imprimir lista ({visible.length})
        </button>
        <div className="bnk-chips" role="group" aria-label="Saldo">
          {[
            ["", "Todos"],
            ["pos", "Positivos"],
            ["neg", "Negativos"],
            ["zero", "Zerados"],
          ].map(([v, text]) => (
            <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)}>
              {text}
            </button>
          ))}
        </div>
      </div>
      {problem && <div className="error">{problem}</div>}
      <div className="table-wrap">
        <table className="bnk-table">
          <thead>
            <tr>
              <th>Funcionário</th>
              <th className="num">Saldo</th>
              <th className="bnk-bar-col">
                <span className="sr-only">Proporção</span>
              </th>
              <th>Início do banco</th>
              <th>Último lançamento</th>
              <th>
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {!summary && (
              <tr>
                <td colSpan={6} className="bnk-empty">
                  Calculando saldos…
                </td>
              </tr>
            )}
            {visible.map((r: any) => (
              <tr key={r.employeeId} className={statementFor?.id === r.employeeId ? "is-open" : ""}>
                <td>
                  <span className="bnk-person">
                    <Avatar employee={r.employee} />
                    <span>
                      <strong>{r.employee.name}</strong>
                      <small>{r.employee.department || "Sem departamento"}</small>
                    </span>
                  </span>
                </td>
                <td className={`num bnk-balance ${tone(r.balance)}`}>
                  {signed(r.balance)}
                  {r.pending > 0 && (
                    <small title="Há dias com batidas a conferir: o saldo pode mudar">
                      parcial · {r.pending} dia(s)
                    </small>
                  )}
                </td>
                <td className="bnk-bar-col">
                  <span className="bnk-bar">
                    <i
                      className={tone(r.balance)}
                      style={{ width: `${(Math.abs(r.balance) / max) * 50}%` }}
                    />
                  </span>
                </td>
                <td className="bnk-muted">{r.start ? br(r.start) : "Sem batidas"}</td>
                <td className="bnk-muted">
                  {r.lastEntry ? (
                    <>
                      <b className={tone(r.lastEntry.minutes)}>{signed(r.lastEntry.minutes)}</b>{" "}
                      {r.lastEntry.reason}
                      <small>{br(r.lastEntry.date)}</small>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="bnk-actions">
                  <button type="button" className="secondary" onClick={() => setStatementFor(r.employee)}>
                    <FileText size={14} /> Extrato
                  </button>
                  {canManage && (
                    <button type="button" onClick={() => setEntryFor(r.employee)}>
                      <Plus size={14} /> Lançar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {summary && !visible.length && <p className="bnk-empty">Nenhum funcionário com esse filtro.</p>}
      </div>
      {statementFor && (
        <Statement
          key={statementFor.id}
          employee={statementFor}
          state={state}
          date={date}
          canManage={canManage}
          call={call}
          onClose={() => setStatementFor(null)}
          onEntry={() => setEntryFor(statementFor)}
          onCancel={(e: any) => setCanceling(e)}
          onPrint={onPrint}
        />
      )}
      {entryFor && (
        <EntryDialog
          employee={entryFor}
          balance={balanceOf(entryFor.id)}
          date={date}
          busy={busy}
          error={error}
          onClose={() => setEntryFor(null)}
          onSave={(data: any) =>
            act(async () => {
              await call("bankEntry", data);
              setEntryFor(null);
            }, "Lançamento registrado no banco de horas.")
          }
        />
      )}
      {canceling && (
        <CancelDialog
          entry={canceling}
          busy={busy}
          onClose={() => setCanceling(null)}
          onConfirm={(reason: string) =>
            act(async () => {
              await call("cancelBankEntry", { id: canceling.id, reason });
              setCanceling(null);
            }, "Lançamento cancelado.")
          }
        />
      )}
    </section>
  );
}
