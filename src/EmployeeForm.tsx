import React, { useState } from "react";
import {
  X,
  Save,
  UserRound,
  BriefcaseBusiness,
  Clock3,
  Phone,
  UserMinus,
  RotateCcw,
  Repeat,
  CalendarDays,
} from "lucide-react";
import { UserPhoto } from "./UserPhoto";
import "./employees.css";

export const terminationReasons = [
  "Pedido de demissão",
  "Dispensa sem justa causa",
  "Dispensa por justa causa",
  "Término de contrato de experiência",
  "Término de contrato por prazo determinado",
  "Acordo entre as partes (art. 484-A da CLT)",
  "Aposentadoria",
  "Falecimento",
  "Outro",
];
const today = () => new Date().toLocaleDateString("sv-SE");
const br = (date?: string) =>
  date ? date.split("-").reverse().join("/") : "—";

function CatalogSelect({ label, name, value, items, onChange }: any) {
  const names = items
    .filter((i: any) => i.active !== false)
    .map((i: any) => i.name)
    .sort((a: string, b: string) => a.localeCompare(b, "pt-BR"));
  const orphan = value && !names.includes(value);
  return (
    <label>
      {label}
      <select
        name={name}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Não informado</option>
        {orphan && <option value={value}>{value} (sem cadastro)</option>}
        {names.map((n: string) => (
          <option key={n}>{n}</option>
        ))}
      </select>
    </label>
  );
}

