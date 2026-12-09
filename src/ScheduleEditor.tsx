import React, { useState } from "react";
import {
  CalendarDays,
  Clock3,
  X,
  Eraser,
  Copy,
  Plus,
  Minus,
  TriangleAlert,
  CircleCheck,
  ShieldCheck,
  Info,
  Wand2,
  Repeat,
  Users,
  CalendarCheck,
} from "lucide-react";
import "./schedules.css";

const dayNames = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];
const dayShort = ["D", "S", "T", "Q", "Q", "S", "S"];
export const toMin = (s: string) =>
  s ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : 0;
export const hh = (n: number) =>
  `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
const timeline = (times: string[]) => {
  let prev = 0,
    offset = 0;
  return times.filter(Boolean).map((t) => {
    let v = toMin(t) + offset;
    if (v < prev) {
      offset += 1440;
      v += 1440;
    }
    prev = v;
    return v;
  });
};
export const dayTotal = (times: string[]) => {
  const list = timeline(times);
  return list.reduce((n, v, i) => (i % 2 ? n + v - list[i - 1] : n), 0);
};
const row = (day: number, times: string[] = [], extra: any = {}) => ({
  day,
  times,
  freeLunch: false,
  compensated: times.length > 0,
  neutral: false,
  ...extra,
});
const weekly = (byDay: Record<number, string[]>) =>
  Array.from({ length: 7 }, (_, day) =>
    row(day, byDay[day] || [], {
      freeLunch: !!byDay[day],
      dsr: day === 0 && !byDay[0],
    }),
  );
const weeklyTemplates: any = {
  "44h": {
    label: "Comercial 44h (seg–sex + sábado manhã)",
    week: weekly({
      1: ["08:00", "12:00", "14:00", "18:00"],
      2: ["08:00", "12:00", "14:00", "18:00"],
      3: ["08:00", "12:00", "14:00", "18:00"],
      4: ["08:00", "12:00", "14:00", "18:00"],
      5: ["08:00", "12:00", "14:00", "18:00"],
      6: ["08:00", "12:00"],
    }),
  },
  "40h": {
    label: "Comercial 40h (seg–sex)",
    week: weekly(
      Object.fromEntries(
        [1, 2, 3, 4, 5].map((d) => [d, ["08:00", "12:00", "13:00", "17:00"]]),
      ),
    ),
  },
  "6x1": {
    label: "6×1 — 7h20 (seg–sáb)",
    week: weekly(
      Object.fromEntries(
        [1, 2, 3, 4, 5, 6].map((d) => [
          d,
          ["08:00", "12:00", "13:00", "16:20"],
        ]),
      ),
    ),
  },
  "4h": {
    label: "Meio período 4h (seg–sex)",
    week: weekly(
      Object.fromEntries([1, 2, 3, 4, 5].map((d) => [d, ["08:00", "12:00"]])),
    ),
  },
};
const cycleTemplates: any = {
  "12x36": {
    label: "12×36 diurna (07:00–19:00)",
    cycle: [row(0, ["07:00", "19:00"]), row(1)],
  },
  "12x36n": {
    label: "12×36 noturna (19:00–07:00)",
    cycle: [
      row(0, ["19:00", "07:00"], { overnight: true, turnEnd: "12:00" }),
      row(1),
    ],
  },
  "4x2": {
    label: "4×2 — 8h (4 dias de trabalho, 2 de folga)",
    cycle: [0, 1, 2, 3, 4, 5].map((d) =>
      row(d, d < 4 ? ["07:00", "11:00", "12:00", "16:00"] : []),
    ),
  },
};
const flags = [
  [
    "freeLunch",
    "Intervalo flexível",
    "O intervalo pode ser deslocado, mantendo a duração prevista. Desmarcado, os horários do intervalo são comparados com a jornada.",
  ],
  [
    "compensated",
    "Compensa no dia",
    "Compara o total do dia com a carga prevista e compensa entradas e saídas no próprio dia. Desmarcada, atrasos e extras ficam separados.",
  ],
  [
    "neutral",
    "Dia opcional",
    "Sem marcações, o dia vira folga. Com marcações, aplica-se o horário cadastrado.",
  ],
];

const dsrHelp =
  "Descanso semanal remunerado. Marque o dia de folga semanal (normalmente o domingo). Uma falta sem justificativa nos seis dias anteriores indica DSR perdido na apuração.";
const nightHelp =
  "Quando o turno vira a noite e termina na madrugada do dia seguinte, informe até que horário as batidas do dia seguinte pertencem ao dia anterior. Ex.: entrada 18:00 e saída 07:00 com virada até 12:00.";
const crossesMidnight = (times: string[]) =>
  (timeline(times).at(-1) || 0) >= 1440;

function DayBar({ times }: { times: string[] }) {
  const list = timeline(times);
  const spans = [];
  for (let i = 0; i + 1 < list.length; i += 2) {
    const start = list[i],
      end = list[i + 1];
    if (start < 1440)
      spans.push([start, Math.min(end, 1440)]);
    if (end > 1440) spans.push([Math.max(start, 1440) - 1440, end - 1440]);
  }
  return (
    <div className="sch-bar" aria-hidden="true">
      {[6, 12, 18].map((h) => (
        <i key={h} style={{ left: `${(h / 24) * 100}%` }} />
      ))}
      {spans.map(([a, b], i) => (
        <span
          key={i}
          style={{
            left: `${(a / 1440) * 100}%`,
            width: `${(Math.max(b - a, 0) / 1440) * 100}%`,
          }}
        />
      ))}
    </div>
  );
}

export function ScheduleEditor({
  initial,
  onClose,
  onSave,
  busy,
  linked,
  error,
  employees = [],
  assignments = [],
}: any) {
  const fresh = !initial?.id;
  const [draft, setDraft] = useState<any>(() => ({
    ...initial,
    name: initial?.name || "",
    kind: initial?.kind || "Semanal",
    cycleStart: initial?.cycleStart || new Date().toLocaleDateString("sv-SE"),
    cycle: initial?.cycle || cycleTemplates["12x36"].cycle,
    active: initial?.active !== false,
    toleranceMode: initial?.toleranceMode || (fresh ? "perPunch" : "category"),
    tolerancePerPunch: initial?.tolerancePerPunch ?? 5,
    toleranceDaily: initial?.toleranceDaily ?? 10,
    tolerance: initial?.tolerance ?? 0,
    week:
      initial?.week ||
      (initial?.start
        ? Array.from({ length: 7 }, (_, day) =>
            row(
              day,
              (initial.days || []).includes(day)
                ? [
                    initial.start,
                    initial.breakStart,
                    initial.breakEnd,
                    initial.end,
                  ].filter(Boolean)
                : [],
              {
                freeLunch: !!initial.freeLunch,
                compensated: !!initial.compensated,
                neutral: !!initial.neutral,
              },
            ),
          )
        : weeklyTemplates["44h"].week),
  }));
  const [localError, setLocalError] = useState("");
  const today = new Date().toLocaleDateString("sv-SE");
  const members = fresh
    ? []
    : employees
        .map((e: any) => {
          const own = assignments
            .filter((a: any) => a.employeeId === e.id)
            .sort((a: any, b: any) => b.effective.localeCompare(a.effective));
          const current = own.find((a: any) => a.effective <= today);
          const mine = own.filter((a: any) => a.scheduleId === initial.id);
          const status =
            current?.scheduleId === initial.id ||
            (!own.length && e.scheduleId === initial.id)
              ? "Vigente"
              : mine.some((a: any) => a.effective > today)
                ? "Agendado"
                : mine.length
                  ? "Encerrado"
                  : "";
          const since = (current?.scheduleId === initial.id ? current : mine[0])
            ?.effective;
          return status && { ...e, status, since };
        })
        .filter(Boolean)
        .sort(
          (a: any, b: any) =>
            ["Vigente", "Agendado", "Encerrado"].indexOf(a.status) -
              ["Vigente", "Agendado", "Encerrado"].indexOf(b.status) ||
            a.name.localeCompare(b.name, "pt-BR"),
        );
  const [template, setTemplate] = useState("");
  const [tab, setTab] = useState("horarios");
  const cyclic = draft.kind === "Cíclica";
  const rows = cyclic ? draft.cycle : draft.week;
  const key = cyclic ? "cycle" : "week";
  const [third, setThird] = useState(() =>
    [...(initial?.week || []), ...(initial?.cycle || [])].some(
      (r: any) => r.times?.[4] || r.times?.[5],
    ),
  );
  const slots = third ? 6 : 4;
  const set = (name: string, value: any) =>
    setDraft((s: any) => ({ ...s, [name]: value }));
  const label = (day: number) => (cyclic ? `Dia ${day + 1}` : dayNames[day]);
  const change = (day: number, name: string, value: any) =>
    setDraft((s: any) => ({
      ...s,
      [key]: s[key].map((r: any) => {
        if (r.day !== day) return r;
        const next = { ...r, [name]: value };
        if (name === "times") {
          if (crossesMidnight(value) && !r.overnight) {
            next.overnight = true;
            next.turnEnd = r.turnEnd || "12:00";
          }
          if (value.some(Boolean)) next.dsr = false;
        }
        if (name === "overnight" && value && !r.turnEnd) next.turnEnd = "12:00";
        return next;
      }),
    }));
  const copyToWorkdays = (source: any) =>
    setDraft((s: any) => ({
      ...s,
      week: s.week.map((r: any) =>
        r.day >= 1 && r.day <= 5 && r.day !== source.day
          ? { ...source, day: r.day, times: [...source.times] }
          : r,
      ),
    }));
  const applyTemplate = (id: string) => {
    setTemplate(id);
    if (!id) return;
    if (cyclic) set("cycle", cycleTemplates[id].cycle);
    else set("week", weeklyTemplates[id].week);
    setThird(false);
  };
  const order = cyclic
    ? rows.map((r: any) => r.day)
    : [1, 2, 3, 4, 5, 6, 0];
  const periodTotal = rows.reduce(
    (n: number, r: any) => n + dayTotal(r.times),
    0,
  );
  const workRows = rows.filter((r: any) => r.times.some(Boolean));
  const weeklyLoad = cyclic
    ? Math.round((periodTotal / rows.length) * 7)
    : periodTotal;
  const issues: string[] = [];
  rows.forEach((r: any) => {
    const t = r.times;
    const last = t.findLastIndex((v: string) => !!v);
    if (t.slice(0, last + 1).some((v: string) => !v))
      issues.push(`${label(r.day)}: há horário intermediário vazio.`);
    else if (t.filter(Boolean).length % 2)
      issues.push(`${label(r.day)}: falta a saída do último período.`);
    const total = dayTotal(t);
    const list = timeline(t);
    if (total > 360 && list.length === 2 && !cyclic)
      issues.push(`${label(r.day)}: mais de 6h sem intervalo.`);
    if (total > 360 && list.length >= 4 && list[2] - list[1] < 60)
      issues.push(`${label(r.day)}: intervalo menor que 1h.`);
    if (!cyclic && total > 600)
      issues.push(`${label(r.day)}: jornada acima de 10h.`);
    if (crossesMidnight(t) && !r.overnight)
      issues.push(
        `${label(r.day)}: o turno passa da meia-noite; marque a virada noturna.`,
      );
    if (r.overnight && !r.turnEnd)
      issues.push(`${label(r.day)}: informe até que horário vai a virada.`);
    if (r.overnight && r.turnEnd) {
      const nextRow = cyclic
        ? rows[(rows.indexOf(r) + 1) % rows.length]
        : rows.find((x: any) => x.day === (r.day + 1) % 7);
      const firstNext = nextRow?.times.find(Boolean);
      if (firstNext && firstNext < r.turnEnd)
        issues.push(
          `${label(r.day)}: a virada até ${r.turnEnd} alcança a entrada de ${label(nextRow.day)} (${firstNext}).`,
        );
    }
  });
  if (!cyclic && !rows.some((r: any) => r.dsr))
    issues.push("Nenhum dia marcado como DSR (aba Descanso).");
  if (weeklyLoad > 44 * 60)
    issues.push(
      `Carga semanal ${cyclic ? "média " : ""}de ${hh(weeklyLoad)} acima de 44h.`,
    );
  const preview =
    cyclic &&
    Number.isFinite(Date.parse(draft.cycleStart + "T12:00:00Z")) &&
    Array.from({ length: 14 }, (_, i) => {
      const date = new Date(draft.cycleStart + "T12:00:00Z");
      date.setUTCDate(date.getUTCDate() + i);
      const r = draft.cycle[i % draft.cycle.length];
      return { date, r, index: i % draft.cycle.length };
    });
  return (
    <div className="registration-inline sch-inline">
      <form
        className="schedule-editor sch"
        onSubmit={(e) => {
          e.preventDefault();
          setLocalError("");
          if (
            rows.some((r: any) => {
              const last = r.times.findLastIndex((t: string) => !!t);
              return r.times.slice(0, last + 1).some((t: string) => !t);
            })
          ) {
            setLocalError(
              "Preencha os horários em sequência, sem deixar entradas ou saídas intermediárias vazias.",
            );
            return;
          }
          onSave({
            ...draft,
            id: linked ? undefined : draft.id,
            days: cyclic
              ? []
              : draft.week
                  .filter((r: any) => r.times.some(Boolean))
                  .map((r: any) => r.day),
            week: cyclic
              ? undefined
              : draft.week.map((r: any) => {
                  const times = r.times.filter(Boolean);
                  const out: any = {
                    ...r,
                    times,
                    overnight: !!r.overnight && times.length > 0,
                    dsr: !!r.dsr && !times.length,
                  };
                  if (!out.overnight) delete out.turnEnd;
                  return out;
                }),
            cycle: cyclic
              ? draft.cycle.map((r: any) => {
                  const times = r.times.filter(Boolean);
                  const out: any = {
                    ...r,
                    times,
                    overnight: !!r.overnight && times.length > 0,
                    dsr: !!r.dsr && !times.length,
                  };
                  if (!out.overnight) delete out.turnEnd;
                  return out;
                })
              : undefined,
            cycleStart: cyclic ? draft.cycleStart : undefined,
          });
        }}
      >
        <header className="sch-head">
          <div>
            <h2>
              {fresh ? "Nova jornada" : `Editar jornada · ${initial.name}`}
            </h2>
            <p>
              {linked
                ? "Esta jornada já tem funcionários vinculados. Ao salvar, será criada uma nova versão."
                : "Defina os horários de cada dia e as regras usadas na apuração."}
            </p>
          </div>
          <label className="sch-switch">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(e) => set("active", e.target.checked)}
            />
            <span aria-hidden="true" />
            {draft.active ? "Ativa" : "Inativa"}
          </label>
          <button
            type="button"
            className="icon"
            onClick={onClose}
            aria-label="Fechar horário"
          >
            <X size={20} />
          </button>
        </header>
        {(error || localError) && (
          <div className="error sch-error">{localError || error}</div>
        )}
        <div className="sch-tabs-bar" role="tablist" aria-label="Configuração da jornada">
          {[
            ["horarios", "Dias e horários", Clock3],
            ["dsr", "Descanso (DSR)", CalendarCheck],
          ].map(([value, text, Icon]: any) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
            >
              <Icon size={15} />
              {text}
              {value === "dsr" && (
                <span>{rows.filter((r: any) => r.dsr).length || "!"}</span>
              )}
            </button>
          ))}
        </div>
        {tab === "dsr" && (
          <section className="sch-dsr" role="tabpanel" aria-label="DSR">
            <div className="sch-card">
              <h3>
                <CalendarCheck size={16} /> Dia do descanso semanal remunerado
              </h3>
              <p className="sch-dsr-help">
                Escolha {cyclic ? "o dia do ciclo" : "o dia da semana"} que é o
                DSR. Só dias sem horário de trabalho podem ser DSR — para usar
                outro dia, deixe-o sem horário na aba Dias e horários.
              </p>
              <div className="sch-dsr-days" role="group" aria-label="Dias de DSR">
                {order.map((day: number) => {
                  const r = rows.find((x: any) => x.day === day);
                  const work = r.times.some(Boolean);
                  return (
                    <label
                      key={day}
                      className={`${r.dsr ? "is-on" : ""} ${work ? "is-work" : ""}`}
                      title={work ? "Dia com horário de trabalho" : ""}
                    >
                      <input
                        type="checkbox"
                        aria-label={`${label(day)} DSR`}
                        checked={!!r.dsr}
                        disabled={busy || work}
                        onChange={(e) => change(day, "dsr", e.target.checked)}
                      />
                      <b>{label(day)}</b>
                      <small>
                        {work
                          ? r.times.filter(Boolean).join(" – ")
                          : r.dsr
                            ? "DSR"
                            : "Folga"}
                      </small>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="sch-card">
              <h3>
                <ShieldCheck size={16} /> Desconto do DSR
              </h3>
              <label className="sch-dsr-rule">
                <input
                  type="checkbox"
                  checked={draft.dsrLoss !== false}
                  onChange={(e) => set("dsrLoss", e.target.checked)}
                />
                <span>
                  <b>Perder o DSR por falta sem justificativa na semana</b>
                  <small>
                    Uma falta não abonada nos seis dias anteriores marca o DSR
                    como perdido na apuração (Lei 605/1949, art. 6º). Ausências
                    com atestado, férias ou abono não contam.
                  </small>
                </span>
              </label>
            </div>
          </section>
        )}
        <div className="sch-layout" hidden={tab !== "horarios"}>
          <div className="sch-main">
            <section className="sch-card sch-identity">
              <label className="sch-name">
                Nome da jornada
                <input
                  value={draft.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="Ex.: Administrativo 44h"
                  required
                />
              </label>
              <div className="sch-field">
                <span>Tipo</span>
                <div
                  className="sch-segment"
                  role="radiogroup"
                  aria-label="Repetição"
                >
                  {[
                    ["Semanal", "Semanal", CalendarDays],
                    ["Cíclica", "Escala cíclica", Repeat],
                  ].map(([value, text, Icon]: any) => (
                    <button
                      type="button"
                      role="radio"
                      key={value}
                      aria-checked={draft.kind === value}
                      onClick={() => {
                        set("kind", value);
                        setTemplate("");
                      }}
                    >
                      <Icon size={15} />
                      {text}
                    </button>
                  ))}
                </div>
              </div>
              <label>
                <span>
                  <Wand2 size={14} /> Modelo pronto
                </span>
                <select
                  value={template}
                  onChange={(e) => applyTemplate(e.target.value)}
                >
                  <option value="">Escolher modelo…</option>
                  {Object.entries(cyclic ? cycleTemplates : weeklyTemplates).map(
                    ([id, t]: any) => (
                      <option key={id} value={id}>
                        {t.label}
                      </option>
                    ),
                  )}
                </select>
              </label>
              {cyclic && (
                <div className="sch-cycle">
                  <label>
                    Dias no ciclo
                    <div className="sch-stepper">
                      <button
                        type="button"
                        aria-label="Remover dia do ciclo"
                        disabled={draft.cycle.length <= 2}
                        onClick={() => set("cycle", draft.cycle.slice(0, -1))}
                      >
                        <Minus size={14} />
                      </button>
                      <strong>{draft.cycle.length}</strong>
                      <button
                        type="button"
                        aria-label="Adicionar dia ao ciclo"
                        disabled={draft.cycle.length >= 31}
                        onClick={() =>
                          set("cycle", [
                            ...draft.cycle,
                            row(draft.cycle.length),
                          ])
                        }
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </label>
                  <label>
                    Início do ciclo (Dia 1)
                    <input
                      type="date"
                      required
                      value={draft.cycleStart}
                      onChange={(e) => set("cycleStart", e.target.value)}
                    />
                  </label>
                  <p>
                    O ciclo se repete a cada {draft.cycle.length} dias. No
                    vínculo de cada funcionário você pode informar outro Dia 1
                    para alternar equipes — por exemplo, datas consecutivas para
                    dois vigilantes na 12×36.
                  </p>
                </div>
              )}
            </section>
            <section className="sch-card sch-days-card">
              <div className="sch-card-title">
                <h3>
                  <Clock3 size={16} /> Horários
                </h3>
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    if (third)
                      set(
                        key,
                        rows.map((r: any) => ({
                          ...r,
                          times: r.times.slice(0, 4),
                        })),
                      );
                    setThird(!third);
                  }}
                >
                  {third ? (
                    <>
                      <Minus size={14} /> Remover 3º período
                    </>
                  ) : (
                    <>
                      <Plus size={14} /> Adicionar 3º período
                    </>
                  )}
                </button>
              </div>
              <div className="sch-days-scroll">
                <table className="sch-days">
                  <caption className="sr-only">
                    Horários e regras por dia
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" rowSpan={2}>Dia</th>
                      {Array.from({ length: slots / 2 }, (_, p) => (
                        <th scope="colgroup" colSpan={2} key={p} className="sch-period-head">
                          {p + 1}º período
                        </th>
                      ))}
                      <th scope="col" rowSpan={2} className="sch-bar-col">
                        <span className="sch-scale">
                          <b>0h</b>
                          <b>6h</b>
                          <b>12h</b>
                          <b>18h</b>
                          <b>24h</b>
                        </span>
                      </th>
                      <th scope="col" rowSpan={2}>Carga do dia</th>
                      {flags.map(([name, text, help]) => (
                        <th scope="col" rowSpan={2} key={name} title={help} className="sch-flag-col">
                          {text}
                        </th>
                      ))}
                      <th scope="col" rowSpan={2} title={nightHelp} className="sch-night-col">
                        Virada noturna
                      </th>
                      <th scope="col" rowSpan={2}>
                        <span className="sr-only">Ações</span>
                      </th>
                    </tr>
                    <tr className="sch-sub-head">
                      {Array.from({ length: slots }, (_, i) => (
                        <th scope="col" key={i} className="sch-time-col">
                          {i % 2 ? "Fim" : "Início"}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {order.map((day: number) => {
                      const r = rows.find((x: any) => x.day === day);
                      const work = r.times.some(Boolean);
                      const total = dayTotal(r.times);
                      return (
                        <tr key={day} className={work ? "" : "is-off"}>
                          <th scope="row">
                            {label(day)}
                            {!work && <small>{r.dsr ? "DSR" : "Folga"}</small>}
                          </th>
                          {Array.from({ length: slots }, (_, i) => (
                            <td key={i} className="sch-time-col">
                              <input
                                type="time"
                                aria-label={`${label(day)} ${i % 2 ? "fim" : "início"} do ${Math.floor(i / 2) + 1}º período`}
                                value={r.times[i] || ""}
                                disabled={busy}
                                onChange={(e) => {
                                  const times = Array.from(
                                    { length: 6 },
                                    (_, j) => r.times[j] || "",
                                  );
                                  times[i] = e.target.value;
                                  change(day, "times", times);
                                }}
                              />
                            </td>
                          ))}
                          <td className="sch-bar-col">
                            <DayBar times={r.times} />
                          </td>
                          <td className="sch-total">
                            {work ? hh(total) : "—"}
                          </td>
                          {flags.map(([name, text]) => (
                            <td key={name} className="sch-flag-col">
                              <input
                                type="checkbox"
                                aria-label={`${label(day)} ${text}`}
                                checked={!!r[name]}
                                disabled={busy}
                                onChange={(e) =>
                                  change(day, name, e.target.checked)
                                }
                              />
                            </td>
                          ))}
                          <td className="sch-night-col">
                            <label className="sch-night">
                              <input
                                type="checkbox"
                                aria-label={`${label(day)} virada noturna`}
                                checked={!!r.overnight}
                                disabled={busy || !work}
                                onChange={(e) =>
                                  change(day, "overnight", e.target.checked)
                                }
                              />
                              {r.overnight && (
                                <>
                                  <span>até</span>
                                  <input
                                    type="time"
                                    aria-label={`${label(day)} virada noturna até`}
                                    value={r.turnEnd || ""}
                                    disabled={busy}
                                    onChange={(e) =>
                                      change(day, "turnEnd", e.target.value)
                                    }
                                  />
                                </>
                              )}
                            </label>
                          </td>
                          <td className="sch-actions">
                            {!cyclic && (
                              <button
                                type="button"
                                className="icon"
                                title={`Copiar ${label(day)} para segunda a sexta`}
                                aria-label={`Copiar ${label(day)} para segunda a sexta`}
                                disabled={busy || !work}
                                onClick={() => copyToWorkdays(r)}
                              >
                                <Copy size={15} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="icon"
                              title={`Limpar horários de ${label(day)}`}
                              aria-label={`Limpar horários de ${label(day)}`}
                              disabled={busy || !work}
                              onClick={() => change(day, "times", [])}
                            >
                              <Eraser size={15} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colSpan={slots + 2}>
                        {cyclic
                          ? `Carga do ciclo (${draft.cycle.length} dias)`
                          : "Carga semanal"}
                      </th>
                      <td className="sch-total">{hh(periodTotal)}</td>
                      <td colSpan={flags.length + 2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="sch-help">
                Deixe os horários vazios nos dias de folga. Para jornada que
                atravessa a meia-noite, informe a saída normalmente (ex.: 22:00
                → 06:00). Passe o mouse sobre as colunas de regra para ver o que
                cada uma faz.
              </p>
              {preview && (
                <div className="sch-preview" aria-label="Prévia do ciclo">
                  <h4>Próximos 14 dias a partir do Dia 1</h4>
                  <div>
                    {preview.map(({ date, r, index }, i) => (
                      <span
                        key={i}
                        className={r.times.some(Boolean) ? "work" : "rest"}
                        title={`Dia ${index + 1}${r.times.some(Boolean) ? " · " + r.times.filter(Boolean).join(" – ") : " · Folga"}`}
                      >
                        <small>
                          {date.toLocaleDateString("pt-BR", {
                            weekday: "short",
                            timeZone: "UTC",
                          }).replace(".", "")}
                        </small>
                        <b>
                          {date.toLocaleDateString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                            timeZone: "UTC",
                          })}
                        </b>
                        <em>{r.times.some(Boolean) ? "Trabalho" : "Folga"}</em>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
          <div className="sch-side">
            <section className="sch-card sch-summary">
              <span className="sch-label">
                {cyclic ? "Carga do ciclo" : "Carga semanal"}
              </span>
              <strong className="sch-big">{hh(periodTotal)}</strong>
              <dl>
                <div>
                  <dt>Dias de trabalho</dt>
                  <dd>
                    {workRows.length} de {rows.length}
                  </dd>
                </div>
                {!cyclic && (
                  <div>
                    <dt>DSR</dt>
                    <dd>
                      {draft.week
                        .filter((r: any) => r.dsr)
                        .map((r: any) => dayNames[r.day])
                        .join(", ") || "—"}
                    </dd>
                  </div>
                )}
                <div>
                  <dt>Média por dia trabalhado</dt>
                  <dd>
                    {workRows.length
                      ? hh(Math.round(periodTotal / workRows.length))
                      : "—"}
                  </dd>
                </div>
                {cyclic && (
                  <div>
                    <dt>Média semanal</dt>
                    <dd>{hh(weeklyLoad)}</dd>
                  </div>
                )}
              </dl>
              {!cyclic && (
                <div className="sch-week" aria-label="Dias de trabalho na semana">
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                    const r = draft.week.find((x: any) => x.day === d);
                    return (
                      <span
                        key={d}
                        className={r.times.some(Boolean) ? "work" : ""}
                        title={dayNames[d]}
                      >
                        {dayShort[d]}
                      </span>
                    );
                  })}
                </div>
              )}
            </section>
            {!fresh && (
              <section className="sch-card sch-members">
                <h3>
                  <Users size={16} /> Funcionários vinculados
                  <span>{members.filter((m: any) => m.status === "Vigente").length}</span>
                </h3>
                {members.length ? (
                  <ul>
                    {members.map((m: any) => (
                      <li key={m.id} className={m.status === "Encerrado" ? "is-past" : ""}>
                        <span className="sch-member-avatar">
                          {m.photo ? (
                            <img src={m.photo} alt="" />
                          ) : (
                            m.name
                              .split(" ")
                              .slice(0, 2)
                              .map((n: string) => n[0])
                              .join("")
                          )}
                        </span>
                        <span>
                          <b>{m.name}</b>
                          <small>
                            {m.status}
                            {m.since
                              ? ` · desde ${m.since.split("-").reverse().join("/")}`
                              : ""}
                          </small>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>Nenhum funcionário segue esta jornada.</p>
                )}
                <p className="sch-members-hint">
                  Para vincular ou trocar a jornada, abra o cadastro do
                  funcionário.
                </p>
              </section>
            )}
            <section
              className={`sch-card sch-issues ${issues.length ? "has-issues" : ""}`}
            >
              <h3>
                {issues.length ? (
                  <TriangleAlert size={16} />
                ) : (
                  <CircleCheck size={16} />
                )}
                {issues.length ? "Pontos de atenção" : "Tudo certo"}
              </h3>
              {issues.length ? (
                <ul>
                  {issues.slice(0, 6).map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                  {issues.length > 6 && <li>+{issues.length - 6} aviso(s)</li>}
                </ul>
              ) : (
                <p>Horários em sequência e dentro dos limites usuais.</p>
              )}
            </section>
            <section className="sch-card sch-tolerance">
              <h3>
                <ShieldCheck size={16} /> Tolerâncias
              </h3>
              <div
                className="sch-segment sch-segment-small"
                role="radiogroup"
                aria-label="Forma de tolerância"
              >
                {[
                  ["perPunch", "Por batida"],
                  ["category", "Por total"],
                ].map(([value, text]) => (
                  <button
                    type="button"
                    role="radio"
                    key={value}
                    aria-checked={draft.toleranceMode === value}
                    onClick={() => set("toleranceMode", value)}
                  >
                    {text}
                  </button>
                ))}
              </div>
              {draft.toleranceMode === "perPunch" ? (
                <div className="sch-tolerance-fields">
                  <label>
                    Por batida
                    <span className="sch-unit">
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={draft.tolerancePerPunch}
                        onChange={(e) =>
                          set("tolerancePerPunch", +e.target.value)
                        }
                      />
                      min
                    </span>
                  </label>
                  <label>
                    Limite diário
                    <span className="sch-unit">
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={draft.toleranceDaily}
                        onChange={(e) => set("toleranceDaily", +e.target.value)}
                      />
                      min
                    </span>
                  </label>
                </div>
              ) : (
                <div className="sch-tolerance-fields">
                  <label>
                    Por categoria
                    <span className="sch-unit">
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={draft.tolerance}
                        onChange={(e) => set("tolerance", +e.target.value)}
                      />
                      min
                    </span>
                  </label>
                </div>
              )}
              <p>
                {draft.toleranceMode === "perPunch"
                  ? "Cada batida pode variar até o limite, somando no máximo o limite diário (art. 58 da CLT: 5 e 10 min)."
                  : "Diferenças até o limite no total de atrasos ou de extras do dia são desconsideradas."}{" "}
                O total trabalhado sempre preserva os minutos reais.
              </p>
            </section>
            <details className="sch-card sch-rules">
              <summary>
                <Info size={15} /> O que significam as regras?
              </summary>
              {flags.map(([name, text, help]) => (
                <p key={name}>
                  <b>{text}:</b> {help}
                </p>
              ))}
              <p>
                <b>DSR:</b> {dsrHelp}
              </p>
              <p>
                <b>Virada noturna:</b> {nightHelp}
              </p>
              <p>Marcações incompletas ou com alertas continuam pendentes de revisão.</p>
            </details>
          </div>
        </div>
        <footer className="sch-footer">
          <span>
            {cyclic ? "Escala cíclica" : "Semanal"} · {hh(periodTotal)}
            {cyclic ? ` a cada ${draft.cycle.length} dias` : " por semana"}
          </span>
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button disabled={busy}>
            {busy ? "Salvando…" : linked ? "Salvar nova versão" : "Salvar jornada"}
          </button>
        </footer>
      </form>
    </div>
  );
}
