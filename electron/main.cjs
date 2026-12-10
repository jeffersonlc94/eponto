const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  shell,
  Tray,
  Menu,
} = require("electron");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { parse, analyze, calculate } = require("../core/engine.cjs");
const {
  daySchedule,
  validateSchedule,
  validDate,
} = require("../core/schedules.cjs");
const { reportHTML, reportsHTML } = require("../core/report.cjs");
const { bankListHTML, bankStatementHTML } = require("../core/bank-report.cjs");
const {
  defaultReasons,
  validateReason,
  validateLeave,
  applyJustifications,
} = require("../core/justifications.cjs");
let db, session, win;
let preview = [];
const terms = require("../core/terms.cjs");
const { isValidCPF, normalizeCPF, maskCPF } = require("../core/cpf.mjs");
const consent = () => {
  if (!session) return null;
  const record = one(
    "SELECT userId,version,fullName,cpf,acceptedAt,documentHash FROM consents WHERE userId=? AND version=?",
    session.id,
    terms.version,
  );
  if (!record) return undefined;
  const { cpf, ...rest } = record;
  return { ...rest, cpfMasked: maskCPF(cpf) };
};
const publicSession = () => {
  if (!session) return null;
  const { credential, ...rest } = session;
  return { ...rest, termsAccepted: !!consent() };
};
const credentialOf = (salt) =>
  crypto.createHash("sha256").update(String(salt)).digest("hex").slice(0, 32);
const LOGIN_LIMIT = 5;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
const loginFailures = new Map();
const DUMMY_SALT = crypto.randomBytes(16).toString("hex");
const DUMMY_HASH = crypto.scryptSync("", DUMMY_SALT, 64).toString("hex");
const showDialog = (method, options) =>
  win ? dialog[method](win, options) : dialog[method](options);
const all = (sql, ...args) => db.prepare(sql).all(...args);
const one = (sql, ...args) => db.prepare(sql).get(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const hash = (s, salt) => crypto.scryptSync(s, salt, 64).toString("hex");
function audit(action, data) {
  run(
    "INSERT INTO audit(actor,action,data,at) VALUES(?,?,?,?)",
    session?.name || "Instalação",
    action,
    JSON.stringify(data),
    new Date().toISOString(),
  );
}
function entity(type) {
  return all("SELECT * FROM entities WHERE type=?", type).map((r) => ({
    id: r.id,
    ...JSON.parse(r.data),
  }));
}
function save(type, data) {
  const id = data.id || crypto.randomUUID();
  const collision = one("SELECT type FROM entities WHERE id=?", id);
  if (collision && collision.type !== type)
    throw Error("Identificador incompatível.");
  const previous = one(
    "SELECT * FROM entities WHERE id=? AND type=?",
    id,
    type,
  );
  run(
    "INSERT INTO entities(id,type,data) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
    id,
    type,
    JSON.stringify({ ...data, id }),
  );
  audit("Salvar " + type, { previous: previous?.data, current: data });
  return id;
}
const catalogFields = { department: "department", sector: "sector", jobTitle: "job" };
const photoPattern = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
function holidayOn(holidays, date, department) {
  return holidays.find(
    (h) =>
      (!h.departments?.length || h.departments.includes(department)) &&
      (h.date === date ||
        (h.recurring && h.date.slice(5) === date.slice(5) && date >= h.date)),
  );
}
const shiftDate = (date, days) => {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const turnEnd = (schedule) =>
  schedule?.overnight && /^([01]\d|2[0-3]):[0-5]\d$/.test(schedule.turnEnd || "")
    ? schedule.turnEnd
    : "";
function holidayLocked(h) {
  return (
    closed(h.date) ||
    (!!h.recurring &&
      entity("closure").some(
        (c) =>
          c.closed &&
          c.month > h.date.slice(0, 7) &&
          c.month.slice(5) === h.date.slice(5, 7),
      ))
  );
}
function scoped(employees) {
  return session.role === "Funcionário"
    ? employees.filter((e) => e.id === session.employeeId)
    : session.role === "RH/Gestor" && session.departments?.length
      ? employees.filter((e) => session.departments.includes(e.department))
      : employees;
}
function allowedEmployee(id) {
  if (!scoped(entity("employee")).some((e) => e.id === id))
    throw Error("Funcionário fora do seu acesso.");
}
function requireRole(...roles) {
  if (!session || !roles.includes(session.role))
    throw Error("Operação não autorizada.");
}
function closed(date) {
  return entity("closure").some(
    (c) => c.month === date.slice(0, 7) && c.closed,
  );
}
function dataSnapshot() {
  const employees = scoped(entity("employee"));
  const ids = new Set(employees.map((e) => e.clockId));
  let records = all("SELECT * FROM punches ORDER BY datetime").map((r) => ({
    ...JSON.parse(r.data),
    id: r.id,
  }));
  if (session.role !== "Administrador")
    records = records.filter((r) => ids.has(r.EnNo));
  return {
    employees,
    schedules: entity("schedule"),
    assignments: entity("assignment").filter((a) =>
      employees.some((e) => e.id === a.employeeId),
    ),
    records: analyze(records),
    adjustments: entity("adjustment").filter((a) =>
      employees.some((e) => e.id === a.employeeId),
    ),
    reasons: entity("reason"),
    leaves: entity("leave").filter((a) =>
      employees.some((e) => e.id === a.employeeId),
    ),
    imports:
      session.role === "Funcionário"
        ? []
        : all("SELECT * FROM imports ORDER BY at DESC"),
    company: entity("company")[0] || {},
    holidays: entity("holiday").sort((a, b) => a.date.localeCompare(b.date)),
    departments: entity("department"),
    sectors: entity("sector"),
    jobTitles: entity("jobTitle"),
    closures: entity("closure"),
    users:
      session.role === "Administrador"
        ? all(
            "SELECT id,name,role,employeeId,departments,photo FROM users",
          ).map((u) => ({
            ...u,
            departments: JSON.parse(u.departments || "[]"),
          }))
        : [],
    audit:
      session.role === "Administrador"
        ? all("SELECT * FROM audit ORDER BY id DESC LIMIT 300")
        : [],
    devices: entity("device"),
    bankEntries: entity("bankEntry")
      .filter((b) => employees.some((e) => e.id === b.employeeId))
      .sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at)),
  };
}
function dayRows(state, employee, from, to) {
  const rows = [];
  const byDate = new Map();
  for (const r of state.records)
    if (r.EnNo === employee.clockId) {
      if (!byDate.has(r.date)) byDate.set(r.date, []);
      byDate.get(r.date).push(r);
    }
  const scheduleOn = (date) => {
    const assignment = state.assignments
      .filter((a) => a.employeeId === employee.id && a.effective <= date)
      .sort((a, b) => b.effective.localeCompare(a.effective))[0];
    const scheduleVersion = state.schedules.find(
      (s) => s.id === (assignment?.scheduleId || employee.scheduleId),
    );
    return {
      assignment,
      scheduleVersion,
      schedule: daySchedule(scheduleVersion, date, assignment),
    };
  };
  const punchesOn = (date) => byDate.get(date) || [];
  for (
    let d = new Date(from + "T12:00:00Z");
    d <= new Date(to + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + 1)
  ) {
    const date = d.toISOString().slice(0, 10);
    if (
      (employee.admission && date < employee.admission) ||
      (employee.termination && date > employee.termination)
    )
      continue;
    const { assignment, scheduleVersion, schedule } = scheduleOn(date);
    const previousEnd = turnEnd(scheduleOn(shiftDate(date, -1)).schedule);
    const ownEnd = turnEnd(schedule);
    const original = [
      ...punchesOn(date).filter(
        (r) => !previousEnd || r.DateTime.slice(11, 16) >= previousEnd,
      ),
      ...(ownEnd
        ? punchesOn(shiftDate(date, 1)).filter(
            (r) => r.DateTime.slice(11, 16) < ownEnd,
          )
        : []),
    ];
    const adjustment = state.adjustments
      .filter((a) => a.employeeId === employee.id && a.date === date)
      .at(-1);
    let times = adjustment
      ? adjustment.times
      : original.map((r) => r.DateTime.slice(11, 16));
    const future = date > new Date().toLocaleDateString("en-CA");
    const expected =
      !!schedule &&
      schedule.working &&
      (!schedule.neutral || times.length > 0) &&
      (schedule.kind === "Cíclica" ||
        !holidayOn(state.holidays, date, employee.department));
    const automaticallyComplete =
      !!(scheduleVersion?.week || scheduleVersion?.cycle) &&
      !future &&
      !adjustment &&
      times.length > 0 &&
      times.length === schedule.times.length &&
      !original.some((r) => r.flags.length);
    let result = calculate(
      times,
      schedule || undefined,
      expected,
      !!adjustment?.confirmed || automaticallyComplete,
    );
    const dayLeaves = state.leaves.filter(
      (l) =>
        !l.canceled &&
        l.employeeId === employee.id &&
        l.from <= date &&
        l.to >= date,
    );
    if (
      result.pending &&
      !adjustment &&
      !future &&
      schedule &&
      times.length > 0 &&
      times.length % 2 === 0 &&
      !original.some((r) => r.flags.length) &&
      dayLeaves.some((l) => l.paid)
    ) {
      const candidate = calculate(times, schedule, expected, true);
      if (
        applyJustifications(candidate, { schedule, times, leaves: dayLeaves })
          .abono > 0
      )
        result = candidate;
    }
    if (future)
      result = {
        ...result,
        absence: false,
        worked: 0,
        normal: 0,
        interval: 0,
        night: 0,
        missing: 0,
        early: 0,
        extra: 0,
        late: 0,
        balance: 0,
        pending: false,
      };
    if (!schedule || (!adjustment && original.some((r) => r.flags.length)))
      result = {
        ...result,
        worked: null,
        normal: null,
        interval: null,
        night: null,
        missing: null,
        early: null,
        extra: null,
        late: null,
        balance: null,
        pending: true,
      };
    result = applyJustifications(result, {
      schedule,
      times,
      future,
      leaves: dayLeaves,
    });
    rows.push({
      date,
      times,
      future,
      reviewed: !!adjustment,
      adjusted: times.map(
        (t) =>
          !!adjustment && !original.some((r) => r.DateTime.slice(11, 16) === t),
      ),
      expectedTimes: expected ? schedule.times : [],
      freeLunch: !!schedule?.freeLunch,
      compensated: !!schedule?.compensated,
      ...result,
      holiday: !!holidayOn(state.holidays, date, employee.department),
      holidayName:
        holidayOn(state.holidays, date, employee.department)?.name || "",
      dsr: !!schedule?.dsr,
      dsrLoss: schedule?.dsrLoss !== false,
      overnight: !!ownEnd,
      turnEnd: ownEnd,
      rest: !expected,
      bank:
        !result.pending && state.company.bankEnabled
          ? state.company.compensateDelays
            ? result.balance
            : result.extra
          : null,
      notes: future
        ? ["Dia futuro", result.justificationNotes].filter(Boolean).join("; ")
        : [
            adjustment?.reason || original.flatMap((r) => r.flags).join("; "),
            result.justificationNotes,
          ]
            .filter(Boolean)
            .join("; "),
      schedule: schedule?.name || "Sem jornada",
      actor: [adjustment?.actor, ...result.justifications.map((l) => l.actor)]
        .filter(Boolean)
        .filter((v, i, a) => a.indexOf(v) === i)
        .join(" / "),
    });
  }
  for (const row of rows)
    if (row.dsr && !row.future && row.dsrLoss)
      row.dsrLost = rows.some(
        (r) =>
          r.date < row.date &&
          r.date >= shiftDate(row.date, -6) &&
          r.absence &&
          !r.abono &&
          !r.future,
      );
  return rows;
}
function bankStartFor(state, employee) {
  const valid = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
  const first = state.records
    .filter((r) => r.EnNo === employee.clockId)
    .reduce((m, r) => (!m || r.date < m ? r.date : m), "");
  const base = valid(state.company.bankStart) ? state.company.bankStart : first;
  if (!valid(base)) return "";
  return valid(employee.admission) && employee.admission > base
    ? employee.admission
    : base;
}
const bankEntriesOf = (state, employeeId) =>
  (state.bankEntries || []).filter(
    (e) => e.employeeId === employeeId && !e.canceled,
  );