export function EmployeeForm({
  initial,
  state,
  busy,
  error,
  onClose,
  onSave,
  onPhotoBusy,
}: any) {
  const fresh = !initial?.id;
  const [draft, setDraft] = useState<any>(() => ({
    active: true,
    ...initial,
  }));
  const [problem, setProblem] = useState("");
  const [dismissing, setDismissing] = useState(!!initial?.termination);
  const [changing, setChanging] = useState(false);
  const [link, setLink] = useState<any>({ effective: today() });
  const set = (name: string, value: any) =>
    setDraft((d: any) => ({ ...d, [name]: value }));
  const schedules = state.schedules;
  const scheduleName = (id: string) =>
    schedules.find((s: any) => s.id === id)?.name || "Jornada removida";
  const history = state.assignments
    .filter((a: any) => a.employeeId === initial?.id)
    .sort((a: any, b: any) => b.effective.localeCompare(a.effective));
  const now = today();
  const current = history.find((a: any) => a.effective <= now);
  const cyclicNew =
    schedules.find((s: any) => s.id === draft.scheduleId)?.kind === "Cíclica";
  const cyclicLink =
    schedules.find((s: any) => s.id === link.scheduleId)?.kind === "Cíclica";
  const terminated = !!initial?.termination;
  const showDismissal = dismissing;
  const activeSchedules = schedules.filter((s: any) => s.active !== false);
  return (
    <div className="registration-inline">
      <form
        className="emp-form"
        onSubmit={(e) => {
          e.preventDefault();
          setProblem("");
          const data = { ...draft };
          if (showDismissal) {
            if (!data.termination) {
              setProblem("Informe a data de desligamento.");
              return;
            }
            if (!data.terminationReason) {
              setProblem("Informe o motivo do desligamento.");
              return;
            }
            data.active = false;
          }
          if (fresh && !data.scheduleId) delete data.cycleStart;
          let newLink = null;
          if (!fresh && changing) {
            if (!link.scheduleId || !link.effective) {
              setProblem("Escolha a nova jornada e a data de vigência.");
              return;
            }
            if (cyclicLink && !link.cycleStart) {
              setProblem("Informe o início do ciclo (Dia 1) da nova escala.");
              return;
            }
            newLink = {
              scheduleId: link.scheduleId,
              effective: link.effective,
              ...(cyclicLink ? { cycleStart: link.cycleStart } : {}),
            };
          }
          onSave(data, newLink);
        }}
      >
        <header className="emp-head">
          <UserPhoto
            value={draft.photo || ""}
            name={draft.name || "Funcionário"}
            onBusy={onPhotoBusy}
            onChange={(photo: string) => set("photo", photo)}
          />
          <div>
            <h2>{fresh ? "Novo funcionário" : draft.name}</h2>
            <p>
              {terminated
                ? `Desligado em ${br(initial.termination)} · ${initial.terminationReason || "motivo não informado"}`
                : fresh
                  ? "Preencha os dados e escolha a jornada inicial."
                  : [draft.registration && `Matrícula ${draft.registration}`, draft.job]
                      .filter(Boolean)
                      .join(" · ") || "Dados do funcionário"}
            </p>
          </div>
          <span
            className={`emp-status ${showDismissal ? "off" : draft.active === false ? "inactive" : ""}`}
          >
            {showDismissal
              ? "Desligado"
              : draft.active === false
                ? "Inativo"
                : "Ativo"}
          </span>
          <button
            type="button"
            className="icon"
            onClick={onClose}
            aria-label="Fechar cadastro"
          >
            <X size={20} />
          </button>
        </header>
        {(problem || error) && (
          <div className="error emp-error" role="alert">
            {problem || error}
          </div>
        )}
        <div className="emp-body">
          <section className="emp-card">
            <h3>
              <UserRound size={16} /> Identificação
            </h3>
            <div className="emp-grid">
              <label className="emp-wide">
                Nome completo *
                <input
                  name="name"
                  required
                  value={draft.name || ""}
                  onChange={(e) => set("name", e.target.value)}
                />
              </label>
              <label>
                ID do relógio (EnNo) *
                <input
                  name="clockId"
                  required
                  value={draft.clockId || ""}
                  onChange={(e) => set("clockId", e.target.value)}
                />
              </label>
              <label>
                Matrícula
                <input
                  name="registration"
                  value={draft.registration || ""}
                  onChange={(e) => set("registration", e.target.value)}
                />
              </label>
              <label>
                CPF
                <input
                  name="cpf"
                  value={draft.cpf || ""}
                  onChange={(e) => set("cpf", e.target.value)}
                />
              </label>
              <label>
                PIS
                <input
                  name="pis"
                  value={draft.pis || ""}
                  onChange={(e) => set("pis", e.target.value)}
                />
              </label>
              <label>
                CTPS
                <input
                  name="ctps"
                  value={draft.ctps || ""}
                  onChange={(e) => set("ctps", e.target.value)}
                />
              </label>
            </div>
          </section>
          <section className="emp-card">
            <h3>
              <BriefcaseBusiness size={16} /> Dados profissionais
            </h3>
            <div className="emp-grid">
              <CatalogSelect
                label="Departamento"
                name="department"
                value={draft.department}
                items={state.departments || []}
                onChange={(v: string) => set("department", v)}
              />
              <CatalogSelect
                label="Setor"
                name="sector"
                value={draft.sector}
                items={state.sectors || []}
                onChange={(v: string) => set("sector", v)}
              />
              <CatalogSelect
                label="Cargo"
                name="job"
                value={draft.job}
                items={state.jobTitles || []}
                onChange={(v: string) => set("job", v)}
              />
              <label>
                Admissão
                <input
                  name="admission"
                  type="date"
                  value={draft.admission || ""}
                  onChange={(e) => set("admission", e.target.value)}
                />
              </label>
            </div>
            <p className="emp-hint">
              Departamentos, setores e cargos são mantidos em Cadastros gerais.
            </p>
          </section>
          <section className="emp-card">
            <h3>
              <Clock3 size={16} /> Jornada
            </h3>
            {fresh ? (
              <div className="emp-grid">
                <label className="emp-wide">
                  Jornada inicial
                  <select
                    name="scheduleId"
                    value={draft.scheduleId || ""}
                    onChange={(e) => set("scheduleId", e.target.value)}
                  >
                    <option value="">Selecionar</option>
                    {activeSchedules.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                {cyclicNew && (
                  <label>
                    Início do ciclo (Dia 1) *
                    <input
                      name="cycleStart"
                      type="date"
                      required
                      value={draft.cycleStart || ""}
                      onChange={(e) => set("cycleStart", e.target.value)}
                    />
                  </label>
                )}
                <p className="emp-hint emp-wide">
                  A jornada passa a valer a partir da admissão.
                </p>
              </div>
            ) : (
              <>
                <div className="emp-current">
                  <span>Jornada atual</span>
                  <strong>
                    {current
                      ? scheduleName(current.scheduleId)
                      : draft.scheduleId
                        ? scheduleName(draft.scheduleId)
                        : "Sem jornada"}
                  </strong>
                  {current && <small>desde {br(current.effective)}</small>}
                  {!changing && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => setChanging(true)}
                    >
                      <Repeat size={15} /> Alterar jornada
                    </button>
                  )}
                </div>
                {changing && (
                  <div className="emp-change">
                    <label>
                      Nova jornada *
                      <select
                        value={link.scheduleId || ""}
                        onChange={(e) =>
                          setLink({ ...link, scheduleId: e.target.value })
                        }
                      >
                        <option value="">Selecionar</option>
                        {activeSchedules.map((s: any) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Vale a partir de *
                      <input
                        type="date"
                        value={link.effective || ""}
                        onChange={(e) =>
                          setLink({ ...link, effective: e.target.value })
                        }
                      />
                    </label>
                    {cyclicLink && (
                      <label>
                        Início do ciclo (Dia 1) *
                        <input
                          type="date"
                          value={link.cycleStart || ""}
                          onChange={(e) =>
                            setLink({ ...link, cycleStart: e.target.value })
                          }
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        setChanging(false);
                        setLink({ effective: today() });
                      }}
                    >
                      Cancelar alteração
                    </button>
                    <p className="emp-hint">
                      Os períodos anteriores continuam apurados com a jornada
                      antiga.
                    </p>
                  </div>
                )}
                {history.length > 0 && (
                  <ol className="emp-history" aria-label="Histórico de jornadas">
                    {history.map((a: any) => {
                      const status =
                        a === current
                          ? "Vigente"
                          : a.effective > now
                            ? "Agendada"
                            : "Encerrada";
                      return (
                        <li key={a.id || a.effective + a.scheduleId}>
                          <CalendarDays size={14} />
                          <span>
                            <b>{scheduleName(a.scheduleId)}</b>
                            <small>
                              a partir de {br(a.effective)}
                              {a.cycleStart
                                ? ` · Dia 1 em ${br(a.cycleStart)}`
                                : ""}
                            </small>
                          </span>
                          <em className={status.toLowerCase()}>{status}</em>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </>
            )}
          </section>
          <section className="emp-card">
            <h3>
              <Phone size={16} /> Contato
            </h3>
            <div className="emp-grid">
              <label>
                E-mail
                <input
                  name="email"
                  type="email"
                  value={draft.email || ""}
                  onChange={(e) => set("email", e.target.value)}
                />
              </label>
              <label>
                Telefone
                <input
                  name="phone"
                  value={draft.phone || ""}
                  onChange={(e) => set("phone", e.target.value)}
                />
              </label>
              {!showDismissal && (
                <label>
                  Situação
                  <select
                    name="active"
                    value={draft.active === false ? "false" : "true"}
                    onChange={(e) => set("active", e.target.value === "true")}
                  >
                    <option value="true">Ativo</option>
                    <option value="false">Inativo</option>
                  </select>
                </label>
              )}
            </div>
          </section>
          {!fresh && (
            <section
              className={`emp-card emp-dismissal ${showDismissal ? "is-open" : ""}`}
            >
              <h3>
                <UserMinus size={16} /> Desligamento
              </h3>
              {!showDismissal ? (
                <div className="emp-dismiss-start">
                  <p>
                    Ao registrar o desligamento, o cadastro é inativado. As
                    marcações e a apuração até a data de saída continuam
                    disponíveis.
                  </p>
                  <button
                    type="button"
                    className="secondary danger"
                    onClick={() => {
                      setDismissing(true);
                      set("termination", draft.termination || today());
                    }}
                  >
                    <UserMinus size={15} /> Registrar desligamento
                  </button>
                </div>
              ) : (
                <>
                  <div className="emp-grid">
                    <label>
                      Data do desligamento *
                      <input
                        name="termination"
                        type="date"
                        min={draft.admission || undefined}
                        value={draft.termination || ""}
                        onChange={(e) => set("termination", e.target.value)}
                      />
                    </label>
                    <label className="emp-wide">
                      Motivo *
                      <select
                        name="terminationReason"
                        value={draft.terminationReason || ""}
                        onChange={(e) =>
                          set("terminationReason", e.target.value)
                        }
                      >
                        <option value="">Selecionar motivo</option>
                        {[
                          ...terminationReasons,
                          ...(draft.terminationReason &&
                          !terminationReasons.includes(draft.terminationReason)
                            ? [draft.terminationReason]
                            : []),
                        ].map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </label>
                    <label className="emp-full">
                      Observações
                      <textarea
                        name="terminationNotes"
                        rows={2}
                        value={draft.terminationNotes || ""}
                        placeholder="Ex.: aviso prévio cumprido; devolução do crachá."
                        onChange={(e) =>
                          set("terminationNotes", e.target.value)
                        }
                      />
                    </label>
                  </div>
                  <div className="emp-dismiss-foot">
                    <p>O cadastro será salvo como inativo.</p>
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        setDismissing(false);
                        setDraft((d: any) => ({
                          ...d,
                          termination: "",
                          terminationReason: "",
                          terminationNotes: "",
                          active: true,
                        }));
                      }}
                    >
                      <RotateCcw size={14} />
                      {terminated ? "Cancelar desligamento (readmitir)" : "Desistir"}
                    </button>
                  </div>
                </>
              )}
            </section>
          )}
        </div>
        <footer className="emp-footer">
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button disabled={busy}>
            <Save size={16} /> {busy ? "Salvando…" : "Salvar funcionário"}
          </button>
        </footer>
      </form>
    </div>
  );
}
