import React, { useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Check,
  X,
  Building2,
  LayoutGrid,
  BriefcaseBusiness,
  CalendarHeart,
  Power,
  Sparkles,
  Repeat,
} from "lucide-react";
import "./employees.css";
import { ConfirmDialog } from "./ConfirmDialog";

const tabs = [
  ["department", "Departamentos", Building2, "department", "departments"],
  ["sector", "Setores", LayoutGrid, "sector", "sectors"],
  ["jobTitle", "Cargos", BriefcaseBusiness, "job", "jobTitles"],
  ["holiday", "Feriados", CalendarHeart, "", "holidays"],
] as const;
const singular: any = { department: "departamento", sector: "setor", jobTitle: "cargo" };
const br = (date: string) => date.split("-").reverse().join("/");
const weekday = (date: string) =>
  new Date(date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long" });

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
function easter(year: number) {
  const a = year % 19,
    b = Math.floor(year / 100),
    c = year % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    month = Math.floor((h + l - 7 * m + 114) / 31),
    day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}
export function nationalHolidays(year: number) {
  const goodFriday = easter(year);
  goodFriday.setUTCDate(goodFriday.getUTCDate() - 2);
  return [
    [`${year}-01-01`, "Confraternização Universal", true],
    [goodFriday.toISOString().slice(0, 10), "Sexta-feira Santa", false],
    [`${year}-04-21`, "Tiradentes", true],
    [`${year}-05-01`, "Dia do Trabalho", true],
    [`${year}-09-07`, "Independência do Brasil", true],
    [`${year}-10-12`, "Nossa Senhora Aparecida", true],
    [`${year}-11-02`, "Finados", true],
    [`${year}-11-15`, "Proclamação da República", true],
    [`${year}-11-20`, "Dia Nacional de Zumbi e da Consciência Negra", true],
    [`${year}-12-25`, "Natal", true],
  ].sort((a: any, b: any) => a[0].localeCompare(b[0])) as [string, string, boolean][];
}
/** Feriado que cai na data, inclusive os que se repetem todo ano. */
const holidayOn = (items: any[], date: string) =>
  items.find(
    (h) =>
      h.date === date ||
      (h.recurring && h.date.slice(5) === date.slice(5) && date >= h.date),
  );

function CatalogDialog({
  tab,
  item,
  busy,
  error,
  departments = [],
  onClose,
  onSubmit,
}: any) {
  const holidays = tab === "holiday";
  const [draft, setDraft] = useState<any>(() =>
    item
      ? { ...item, departments: item.departments || [] }
      : holidays
        ? { name: "", date: "", recurring: true, departments: [] }
        : { name: "", active: true },
  );
  const [everyone, setEveryone] = useState(!item?.departments?.length);
  const options = [
    ...new Set([...departments, ...(item?.departments || [])]),
  ].sort((a: string, b: string) => a.localeCompare(b, "pt-BR"));
  const title = `${item ? "Editar" : "Novo"} ${holidays ? "feriado" : singular[tab]}`;
  const valid =
    draft.name.trim() &&
    (!holidays || (draft.date && (everyone || draft.departments.length)));
  return (
    <div className="overlay cat-overlay" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form
        className="cat-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cat-dialog-title"
        onKeyDown={(e) => e.key === "Escape" && !busy && onClose()}
        onSubmit={(e) => {
          e.preventDefault();
          if (valid)
            onSubmit({
              ...draft,
              name: draft.name.trim(),
              ...(holidays
                ? { departments: everyone ? [] : draft.departments }
                : {}),
            });
        }}
      >
        <header>
          <h2 id="cat-dialog-title">{title}</h2>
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
        <div className="cat-dialog-body">
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <h3>{holidays ? "Informações do feriado" : "Informações gerais"}</h3>
          <div className={holidays ? "cat-fields three" : "cat-fields"}>
            <label>
              {holidays ? "Nome" : "Nome"}
              <input
                autoFocus
                name="name"
                maxLength={80}
                placeholder={
                  holidays ? "Ex.: Aniversário da cidade" : `Nome do ${singular[tab]}`
                }
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
            {holidays ? (
              <>
                <label>
                  Data
                  <input
                    type="date"
                    name="date"
                    value={draft.date}
                    onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                  />
                </label>
                <label className="cat-check cat-check-field">
                  <input
                    type="checkbox"
                    name="recurring"
                    checked={!!draft.recurring}
                    onChange={(e) =>
                      setDraft({ ...draft, recurring: e.target.checked })
                    }
                  />
                  Repete todo ano
                </label>
              </>
            ) : (
              <label className="cat-check cat-check-field">
                <input
                  type="checkbox"
                  name="active"
                  checked={draft.active !== false}
                  onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                />
                Ativo
              </label>
            )}
          </div>
          {holidays ? (
            <>
              <h3>Vincular ao feriado</h3>
              <label className="cat-check">
                <input
                  type="checkbox"
                  name="everyone"
                  checked={everyone}
                  onChange={(e) => setEveryone(e.target.checked)}
                />
                Todos os funcionários
              </label>
              {!everyone && (
                <div className="cat-depts">
                  <span>Somente os funcionários dos departamentos:</span>
                  {options.length ? (
                    options.map((d: string) => (
                      <label key={d} className="cat-check">
                        <input
                          type="checkbox"
                          checked={draft.departments.includes(d)}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              departments: e.target.checked
                                ? [...draft.departments, d]
                                : draft.departments.filter((x: string) => x !== d),
                            })
                          }
                        />
                        {d}
                      </label>
                    ))
                  ) : (
                    <em>Nenhum departamento cadastrado em Cadastros gerais.</em>
                  )}
                  {!draft.departments.length && options.length > 0 && (
                    <em>Marque ao menos um departamento.</em>
                  )}
                </div>
              )}
              <p className="cat-dialog-hint">
                {draft.recurring
                  ? `Vale todos os anos a partir ${draft.date ? `de ${draft.date.slice(0, 4)}` : "do ano da data informada"}`
                  : "Vale somente na data informada"}
                {everyone
                  ? ", para todos os funcionários."
                  : draft.departments.length
                    ? `, para ${draft.departments.join(", ")}.`
                    : "."}
              </p>
            </>
          ) : (
            item &&
            item.name !== draft.name.trim() && (
              <p className="cat-dialog-hint">
                Os funcionários com “{item.name}” passarão a usar “
                {draft.name.trim() || "…"}”.
              </p>
            )
          )}
        </div>
        <footer>
          <button disabled={busy || !valid}>
            <Check size={16} /> {busy ? "Salvando…" : "Salvar"}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={onClose}
          >
            Cancelar
          </button>
        </footer>
      </form>
    </div>
  );
}