function bankBalance(state, employee, until) {
  const start = bankStartFor(state, employee);
  const entries = bankEntriesOf(state, employee.id).filter(
    (e) => e.date <= until,
  );
  let balance = entries.reduce((n, e) => n + e.minutes, 0),
    pending = 0;
  if (start && start <= until)
    for (const row of dayRows(state, employee, start, until)) {
      if (row.pending && !row.future) pending++;
      balance += row.bank || 0;
    }
  return { balance, pending, start };
}
async function htmlToPdf(html) {
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  try {
    await w.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
    return await w.webContents.printToPDF({ pageSize: "A4", printBackground: true });
  } finally {
    w.destroy();
  }
}
const fileDownload = (file, mime, buffer) => ({
  file,
  mime,
  base64: Buffer.from(buffer).toString("base64"),
});
const PDF = "application/pdf";
function bankDocument(p) {
  const state = dataSnapshot();
  if (!state.company.bankEnabled)
    throw Error("Habilite o banco de horas para imprimir.");
  if (p.kind === "statement") {
    const content = report(
      { employeeId: p.employeeId, from: p.from, to: p.to },
      state,
    );
    const entries = (state.bankEntries || [])
      .filter(
        (b) =>
          b.employeeId === p.employeeId && b.date >= p.from && b.date <= p.to,
      )
      .sort((a, b) => a.date.localeCompare(b.date));
    return {
      html: bankStatementHTML({
        report: content,
        entries,
        onlyMoves: !!p.onlyMoves,
      }),
      file: "extrato-banco-de-horas.pdf",
    };
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(p.date || "")
    ? p.date
    : new Date().toLocaleDateString("en-CA");
  const ids = Array.isArray(p.ids) ? new Set(p.ids) : null;
  const rows = state.employees
    .filter((e) => !ids || ids.has(e.id))
    .map((e) => {
      const { balance, pending, start } = bankBalance(state, e, date);
      return {
        name: e.name,
        registration: e.registration,
        department: e.department,
        balance,
        pending,
        start,
      };
    });
  if (!rows.length) throw Error("Nenhum colaborador na lista.");
  return {
    html: bankListHTML({
      company: state.company,
      date,
      filterLabel: String(p.filterLabel || "").slice(0, 200),
      rows,
    }),
    file: "saldos-banco-de-horas.pdf",
  };
}
function report({ from, to, employeeId }, preloaded) {
  allowedEmployee(employeeId);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(to) ||
    from > to ||
    Date.parse(to) - Date.parse(from) > 370 * 86400000
  )
    throw Error("Período inválido (máximo 371 dias).");
  const state = preloaded || dataSnapshot(),
    employee = state.employees.find((e) => e.id === employeeId);
  const rows = dayRows(state, employee, from, to);
  let bankOpening = null,
    bankClosing = null;
  if (state.company.bankEnabled) {
    const start = bankStartFor(state, employee);
    const entries = bankEntriesOf(state, employee.id);
    bankOpening = bankBalance(state, employee, shiftDate(from, -1)).balance;
    let running = bankOpening;
    for (const row of rows) {
      if (!start || row.date < start) row.bank = null;
      const day = entries.filter((e) => e.date === row.date);
      row.bankAdjust = day.reduce((n, e) => n + e.minutes, 0) || null;
      row.bankEntries = day.map((e) => ({
        minutes: e.minutes,
        kind: e.kind,
        reason: e.reason,
      }));
      running += (row.bank || 0) + (row.bankAdjust || 0);
      row.bankBalance = running;
    }
    bankClosing = running;
  }
  return {
    employee,
    rows,
    bankOpening,
    bankClosing,
    company: state.company,
    from,
    to,
    schedules: state.schedules.filter(
      (s) =>
        s.id === employee.scheduleId ||
        state.assignments.some(
          (a) => a.employeeId === employeeId && a.scheduleId === s.id,
        ),
    ),
    scheduleBindings: state.assignments.filter(
      (a) => a.employeeId === employeeId,
    ),
  };
}
function init() {
  const filename =
    process.env.EPONTO_DATA ||
    path.join(app.getPath("userData"), "eponto.sqlite");
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  db = new DatabaseSync(filename);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS recovery(id INTEGER PRIMARY KEY,hash TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS migrations(version INTEGER PRIMARY KEY);INSERT OR IGNORE INTO migrations VALUES(1);
 CREATE TABLE IF NOT EXISTS consents(userId TEXT NOT NULL,version TEXT NOT NULL,fullName TEXT NOT NULL,cpf TEXT,acceptedAt TEXT NOT NULL,documentHash TEXT NOT NULL,document TEXT NOT NULL,PRIMARY KEY(userId,version));
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL,employeeId TEXT,departments TEXT);
 CREATE TABLE IF NOT EXISTS entities(id TEXT PRIMARY KEY,type TEXT NOT NULL,data TEXT NOT NULL);CREATE INDEX IF NOT EXISTS entity_type ON entities(type);
 CREATE TABLE IF NOT EXISTS imports(id TEXT PRIMARY KEY,name TEXT,at TEXT,total INTEGER,inserted INTEGER,duplicates INTEGER,issues INTEGER);
 CREATE TABLE IF NOT EXISTS punches(id TEXT PRIMARY KEY,device TEXT,employee TEXT,datetime TEXT,data TEXT NOT NULL,importId TEXT REFERENCES imports(id));CREATE INDEX IF NOT EXISTS punch_employee_date ON punches(employee,datetime);
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,actor TEXT,action TEXT,data TEXT,at TEXT);
 CREATE TRIGGER IF NOT EXISTS immutable_punch_update BEFORE UPDATE ON punches BEGIN SELECT RAISE(ABORT,'Marcações originais são imutáveis');END;
 CREATE TRIGGER IF NOT EXISTS immutable_punch_delete BEFORE DELETE ON punches BEGIN SELECT RAISE(ABORT,'Marcações originais são imutáveis');END;`);
  if (
    !all("PRAGMA table_info(consents)").some((column) => column.name === "cpf")
  )
    db.exec("ALTER TABLE consents ADD COLUMN cpf TEXT");
  if (
    !all("PRAGMA table_info(users)").some((column) => column.name === "photo")
  )
    db.exec("ALTER TABLE users ADD COLUMN photo TEXT NOT NULL DEFAULT ''");
  if (!one("SELECT version FROM migrations WHERE version=2")) {
    db.exec("BEGIN");
    try {
      for (const reason of defaultReasons)
        run(
          "INSERT OR IGNORE INTO entities(id,type,data) VALUES(?,?,?)",
          reason.id,
          "reason",
          JSON.stringify(reason),
        );
      run("INSERT INTO migrations(version) VALUES(2)");
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  if (!one("SELECT version FROM migrations WHERE version=3")) {
    db.exec("BEGIN");
    try {
      const employees = entity("employee");
      for (const [type, field] of [
        ["department", "department"],
        ["jobTitle", "job"],
      ])
        for (const name of [
          ...new Set(employees.map((e) => String(e[field] || "").trim())),
        ].filter(Boolean)) {
          const id = crypto.randomUUID();
          run(
            "INSERT INTO entities(id,type,data) VALUES(?,?,?)",
            id,
            type,
            JSON.stringify({ id, name, active: true }),
          );
        }
      run("INSERT INTO migrations(version) VALUES(3)");
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
}
async function request(action, p = {}) {
  if (action === "status")
    return {
      setup: !one("SELECT id FROM users LIMIT 1"),
      session: publicSession(),
    };
  if (action === "terms") return { ...terms, consent: consent() };
  if (action === "setup") {
    if (one("SELECT id FROM users LIMIT 1"))
      throw Error("Administrador já criado.");
    if (!p.name?.trim() || p.password?.length < 8)
      throw Error("Informe usuário e senha com pelo menos 8 caracteres.");
    const salt = crypto.randomBytes(16).toString("hex");
    run(
      "INSERT INTO users(id,name,salt,password,role,employeeId,departments) VALUES(?,?,?,?,?,?,?)",
      crypto.randomUUID(),
      p.name,
      salt,
      hash(p.password, salt),
      "Administrador",
      null,
      "[]",
    );
    const code = crypto.randomBytes(24).toString("hex");
    run(
      "INSERT OR REPLACE INTO recovery VALUES(1,?)",
      crypto.createHash("sha256").update(code).digest("hex"),
    );
    audit("Administrador inicial criado", {});
    return { recoveryCode: code };
  }
  if (action === "recover") {
    if (!p.code || !p.name || p.password?.length < 8)
      throw Error(
        "Informe o código de recuperação, usuário e senha de 8 caracteres.",
      );
    const stored = one("SELECT hash FROM recovery WHERE id=1");
    const digest = crypto.createHash("sha256").update(p.code).digest("hex");
    if (
      !stored ||
      !crypto.timingSafeEqual(
        Buffer.from(stored.hash, "hex"),
        Buffer.from(digest, "hex"),
      )
    )
      throw Error("Código de recuperação inválido.");
    const u = one(
      "SELECT * FROM users WHERE name=? AND role='Administrador'",
      p.name,
    );
    if (!u) throw Error("Administrador inválido.");
    const salt = crypto.randomBytes(16).toString("hex");
    run(
      "UPDATE users SET salt=?,password=? WHERE id=?",
      salt,
      hash(p.password, salt),
      u.id,
    );
    const code = crypto.randomBytes(24).toString("hex");
    run(
      "UPDATE recovery SET hash=? WHERE id=1",
      crypto.createHash("sha256").update(code).digest("hex"),
    );
    audit("Recuperação de administrador", { name: p.name });
    return { recoveryCode: code };
  }
  if (action === "login") {
    const name = typeof p.name === "string" ? p.name : "";
    const key = name.trim().toLocaleLowerCase("pt-BR").slice(0, 100);
    const now = Date.now();
    for (const [k, v] of loginFailures)
      if (v.until < now && now - v.last > LOGIN_LOCK_MS) loginFailures.delete(k);
    const tries = loginFailures.get(key);
    if (tries?.until > now) {
      const minutes = Math.ceil((tries.until - now) / 60000);
      throw Error(
        `Muitas tentativas de acesso. Tente novamente em ${minutes} minuto(s) ou use o código de recuperação.`,
      );
    }
    const u = one("SELECT * FROM users WHERE name=?", name);
    const valid = crypto.timingSafeEqual(
      Buffer.from(u ? u.password : DUMMY_HASH, "hex"),
      Buffer.from(
        hash(typeof p.password === "string" ? p.password : "", u ? u.salt : DUMMY_SALT),
        "hex",
      ),
    );
    if (!u || !valid) {
      if (loginFailures.size > 1000) loginFailures.clear();
      const fails = (tries?.fails || 0) + 1;
      const locked = fails >= LOGIN_LIMIT;
      loginFailures.set(key, {
        fails: locked ? 0 : fails,
        until: locked ? now + LOGIN_LOCK_MS : 0,
        last: now,
      });
      audit(locked ? "Login bloqueado por tentativas" : "Login recusado", {
        name: name.slice(0, 100),
        attempt: locked ? LOGIN_LIMIT : fails,
      });
      throw Error(
        locked
          ? "Muitas tentativas de acesso. Tente novamente em 15 minuto(s) ou use o código de recuperação."
          : "Usuário ou senha inválidos.",
      );
    }
    loginFailures.delete(key);
    session = {
      id: u.id,
      credential: credentialOf(u.salt),
      name: u.name,
      role: u.role,
      employeeId: u.employeeId,
      departments: JSON.parse(u.departments || "[]"),
      photo: u.photo || "",
    };
    preview = [];
    audit("Login", {});
    return publicSession();
  }
  if (!session) throw Error("Entre no sistema.");
  const currentUser = one(
    "SELECT name,role,employeeId,departments,photo,salt FROM users WHERE id=?",
    session.id,
  );
  if (!currentUser || credentialOf(currentUser.salt) !== session.credential) {
    session = null;
    preview = [];
    throw Error("Sua sessão foi encerrada. Entre no sistema novamente.");
  }
  const { salt: _salt, ...profile } = currentUser;
  Object.assign(session, profile, {
    departments: JSON.parse(currentUser.departments || "[]"),
  });
  if (action === "logout") {
    session = null;
    preview = [];
    return true;
  }
  if (action === "acceptTerms") {
    if (!isValidCPF(p.cpf))
      throw Error("Informe um CPF válido para registrar o aceite.");
    if (
      p.version !== terms.version ||
      p.documentHash !== terms.documentHash ||
      p.agreed !== true ||
      typeof p.fullName !== "string" ||
      p.fullName.trim().length < 3 ||
      p.fullName.length > 160
    )
      throw Error(
        "Leia os termos atuais, informe seu nome e confirme a concordância.",
      );
    if (!consent()) {
      const acceptedAt = new Date().toISOString();
      run(
        "INSERT INTO consents(userId,version,fullName,cpf,acceptedAt,documentHash,document) VALUES(?,?,?,?,?,?,?)",
        session.id,
        terms.version,
        p.fullName.trim(),
        normalizeCPF(p.cpf),
        acceptedAt,
        terms.documentHash,
        terms.text,
      );
      audit("Aceite dos termos de uso", {
        userId: session.id,
        version: terms.version,
        fullName: p.fullName.trim(),
        cpfMasked: maskCPF(p.cpf),
        acceptedAt,
        documentHash: terms.documentHash,
      });
    }
    return consent();
  }
  if (!consent())
    throw Error(
      "É necessário concordar com os termos de uso antes de acessar o sistema.",
    );
  if (action === "state") return dataSnapshot();
  if (action === "report") return report(p);
  if (action === "save") {
    const { type, data } = p;
    if (
      ![
        "employee",
        "schedule",
        "assignment",
        "company",
        "holiday",
        "device",
        "reason",
        "department",
        "sector",
        "jobTitle",
      ].includes(type)
    )
      throw Error("Cadastro inválido.");
    requireRole(
      "Administrador",
      ...(type === "employee" || type === "assignment" ? ["RH/Gestor"] : []),
    );
    if (type === "employee") {
      if (data.id) allowedEmployee(data.id);
      if (!data.name || !data.clockId)
        throw Error("Nome e ID do relógio são obrigatórios.");
      if (
        entity("employee").some(
          (e) => e.clockId === data.clockId && e.id !== data.id,
        )
      )
        throw Error("ID do relógio já cadastrado.");
      if (
        session.role === "RH/Gestor" &&
        session.departments.length &&
        !session.departments.includes(data.department)
      )
        throw Error("Departamento não autorizado.");
      const old = entity("employee").find((e) => e.id === data.id);
      if (
        old &&
        old.clockId !== data.clockId &&
        one("SELECT id FROM punches WHERE employee=? LIMIT 1", old.clockId)
      )
        throw Error("O ID do relógio com marcações deve ser preservado.");
      if (old && old.scheduleId !== data.scheduleId)
        throw Error("Altere a jornada usando o histórico de vínculos.");
      if (
        data.photo &&
        (typeof data.photo !== "string" ||
          !photoPattern.test(data.photo) ||
          data.photo.length > 700000)
      )
        throw Error("Selecione uma foto PNG, JPEG ou WebP de até 500 KB.");
      if (data.termination) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data.termination))
          throw Error("Data de desligamento inválida.");
        if (!String(data.terminationReason || "").trim())
          throw Error("Informe o motivo do desligamento.");
        if (data.admission && data.termination < data.admission)
          throw Error("O desligamento não pode ser anterior à admissão.");
        data.active = false;
      } else {
        delete data.terminationReason;
        delete data.terminationNotes;
      }
    }
    const catalogField = catalogFields[type];
    let renamedFrom = "";
    if (catalogField) {
      data.name = String(data.name || "").trim();
      if (!data.name || data.name.length > 80)
        throw Error("Informe um nome de até 80 caracteres.");
      const key = data.name.toLocaleLowerCase("pt-BR");
      if (
        entity(type).some(
          (c) => c.id !== data.id && c.name.toLocaleLowerCase("pt-BR") === key,
        )
      )
        throw Error("Já existe um cadastro com esse nome.");
      data.active = data.active !== false;
      const old = data.id && entity(type).find((c) => c.id === data.id);
      if (old && old.name !== data.name) renamedFrom = old.name;
    }
    if (type === "device") {
      data.code = String(data.code || "").trim();
      data.name = String(data.name || "").trim();
      if (!data.code || data.code.length > 40 || !data.name || data.name.length > 80)
        throw Error("Informe o código TMNo e o nome do equipamento.");
      if (entity("device").some((d) => d.id !== data.id && d.code === data.code))
        throw Error("Já existe um equipamento com esse código.");
    }
    if (type === "holiday") {
      data.name = String(data.name || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date || "") || !data.name)
        throw Error("Informe a data e a descrição do feriado.");
      data.recurring = !!data.recurring;
      data.departments = Array.isArray(data.departments)
        ? [
            ...new Set(
              data.departments
                .filter((d) => typeof d === "string" && d.trim())
                .map((d) => d.trim()),
            ),
          ]
        : [];
      const shared = (list = []) =>
        !list.length ||
        !data.departments.length ||
        list.some((d) => data.departments.includes(d));
      const others = entity("holiday").filter(
        (h) => h.id !== data.id && shared(h.departments),
      );
      if (
        others.some(
          (h) =>
            h.date === data.date ||
            (h.date.slice(5) === data.date.slice(5) &&
              (h.recurring || data.recurring) &&
              ((h.recurring && data.recurring) ||
                (h.recurring ? data.date >= h.date : h.date >= data.date))),
        )
      )
        throw Error("Já existe um feriado nessa data.");
      const old = data.id && entity("holiday").find((h) => h.id === data.id);
      if ((old && holidayLocked(old)) || holidayLocked(data))
        throw Error("Competência fechada.");
    }
    if (type === "assignment") {
      if (
        entity("closure").some(
          (c) =>
            c.closed && c.month >= String(data.effective || "").slice(0, 7),
        )
      )
        throw Error(
          "O vínculo afetaria uma competência fechada. Reabra o período antes de alterar.",
        );
      const selectedSchedule = entity("schedule").find(
        (j) => j.id === data.scheduleId,
      );
      if (!selectedSchedule) throw Error("Jornada não encontrada.");
      if (selectedSchedule.kind === "Cíclica" && !validDate(data.cycleStart))
        throw Error("Informe a data de início do ciclo para este funcionário.");
      allowedEmployee(data.employeeId);
      if (data.id) {
        const old = entity("assignment").find((a) => a.id === data.id);
        if (old) allowedEmployee(old.employeeId);
      }
      if (!data.effective || !data.scheduleId)
        throw Error("Informe a data de vigência e a jornada.");
      if (closed(data.effective)) throw Error("Competência fechada.");
    }
    if (
      type === "schedule" &&
      data.id &&
      entity("assignment").some((a) => a.scheduleId === data.id)
    )
      throw Error(
        "Crie uma nova versão desta jornada para preservar o histórico.",
      );
    if (type === "holiday" && holidayLocked(data))
      throw Error("Competência fechada.");
    if (
      type === "employee" &&
      data.id &&
      entity("closure").some((c) => c.closed)
    ) {
      const old = entity("employee").find((e) => e.id === data.id);
      if (
        old &&
        (old.admission !== data.admission ||
          old.termination !== data.termination)
      )
        throw Error(
          "Reabra os períodos fechados antes de alterar datas contratuais.",
        );
    }
    if (
      type === "company" &&
      data.bankStart &&
      !/^\d{4}-\d{2}-\d{2}$/.test(data.bankStart)
    )
      throw Error("Data de início do banco de horas inválida.");
    if (type === "schedule") validateSchedule(data);
    if (type === "reason") validateReason(data);
    if (type === "employee" && !data.id && data.scheduleId) {
      const selectedSchedule = entity("schedule").find(
        (j) => j.id === data.scheduleId,
      );
      if (!selectedSchedule) throw Error("Jornada não encontrada.");
      if (selectedSchedule.kind === "Cíclica" && !validDate(data.cycleStart))
        throw Error("Informe a data de início do ciclo para este funcionário.");
    }
    const id = save(type, data);
    if (renamedFrom) {
      for (const e of entity("employee").filter(
        (e) => e[catalogField] === renamedFrom,
      ))
        save("employee", { ...e, [catalogField]: data.name });
      if (type === "department")
        for (const h of entity("holiday").filter((h) =>
          h.departments?.includes(renamedFrom),
        ))
          save("holiday", {
            ...h,
            departments: h.departments.map((d) =>
              d === renamedFrom ? data.name : d,
            ),
          });
      if (type === "department")
        for (const u of all("SELECT id,departments FROM users")) {
          const list = JSON.parse(u.departments || "[]");
          if (list.includes(renamedFrom))
            run(
              "UPDATE users SET departments=? WHERE id=?",
              JSON.stringify(list.map((d) => (d === renamedFrom ? data.name : d))),
              u.id,
            );
        }
    }
    if (type === "employee" && !data.id && data.scheduleId)
      save("assignment", {
        employeeId: id,
        scheduleId: data.scheduleId,
        effective: data.admission || "2000-01-01",
        cycleStart: data.cycleStart,
      });
    return id;
  }
  if (action === "bankSummary") {
    const state = dataSnapshot();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(p.date || "")
      ? p.date
      : new Date().toLocaleDateString("en-CA");
    if (!state.company.bankEnabled) return { enabled: false, date, rows: [] };
    return {
      enabled: true,
      date,
      rows: state.employees.map((e) => {
        const { balance, pending, start } = bankBalance(state, e, date);
        const entries = bankEntriesOf(state, e.id).filter((b) => b.date <= date);
        return {
          employeeId: e.id,
          balance,
          pending,
          start,
          lastEntry: entries[0] || null,
        };
      }),
    };
  }
  if (action === "bankEntry") {
    requireRole("Administrador", "RH/Gestor");
    allowedEmployee(p.employeeId);
    const state = dataSnapshot();
    if (!state.company.bankEnabled)
      throw Error("Habilite o banco de horas em Configurações.");
    const employee = state.employees.find((e) => e.id === p.employeeId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || ""))
      throw Error("Informe a data do lançamento.");
    if (closed(p.date)) throw Error("Competência fechada.");
    if (!["credit", "debit", "reset"].includes(p.kind))
      throw Error("Tipo de lançamento inválido.");
    const reason = String(p.reason || "").trim();
    if (!reason) throw Error("Informe o motivo do lançamento.");
    let minutes;
    if (p.kind === "reset") {
      minutes = -bankBalance(state, employee, p.date).balance;
      if (!minutes) throw Error("O saldo já está zerado nessa data.");
    } else {
      const value = Number(p.minutes);
      if (!Number.isInteger(value) || value <= 0 || value > 100000)
        throw Error("Informe a quantidade de horas.");
      minutes = p.kind === "debit" ? -value : value;
    }
    return save("bankEntry", {
      employeeId: employee.id,
      date: p.date,
      kind: p.kind,
      minutes,
      reason,
      notes: String(p.notes || "").trim(),
      actor: session.name,
      at: new Date().toISOString(),
    });
  }
  if (action === "cancelBankEntry") {
    requireRole("Administrador", "RH/Gestor");
    const entry = entity("bankEntry").find((b) => b.id === p.id);
    if (!entry || entry.canceled) throw Error("Lançamento não encontrado.");
    allowedEmployee(entry.employeeId);
    if (closed(entry.date)) throw Error("Competência fechada.");
    if (!String(p.reason || "").trim())
      throw Error("Informe o motivo do cancelamento.");
    save("bankEntry", {
      ...entry,
      canceled: true,
      cancelReason: String(p.reason).trim(),
      canceledBy: session.name,
      canceledAt: new Date().toISOString(),
    });
    return true;
  }
  if (action === "remove") {
    requireRole("Administrador");
    const { type, id } = p;
    if (!["department", "sector", "jobTitle", "holiday", "device"].includes(type))
      throw Error("Cadastro inválido.");
    const item = entity(type).find((x) => x.id === id);
    if (!item) throw Error("Cadastro não encontrado.");
    if (type === "holiday") {
      if (holidayLocked(item)) throw Error("Competência fechada.");
    } else if (
      catalogFields[type] &&
      entity("employee").some((e) => e[catalogFields[type]] === item.name)
    )
      throw Error(
        "Este cadastro está em uso por funcionários. Desative-o em vez de excluir.",
      );
    else if (
      type === "department" &&
      entity("holiday").some((h) => h.departments?.includes(item.name))
    )
      throw Error(
        "Este departamento está vinculado a feriados. Ajuste os feriados antes de excluir.",
      );
    run("DELETE FROM entities WHERE id=? AND type=?", id, type);
    audit("Excluir " + type, { previous: JSON.stringify(item) });
    return true;
  }
  if (action === "preview") {
    requireRole("Administrador");
    const selected = await showDialog("showOpenDialog", {
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "Duravell TXT", extensions: ["txt", "TXT"] }],
    });
    if (selected.canceled) return null;
    preview = selected.filePaths.map((file) => ({
      name: path.basename(file),
      records: analyze(parse(fs.readFileSync(file, "utf8"))),
    }));
    return preview.map((f) => ({
      ...f,
      records: f.records.map((r) => ({
        ...r,
        duplicate: !!one("SELECT id FROM punches WHERE id=?", r.key),
      })),
    }));
  }
  if (action === "import") {
    requireRole("Administrador");
    if (!preview.length) throw Error("Selecione e confira os arquivos.");
    db.exec("BEGIN");
    try {
      const results = [];
      for (const file of preview) {
        const id = crypto.randomUUID();
        let inserted = 0,
          duplicates = 0;
        const issues = file.records.filter((r) => r.flags.length).length;
        run(
          "INSERT INTO imports VALUES(?,?,?,?,?,?,?)",
          id,
          file.name,
          new Date().toISOString(),
          file.records.length,
          0,
          0,
          issues,
        );
        for (const r of file.records) {
          if (closed(r.date))
            throw Error("Arquivo contém registros de competência fechada.");
          const res = run(
            "INSERT OR IGNORE INTO punches VALUES(?,?,?,?,?,?)",
            r.key,
            r.TMNo,
            r.EnNo,
            r.DateTime,
            JSON.stringify(r),
            id,
          );
          if (res.changes) inserted++;
          else duplicates++;
        }
        run(
          "UPDATE imports SET inserted=?,duplicates=? WHERE id=?",
          inserted,
          duplicates,
          id,
        );
        results.push({ name: file.name, inserted, duplicates, issues });
        audit("Importação", { id, inserted, duplicates });
      }
      db.exec("COMMIT");
      preview = [];
      return results;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  if (action === "justify") {
    requireRole("Administrador", "RH/Gestor");
    allowedEmployee(p.employeeId);
    const reason = entity("reason").find((r) => r.id === p.reasonId);
    const minutes = Number(p.minutes);
    validateLeave({ ...p, minutes }, reason);
    if (
      entity("closure").some(
        (c) =>
          c.closed &&
          c.month >= p.from.slice(0, 7) &&
          c.month <= p.to.slice(0, 7),
      )
    )
      throw Error(
        "O lançamento afetaria uma competência fechada. Reabra o período antes de alterar.",
      );
    return save("leave", {
      employeeId: p.employeeId,
      reasonId: reason.id,
      reasonName: reason.name,
      reasonCode: reason.code || "",
      mode: reason.mode,
      paid: reason.paid,
      from: p.from,
      to: p.to,
      startTime: reason.mode === "interval" ? p.startTime : undefined,
      endTime: reason.mode === "interval" ? p.endTime : undefined,
      minutes: reason.mode === "hours" ? minutes : undefined,
      notes: p.notes.trim(),
      actor: session.name,
      at: new Date().toISOString(),
      canceled: false,
    });
  }
  if (action === "cancelJustification") {
    requireRole("Administrador", "RH/Gestor");
    const leave = entity("leave").find((l) => l.id === p.id);
    if (!leave) throw Error("Lançamento não encontrado.");
    allowedEmployee(leave.employeeId);
    if (leave.canceled) throw Error("Este lançamento já foi cancelado.");
    if (!p.reason?.trim()) throw Error("Informe o motivo do cancelamento.");
    if (
      entity("closure").some(
        (c) =>
          c.closed &&
          c.month >= leave.from.slice(0, 7) &&
          c.month <= leave.to.slice(0, 7),
      )
    )
      throw Error("Reabra a competência fechada antes de cancelar.");
    return save("leave", {
      ...leave,
      canceled: true,
      canceledBy: session.name,
      canceledAt: new Date().toISOString(),
      cancelReason: p.reason.trim(),
    });
  }
  if (action === "adjust") {
    requireRole("Administrador", "RH/Gestor");
    allowedEmployee(p.employeeId);
    if (closed(p.date)) throw Error("Competência fechada.");
    if (
      !p.reason?.trim() ||
      !p.date ||
      !Array.isArray(p.times) ||
      p.times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))
    )
      throw Error("Informe horários válidos e justificativa.");
    return save("adjustment", {
      ...p,
      confirmed: true,
      actor: session.name,
      at: new Date().toISOString(),
    });
  }
  if (action === "closure") {
    requireRole("Administrador");
    if (!/^\d{4}-\d{2}$/.test(p.month) || !p.reason?.trim())
      throw Error("Competência e justificativa são obrigatórias.");
    if (p.closed) {
      for (const e of entity("employee").filter((e) => e.active !== false)) {
        const end = new Date(
          Number(p.month.slice(0, 4)),
          Number(p.month.slice(5, 7)),
          0,
        ).getDate();
        if (
          report({
            employeeId: e.id,
            from: p.month + "-01",
            to: p.month + "-" + end,
          }).rows.some((r) => r.pending)
        )
          throw Error("Resolva todas as pendências antes de fechar.");
      }
    }
    const previous = entity("closure").find((c) => c.month === p.month);
    return save("closure", { ...p, id: previous?.id, actor: session.name });
  }
  if (action === "user") {
    requireRole("Administrador");
    const previous = p.id ? one("SELECT * FROM users WHERE id=?", p.id) : null;
    if (p.id && !previous) throw Error("Usuário não encontrado.");
    const name = typeof p.name === "string" ? p.name.trim() : "";
    if (
      !name ||
      name.length > 100 ||
      ((!previous || p.password) &&
        (typeof p.password !== "string" || p.password.length < 8)) ||
      !["Administrador", "RH/Gestor", "Funcionário"].includes(p.role)
    )
      throw Error("Usuário, perfil e senha de 8 caracteres são obrigatórios.");
    if (
      p.role === "Funcionário" &&
      !entity("employee").some((e) => e.id === p.employeeId)
    )
      throw Error("Vincule um funcionário.");
    if (
      one(
        "SELECT id FROM users WHERE name=? AND id<>?",
        name,
        previous?.id || "",
      )
    )
      throw Error("Já existe um usuário com esse nome.");
    if (
      previous?.role === "Administrador" &&
      p.role !== "Administrador" &&
      one("SELECT count(*) n FROM users WHERE role='Administrador'").n <= 1
    )
      throw Error("Mantenha pelo menos um administrador no sistema.");
    const photo = p.photo === undefined ? previous?.photo || "" : p.photo;
    if (
      typeof photo !== "string" ||
      (photo &&
        (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(
          photo,
        ) ||
          photo.length > 700000))
    )
      throw Error("Selecione uma foto PNG, JPEG ou WebP de até 500 KB.");
    if (
      !Array.isArray(p.departments || []) ||
      (p.departments || []).some((d) => typeof d !== "string")
    )
      throw Error("Departamentos inválidos.");
    const salt = p.password
      ? crypto.randomBytes(16).toString("hex")
      : previous.salt;
    const password = p.password ? hash(p.password, salt) : previous.password;
    const id = previous?.id || crypto.randomUUID();
    run(
      "INSERT INTO users(id,name,salt,password,role,employeeId,departments,photo) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,salt=excluded.salt,password=excluded.password,role=excluded.role,employeeId=excluded.employeeId,departments=excluded.departments,photo=excluded.photo",
      id,
      name,
      salt,
      password,
      p.role,
      p.employeeId || null,
      JSON.stringify(p.departments || []),
      photo,
    );
    if (id === session.id)
      Object.assign(session, {
        credential: credentialOf(salt),
        name,
        role: p.role,
        employeeId: p.employeeId || null,
        departments: p.departments || [],
        photo,
      });
    audit(previous ? "Usuário atualizado" : "Usuário criado", {
      id,
      name,
      role: p.role,
    });
    return true;
  }
  if (action === "logo") {
    requireRole("Administrador");
    const chosen = await showDialog("showOpenDialog", {
      filters: [
        { name: "Imagem PNG ou JPEG", extensions: ["png", "jpg", "jpeg"] },
      ],
    });
    if (chosen.canceled) return false;
    const file = chosen.filePaths[0];
    const b = fs.readFileSync(file);
    if (b.length > 2 * 1024 * 1024) throw Error("Logotipo deve ter até 2 MB.");
    const mime =
      path.extname(file).toLowerCase() === ".png" ? "image/png" : "image/jpeg";
    const company = entity("company")[0] || {};
    save("company", {
      ...company,
      logo: "data:" + mime + ";base64," + b.toString("base64"),
    });
    return true;
  }
  if (action === "summary") {
    const month = p.month || new Date().toISOString().slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(month)) throw Error("Competência inválida.");
    const end = new Date(
      Number(month.slice(0, 4)),
      Number(month.slice(5, 7)),
      0,
    ).getDate();
    const summaries = scoped(entity("employee")).map((e) => {
      const r = report({
        employeeId: e.id,
        from: month + "-01",
        to: month + "-" + end,
      });
      return {
        name: e.name,
        department: e.department,
        employeeId: e.id,
        pending: r.rows.filter((x) => x.pending).length,
        worked: r.rows.reduce((s, x) => s + (x.worked || 0), 0),
        extra: r.rows.reduce((s, x) => s + (x.extra || 0), 0),
        late: r.rows.reduce((s, x) => s + (x.late || 0), 0),
        abono: r.rows.reduce((s, x) => s + (x.abono || 0), 0),
        absences: r.rows.filter((x) => x.absence && !x.pending).length,
      };
    });
    return summaries;
  }
  if (action === "backup") {
    requireRole("Administrador");
    const s = await showDialog("showSaveDialog", {
      defaultPath: "eponto-backup.sqlite",
      filters: [{ name: "SQLite", extensions: ["sqlite"] }],
    });
    if (s.canceled) return false;
    run("VACUUM INTO ?", s.filePath);
    audit("Backup", { file: s.filePath });
    return true;
  }
  if (action === "restore") {
    requireRole("Administrador");
    const s = await showDialog("showOpenDialog", {
      filters: [{ name: "SQLite", extensions: ["sqlite"] }],
    });
    if (s.canceled) return false;
    const source = s.filePaths[0];
    const check = new DatabaseSync(source, { readOnly: true });
    try {
      if (
        check.prepare("PRAGMA integrity_check").get().integrity_check !==
          "ok" ||
        !check.prepare("SELECT version FROM migrations WHERE version=1").get()
      )
        throw Error("Backup inválido.");
      for (const table of ["users", "entities", "punches", "imports", "audit"])
        check.prepare("SELECT * FROM " + table + " LIMIT 1").all();
    } finally {
      check.close();
    }
    const answer = await showDialog("showMessageBox", {
      type: "warning",
      buttons: ["Cancelar", "Restaurar"],
      defaultId: 0,
      message:
        "Substituir os dados pelo backup? Uma cópia de segurança do banco atual será preservada.",
    });
    if (answer.response !== 1) return false;
    const target =
      process.env.EPONTO_DATA ||
      path.join(app.getPath("userData"), "eponto.sqlite");
    run("VACUUM INTO ?", target + ".before-restore-" + Date.now() + ".sqlite");
    db.close();
    fs.copyFileSync(source, target);
    for (const suffix of ["-wal", "-shm"])
      if (fs.existsSync(target + suffix)) fs.unlinkSync(target + suffix);
    init();
    session = null;
    return true;
  }
  if (action === "reportPreview") {
    if (p.all) {
      requireRole("Administrador", "RH/Gestor");
      const reports = scoped(entity("employee"))
        .filter((e) => !p.department || e.department === p.department)
        .map((e) => report({ ...p, employeeId: e.id }));
      if (!reports.length) throw Error("Nenhum funcionário no filtro.");
      return { html: reportsHTML(reports) };
    }
    return { html: reportHTML(report(p)) };
  }
  if (action === "pdfAll") {
    requireRole("Administrador", "RH/Gestor");
    const reports = scoped(entity("employee"))
      .filter((e) => !p.department || e.department === p.department)
      .map((e) => report({ ...p, employeeId: e.id }));
    if (!reports.length) throw Error("Nenhum funcionário no filtro.");
    return fileDownload(
      "cartoes-ponto.pdf",
      PDF,
      await htmlToPdf(reportsHTML(reports)),
    );
  }
  if (action === "bankDocument") return { html: bankDocument(p).html };
  if (action === "bankPrint") {
    const { html } = bankDocument(p);
    const w = new BrowserWindow({
      show: false,
      webPreferences: { sandbox: true },
    });
    await w.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
    w.webContents.print({ silent: false, printBackground: true }, () =>
      w.destroy(),
    );
    return true;
  }
  if (action === "bankPdf") {
    const { html, file } = bankDocument(p);
    return fileDownload(file, PDF, await htmlToPdf(html));
  }
  if (action === "print") {
    let html;
    if (p.all) {
      requireRole("Administrador", "RH/Gestor");
      const reports = scoped(entity("employee"))
        .filter((e) => !p.department || e.department === p.department)
        .map((e) => report({ ...p, employeeId: e.id }));
      if (!reports.length) throw Error("Nenhum funcionário no filtro.");
      html = reportsHTML(reports);
    } else html = reportHTML(report(p));
    const w = new BrowserWindow({
      show: false,
      webPreferences: { sandbox: true },
    });
    await w.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
    w.webContents.print({ silent: false, printBackground: true }, () =>
      w.destroy(),
    );
    return true;
  }
  if (action === "pdf") {
    const content = report(p);
    return fileDownload(
      `cartao-ponto-${content.from}-a-${content.to}.pdf`,
      PDF,
      await htmlToPdf(reportHTML(content)),
    );
  }
  if (action === "excel") {
    const content = report(p);
    const ExcelJS = require("exceljs");
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet("Cartão");
    sheet.addRow([
      content.company.name || "Empresa",
      content.employee.name,
      fromLabel(p),
    ]);
    sheet.addRow([
      "Data",
      "Marcações",
      "Previstas (min)",
      "Normais (min)",
      "Trabalhadas (min)",
      "Intervalo (min)",
      "Noturnas (min)",
      "Extras (min)",
      "Atrasos (min)",
      "Falta e atraso (min)",
      "Abono (min)",
      "Banco (min)",
      "Saldo (min)",
      "Situação",
      "Observações",
    ]);
    for (const r of content.rows)
      sheet.addRow([
        r.date,
        r.times.join(" / "),
        r.planned,
        r.normal,
        r.worked,
        r.interval,
        r.night,
        r.extra,
        r.late,
        r.missing,
        r.abono,
        r.bank,
        r.balance,
        r.pending ? "Pendente" : r.justificationLabels || "Conferido",
        r.notes,
      ]);
    sheet.columns.forEach((c) => (c.width = 22));
    sheet.getRow(2).font = { bold: true };
    return fileDownload(
      `cartao-ponto-${content.from}-a-${content.to}.xlsx`,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      await book.xlsx.writeBuffer(),
    );
  }
  throw Error("Operação desconhecida.");
}
function automaticBackup() {
  try {
    const company = entity("company")[0];
    if (!company?.autoBackup) return;
    const folder = path.join(app.getPath("userData"), "backups");
    fs.mkdirSync(folder, { recursive: true });
    const name = "eponto-" + new Date().toISOString().slice(0, 10) + ".sqlite";
    if (!fs.existsSync(path.join(folder, name)))
      run("VACUUM INTO ?", path.join(folder, name));
  } catch (e) {
    console.error("Falha no backup automático:", e.message);
  }
}
const fromLabel = (p) => p.from + " a " + p.to;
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
async function requestWithContext(context, action, data) {
  session = context.session;
  preview = context.preview;
  try {
    return await request(action, data);
  } finally {
    context.session = session;
    context.preview = preview;
    session = null;
    preview = [];
  }
}
if (process.env.EPONTO_TEST) {
  module.exports = {
    init,
    request,
    requestWithContext,
    close: () => db.close(),
  };
} else {
  const desktopMode = process.env.EPONTO_DESKTOP === "1";
  if (!process.env.EPONTO_DATA)
    app.setPath("userData", path.join(app.getPath("appData"), "eponto"));
  let tray, localServer;
  let openUrl = process.env.EPONTO_DEV
    ? "http://127.0.0.1:5173"
    : "http://127.0.0.1:17860";
  if (!desktopMode && !app.requestSingleInstanceLock()) app.quit();
  else {
    app.on("second-instance", () => shell.openExternal(openUrl));
    app
      .whenReady()
      .then(async () => {
        init();
        automaticBackup();
        setInterval(automaticBackup, 3600000).unref();
        if (!desktopMode) {
          const { createWebServer } = require("../core/web-server.cjs");
          localServer = createWebServer({
            root: path.join(__dirname, "../dist"),
            execute: requestWithContext,
            devOrigin: process.env.EPONTO_DEV
              ? "http://127.0.0.1:5173"
              : undefined,
          });
          try {
            const url = await localServer.start();
            if (!process.env.EPONTO_DEV) openUrl = url;
          } catch (error) {
            if (error.code === "EADDRINUSE") {
              try {
                if (
                  (await (await fetch("http://127.0.0.1:17860/health")).json())
                    .application === "eponto"
                ) {
                  await shell.openExternal("http://127.0.0.1:17860");
                  app.quit();
                  return;
                }
              } catch {}
            }
            throw error;
          }
          tray = new Tray(path.join(__dirname, "../build/icon.ico"));
          tray.setToolTip("ePonto • Abrir no navegador");
          tray.setContextMenu(
            Menu.buildFromTemplate([
              {
                label: "Abrir ePonto",
                click: () => shell.openExternal(openUrl),
              },
              { type: "separator" },
              { label: "Encerrar ePonto", click: () => app.quit() },
            ]),
          );
          tray.on("double-click", () => shell.openExternal(openUrl));
          await shell.openExternal(openUrl);
          console.log(`ePonto disponível em ${openUrl}`);
          return;
        }
        ipcMain.handle("request", async (_, a, p) => {
          try {
            return { ok: true, data: await request(a, p) };
          } catch (e) {
            return { ok: false, error: e.message };
          }
        });
        win = new BrowserWindow({
          width: 1440,
          height: 940,
          minWidth: 1000,
          minHeight: 700,
          backgroundColor: "#fafbf8",
          icon: path.join(__dirname, "../build/icon.ico"),
          webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        });
        win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
        win.webContents.on("will-navigate", (event, url) => {
          if (url !== win.webContents.getURL()) event.preventDefault();
        });
        if (process.env.EPONTO_DEV) win.loadURL("http://127.0.0.1:5173");
        else win.loadFile(path.join(__dirname, "../dist/index.html"));
      })
      .catch((error) => {
        dialog.showErrorBox("Não foi possível abrir o ePonto", error.message);
        app.quit();
      });
    app.on("window-all-closed", () => {
      if (desktopMode) app.quit();
    });
    app.on("before-quit", () => {
      localServer?.server.close();
      tray?.destroy();
      db?.close();
    });
  }
}
