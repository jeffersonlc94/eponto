const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { parse, analyze, calculate } = require("../core/engine.cjs");
const { daySchedule, validateSchedule } = require("../core/schedules.cjs");
const { reportHTML, reportsHTML } = require("../core/report.cjs");
let db, session, win;
let preview = [];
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
    imports:
      session.role === "Funcionário"
        ? []
        : all("SELECT * FROM imports ORDER BY at DESC"),
    company: entity("company")[0] || {},
    holidays: entity("holiday"),
    closures: entity("closure"),
    users:
      session.role === "Administrador"
        ? all("SELECT id,name,role,employeeId,departments FROM users")
        : [],
    audit:
      session.role === "Administrador"
        ? all("SELECT * FROM audit ORDER BY id DESC LIMIT 300")
        : [],
    devices: entity("device"),
  };
}
function report({ from, to, employeeId }) {
  allowedEmployee(employeeId);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(to) ||
    from > to ||
    Date.parse(to) - Date.parse(from) > 370 * 86400000
  )
    throw Error("Período inválido (máximo 371 dias).");
  const state = dataSnapshot(),
    employee = state.employees.find((e) => e.id === employeeId);
  const rows = [];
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
    const assignment = state.assignments
      .filter((a) => a.employeeId === employee.id && a.effective <= date)
      .sort((a, b) => b.effective.localeCompare(a.effective))[0];
    const scheduleVersion = state.schedules.find(
      (s) => s.id === (assignment?.scheduleId || employee.scheduleId),
    );
    const schedule = daySchedule(scheduleVersion, date);
    const original = state.records.filter(
      (r) => r.EnNo === employee.clockId && r.date === date,
    );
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
      !state.holidays.some((h) => h.date === date);
    const automaticallyComplete =
      !!scheduleVersion?.week &&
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
      holiday: state.holidays.some((h) => h.date === date),
      rest: !expected,
      bank:
        !result.pending && state.company.bankEnabled
          ? state.company.compensateDelays
            ? result.balance
            : result.extra
          : null,
      notes: future
        ? "Dia futuro"
        : adjustment?.reason || original.flatMap((r) => r.flags).join("; "),
      schedule: schedule?.name || "Sem jornada",
      actor: adjustment?.actor || "",
    });
  }
  return {
    employee,
    rows,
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
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL,employeeId TEXT,departments TEXT);
 CREATE TABLE IF NOT EXISTS entities(id TEXT PRIMARY KEY,type TEXT NOT NULL,data TEXT NOT NULL);CREATE INDEX IF NOT EXISTS entity_type ON entities(type);
 CREATE TABLE IF NOT EXISTS imports(id TEXT PRIMARY KEY,name TEXT,at TEXT,total INTEGER,inserted INTEGER,duplicates INTEGER,issues INTEGER);
 CREATE TABLE IF NOT EXISTS punches(id TEXT PRIMARY KEY,device TEXT,employee TEXT,datetime TEXT,data TEXT NOT NULL,importId TEXT REFERENCES imports(id));CREATE INDEX IF NOT EXISTS punch_employee_date ON punches(employee,datetime);
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,actor TEXT,action TEXT,data TEXT,at TEXT);
 CREATE TRIGGER IF NOT EXISTS immutable_punch_update BEFORE UPDATE ON punches BEGIN SELECT RAISE(ABORT,'Marcações originais são imutáveis');END;
 CREATE TRIGGER IF NOT EXISTS immutable_punch_delete BEFORE DELETE ON punches BEGIN SELECT RAISE(ABORT,'Marcações originais são imutáveis');END;`);
}
async function request(action, p = {}) {
  if (action === "status")
    return { setup: !one("SELECT id FROM users LIMIT 1"), session };
  if (action === "setup") {
    if (one("SELECT id FROM users LIMIT 1"))
      throw Error("Administrador já criado.");
    if (!p.name?.trim() || p.password?.length < 10)
      throw Error("Informe usuário e senha com pelo menos 10 caracteres.");
    const salt = crypto.randomBytes(16).toString("hex");
    run(
      "INSERT INTO users VALUES(?,?,?,?,?,?,?)",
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
    if (!p.code || !p.name || p.password?.length < 10)
      throw Error(
        "Informe o código de recuperação, usuário e senha de 10 caracteres.",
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
    const u = one("SELECT * FROM users WHERE name=?", p.name || "");
    if (
      !u ||
      !crypto.timingSafeEqual(
        Buffer.from(u.password, "hex"),
        Buffer.from(hash(p.password || "", u.salt), "hex"),
      )
    )
      throw Error("Usuário ou senha inválidos.");
    session = {
      id: u.id,
      name: u.name,
      role: u.role,
      employeeId: u.employeeId,
      departments: JSON.parse(u.departments || "[]"),
    };
    audit("Login", {});
    return session;
  }
  if (!session) throw Error("Entre no sistema.");
  if (action === "logout") {
    session = null;
    return true;
  }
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
      ].includes(type)
    )
      throw Error("Cadastro inválido.");
    requireRole("Administrador", ...(type === "employee" ? ["RH/Gestor"] : []));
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
      if (!entity("schedule").some((j) => j.id === data.scheduleId))
        throw Error("Jornada não encontrada.");
      allowedEmployee(data.employeeId);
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
    if (type === "holiday" && closed(data.date))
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
    if (type === "schedule") validateSchedule(data);
    const id = save(type, data);
    if (type === "employee" && !data.id && data.scheduleId)
      save("assignment", {
        employeeId: id,
        scheduleId: data.scheduleId,
        effective: data.admission || "2000-01-01",
      });
    return id;
  }
  if (action === "preview") {
    requireRole("Administrador");
    const selected = await dialog.showOpenDialog(win, {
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
    if (
      !p.name ||
      p.password?.length < 10 ||
      !["Administrador", "RH/Gestor", "Funcionário"].includes(p.role)
    )
      throw Error("Usuário, perfil e senha de 10 caracteres são obrigatórios.");
    if (
      p.role === "Funcionário" &&
      !entity("employee").some((e) => e.id === p.employeeId)
    )
      throw Error("Vincule um funcionário.");
    const salt = crypto.randomBytes(16).toString("hex");
    run(
      "INSERT INTO users VALUES(?,?,?,?,?,?,?)",
      crypto.randomUUID(),
      p.name,
      salt,
      hash(p.password, salt),
      p.role,
      p.employeeId || null,
      JSON.stringify(p.departments || []),
    );
    audit("Usuário criado", { name: p.name, role: p.role });
    return true;
  }
  if (action === "logo") {
    requireRole("Administrador");
    const chosen = await dialog.showOpenDialog(win, {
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
        absences: r.rows.filter((x) => x.absence && !x.pending).length,
      };
    });
    return summaries;
  }
  if (action === "backup") {
    requireRole("Administrador");
    const s = await dialog.showSaveDialog(win, {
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
    const s = await dialog.showOpenDialog(win, {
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
    const answer = await dialog.showMessageBox(win, {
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
    const out = await dialog.showSaveDialog(win, {
      defaultPath: "cartoes-ponto.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (out.canceled) return false;
    const w = new BrowserWindow({
      show: false,
      webPreferences: { sandbox: true },
    });
    try {
      await w.loadURL(
        "data:text/html;charset=utf-8," +
          encodeURIComponent(reportsHTML(reports)),
      );
      fs.writeFileSync(
        out.filePath,
        await w.webContents.printToPDF({
          pageSize: "A4",
          printBackground: true,
        }),
      );
    } finally {
      w.destroy();
    }
    return true;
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
    const out = await dialog.showSaveDialog(win, {
      defaultPath: "cartao-ponto.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (out.canceled) return false;
    const html = reportHTML(content);
    const w = new BrowserWindow({
      show: false,
      webPreferences: { sandbox: true },
    });
    try {
      await w.loadURL(
        "data:text/html;charset=utf-8," + encodeURIComponent(html),
      );
      fs.writeFileSync(
        out.filePath,
        await w.webContents.printToPDF({
          pageSize: "A4",
          printBackground: true,
        }),
      );
    } finally {
      w.destroy();
    }
    return true;
  }
  if (action === "excel") {
    const content = report(p);
    const out = await dialog.showSaveDialog(win, {
      defaultPath: "cartao-ponto.xlsx",
      filters: [{ name: "Excel", extensions: ["xlsx"] }],
    });
    if (out.canceled) return false;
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
        r.bank,
        r.balance,
        r.pending ? "Pendente" : "Conferido",
        r.notes,
      ]);
    sheet.columns.forEach((c) => (c.width = 22));
    sheet.getRow(2).font = { bold: true };
    await book.xlsx.writeFile(out.filePath);
    return true;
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
if (process.env.EPONTO_TEST) {
  module.exports = { init, request, close: () => db.close() };
} else
  app.whenReady().then(() => {
    init();
    automaticBackup();
    setInterval(automaticBackup, 3600000).unref();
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
      backgroundColor: "#f4f7fb",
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
  });
app.on("window-all-closed", () => {
  db?.close();
  app.quit();
});