export function CatalogsPage({
  state,
  busy,
  error,
  onSave,
  onRemove,
  onMany,
}: any) {
  const [tab, setTab] = useState<string>("department");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<any>(null);
  const [removing, setRemoving] = useState<any>(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [, label, , field, key] = tabs.find((t) => t[0] === tab)!;
  const holidays = tab === "holiday";
  const items = (state[key] || []) as any[];
  const usage = (n: string) =>
    state.employees.filter((e: any) => e[field] === n).length;
  const inUse = holidays
    ? []
    : ([
        ...new Set(
          state.employees
            .map((e: any) => String(e[field] || "").trim())
            .filter(Boolean),
        ),
      ].filter((n: any) => !items.some((i) => i.name === n)) as string[]);
  const visible = items
    .map((i) => ({
      ...i,
      shown: holidays && i.recurring ? `${year}${i.date.slice(4)}` : i.date,
    }))
    .filter(
      (i) =>
        (!holidays ||
          (i.recurring
            ? Number(i.date.slice(0, 4)) <= year
            : i.date.startsWith(String(year)))) &&
        `${i.name} ${i.shown ? br(i.shown) : ""}`
          .toLocaleLowerCase("pt-BR")
          .includes(query.toLocaleLowerCase("pt-BR")),
    )
    .sort((a, b) =>
      holidays
        ? a.shown.localeCompare(b.shown)
        : a.name.localeCompare(b.name, "pt-BR"),
    );
  const years = [
    ...new Set([
      new Date().getFullYear(),
      new Date().getFullYear() + 1,
      ...items.filter((i) => i.date).map((i) => Number(i.date.slice(0, 4))),
    ]),
  ].sort();
  const missingNational = holidays
    ? nationalHolidays(year).filter(([d]) => !holidayOn(items, d))
    : [];
  return (
    <section className="panel cat">
      <div className="cat-tabs" role="tablist" aria-label="Cadastros gerais">
        {tabs.map(([value, text, Icon, , listKey]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => {
              setTab(value);
              setQuery("");
              setDialog(null);
            }}
          >
            <Icon size={16} />
            {text}
            <span>{(state[listKey] || []).length}</span>
          </button>
        ))}
      </div>
      <div className="cat-tools">
        <div className="cat-filter">
          <label className="sch-search">
            <Search size={15} />
            <input
              placeholder={`Buscar ${label.toLowerCase()}`}
              aria-label="Buscar cadastro"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {holidays && (
            <select
              aria-label="Ano"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          )}
        </div>
        <button type="button" onClick={() => setDialog({ item: null })}>
          <Plus size={17} /> Adicionar
        </button>
      </div>
      {inUse.length > 0 && (
        <div className="cat-suggest">
          <Sparkles size={16} />
          <span>
            Em uso nos funcionários e ainda sem cadastro:{" "}
            <b>{inUse.join(", ")}</b>
          </span>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() =>
              onMany(
                inUse.map((n) => ({
                  type: tab,
                  data: { name: n, active: true },
                })),
              )
            }
          >
            Cadastrar {inUse.length > 1 ? "todos" : ""}
          </button>
        </div>
      )}
      {holidays && missingNational.length > 0 && (
        <div className="cat-suggest">
          <CalendarHeart size={16} />
          <span>
            {missingNational.length} feriado(s) nacional(is) de {year} ainda não
            cadastrado(s).
          </span>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() =>
              onMany(
                missingNational.map(([d, n, r]) => ({
                  type: "holiday",
                  data: { date: d, name: n, recurring: r },
                })),
              )
            }
          >
            Adicionar feriados nacionais
          </button>
        </div>
      )}
      <div className="table-wrap">
        <table className="cat-table">
          <thead>
            <tr>
              {holidays ? (
                <>
                  <th>Data</th>
                  <th>Dia da semana</th>
                  <th>Nome</th>
                  <th>Aplica a</th>
                  <th>Repetição</th>
                </>
              ) : (
                <>
                  <th>Nome</th>
                  <th className="num">Funcionários</th>
                  <th>Situação</th>
                </>
              )}
              <th>
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => {
              const people = holidays ? 0 : usage(item.name);
              const { shown, ...original } = item;
              return (
                <tr
                  key={item.id}
                  className={item.active === false ? "is-inactive" : ""}
                >
                  {holidays && (
                    <>
                      <td className="cat-date">{br(shown)}</td>
                      <td className="cat-weekday">{weekday(shown)}</td>
                    </>
                  )}
                  <td>
                    <strong>{item.name}</strong>
                  </td>
                  {holidays && (
                    <td className="cat-scope">
                      {item.departments?.length
                        ? item.departments.join(", ")
                        : "Todos os funcionários"}
                    </td>
                  )}
                  {holidays ? (
                    <td>
                      {item.recurring ? (
                        <span
                          className="cat-badge"
                          title={`Desde ${br(item.date)}`}
                        >
                          <Repeat size={11} /> Todo ano
                        </span>
                      ) : (
                        <span className="cat-badge off">
                          Só {item.date.slice(0, 4)}
                        </span>
                      )}
                    </td>
                  ) : (
                    <>
                      <td className="num">{people}</td>
                      <td>
                        <span
                          className={`cat-badge ${item.active === false ? "off" : ""}`}
                        >
                          {item.active === false ? "Inativo" : "Ativo"}
                        </span>
                      </td>
                    </>
                  )}
                  <td className="cat-actions">
                    <button
                      type="button"
                      className="icon"
                      title="Editar"
                      aria-label={`Editar ${item.name}`}
                      onClick={() => setDialog({ item: original })}
                    >
                      <Pencil size={15} />
                    </button>
                    {!holidays && (
                      <button
                        type="button"
                        className="icon"
                        title={item.active === false ? "Reativar" : "Desativar"}
                        aria-label={`${item.active === false ? "Reativar" : "Desativar"} ${item.name}`}
                        disabled={busy}
                        onClick={() =>
                          onSave(tab, { ...original, active: item.active === false })
                        }
                      >
                        <Power size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon danger"
                      title={
                        people
                          ? "Em uso por funcionários: desative em vez de excluir"
                          : "Excluir"
                      }
                      aria-label={`Excluir ${item.name}`}
                      disabled={busy || people > 0}
                      onClick={() => setRemoving(original)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!visible.length && (
          <p className="sch-empty">
            {items.length
              ? "Nada encontrado com esse filtro."
              : holidays
                ? "Nenhum feriado cadastrado neste ano."
                : `Nenhum ${singular[tab]} cadastrado ainda. Clique em Adicionar.`}
          </p>
        )}
      </div>
      <p className="cat-help">
        {holidays
          ? "Feriados valem para todos os funcionários. Os marcados como “Todo ano” se repetem automaticamente a partir do ano da data informada. Datas em competências fechadas não podem ser alteradas."
          : "Renomear atualiza os funcionários que usam o nome. Itens em uso não podem ser excluídos — desative-os para que não apareçam em novos cadastros."}
      </p>
      {removing && (
        <ConfirmDialog
          danger
          title={`Excluir ${holidays ? "feriado" : singular[tab]}?`}
          message={`“${removing.name}”${holidays ? (removing.recurring ? " será removido de todos os anos" : ` (${br(removing.date)}) será removido`) : " será removido"}. Esta ação não pode ser desfeita.`}
          confirmLabel="Excluir"
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            onRemove(tab, removing.id);
            setRemoving(null);
          }}
        />
      )}
      {dialog && (
        <CatalogDialog
          key={dialog.item?.id || "new"}
          tab={tab}
          item={dialog.item}
          busy={busy}
          error={error}
          departments={[
            ...(state.departments || [])
              .filter((d: any) => d.active !== false)
              .map((d: any) => d.name),
            ...state.employees.map((e: any) => e.department).filter(Boolean),
          ]}
          onClose={() => setDialog(null)}
          onSubmit={(data: any) => onSave(tab, data, () => setDialog(null))}
        />
      )}
    </section>
  );
}
