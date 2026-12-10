const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Module = require("node:module");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eponto-test-"));
process.env.EPONTO_TEST = "1";
process.env.EPONTO_DATA = path.join(dir, "test.sqlite");
let selected = path.join(__dirname, "fixtures/AGL_001.TXT"),
  savePath = path.join(dir, "backup.sqlite");
let pdfHTML = "";
const loader = Module._load;
Module._load = function (name, ...args) {
  if (name === "electron")
    return {
      app: { on: () => {}, getPath: () => dir },
      ipcMain: {},
      dialog: {
        showOpenDialog: async () => ({
          canceled: false,
          filePaths: [selected],
        }),
        showSaveDialog: async () => ({ canceled: false, filePath: savePath }),
        showMessageBox: async () => ({ response: 1 }),
      },
      BrowserWindow: class {
        webContents = { printToPDF: async () => Buffer.from("%PDF test") };
        async loadURL(url) {
          pdfHTML = decodeURIComponent(url);
        }
        destroy() {}
      },
    };
  return loader.call(this, name, ...args);
};
const service = require("../electron/main.cjs");
Module._load = loader;
service.init();
const call = async (action, data) => {
  const result = await service.request(action, data);
  if (action === "login") {
    const terms = require("../core/terms.cjs");
    await service.request("acceptTerms", {
      version: terms.version,
      documentHash: terms.documentHash,
      fullName: "Pessoa fictícia de teste",
      cpf: "12345678909",
      agreed: true,
    });
  }
  return result;
};
after(() => {
  service.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
test("fluxo integrado SQLite, importação idempotente, histórico, exportação e permissões", async () => {
  assert.equal((await call("status")).setup, true);
  await assert.rejects(call("state"), /Entre/);
  const setup = await call("setup", {
    name: "admin",
    password: "test-123456789",
  });
  await assert.rejects(
    call("recover", {
      name: "admin",
      password: "test-123456789",
      code: "incorreto",
    }),
    /inválido/,
  );
  const recovered = await call("recover", {
    name: "admin",
    password: "test-123456789",
    code: setup.recoveryCode,
  });
  assert.notEqual(recovered.recoveryCode, setup.recoveryCode);
  await assert.rejects(
    call("recover", {
      name: "admin",
      password: "test-123456789",
      code: setup.recoveryCode,
    }),
    /inválido/,
  );
  await assert.rejects(
    call("setup", { name: "outro", password: "12345678901" }),
  );
  await assert.rejects(call("login", { name: "admin", password: "errada" }));
  await call("login", { name: "admin", password: "test-123456789" });
  const schedule = await call("save", {
    type: "schedule",
    data: {
      name: "Comercial",
      start: "08:00",
      breakStart: "12:00",
      breakEnd: "14:00",
      end: "18:00",
      days: [1, 2, 3, 4, 5],
      tolerance: 0,
    },
  });
  const employee = await call("save", {
    type: "employee",
    data: {
      name: "Funcionário teste",
      clockId: "1",
      admission: "2026-01-01",
      department: "Produção",
      scheduleId: schedule,
    },
  });
  const other = await call("save", {
    type: "employee",
    data: {
      name: "Nei",
      clockId: "2",
      department: "Outro",
      scheduleId: schedule,
    },
  });
  let preview = await call("preview");
  assert.equal(preview[0].records.length, 16);
  let imported = await call("import");
  assert.equal(imported[0].inserted, 16);
  await call("preview");
  imported = await call("import");
  assert.equal(imported[0].inserted, 0);
  assert.equal(imported[0].duplicates, 16);
  let state = await call("state");
  assert.equal(state.records.length, 16);
  assert.equal(state.imports.length, 2);
  let report = await call("report", {
    employeeId: employee,
    from: "2026-10-21",
    to: "2026-10-21",
  });
  assert.equal(report.rows[0].pending, true);
  await assert.rejects(
    call("adjust", {
      employeeId: employee,
      date: "2026-10-21",
      times: ["08:00", "18:00"],
      reason: "",
    }),
    /justificativa/,
  );
  await call("adjust", {
    employeeId: employee,
    date: "2026-10-21",
    times: ["08:15", "12:00", "14:00", "18:30"],
    reason: "Conferência das batidas com responsável",
  });
  report = await call("report", {
    employeeId: employee,
    from: "2026-10-21",
    to: "2026-10-21",
  });
  assert.equal(report.rows[0].worked, 495);
  assert.equal((await call("state")).records.length, 16);
  const excel = await call("excel", {
    employeeId: employee,
    from: "2026-10-21",
    to: "2026-10-21",
  });
  assert.equal(excel.file, "cartao-ponto-2026-10-21-a-2026-10-21.xlsx");
  assert.ok(Buffer.from(excel.base64, "base64").length > 1000);
  const pdf = await call("pdf", {
    employeeId: employee,
    from: "2026-10-21",
    to: "2026-10-21",
  });
  assert.equal(pdf.mime, "application/pdf");
  assert.equal(Buffer.from(pdf.base64, "base64").subarray(0, 4).toString(), "%PDF");
  assert.ok(pdfHTML.includes("Funcionário teste"));
  assert.ok(pdfHTML.includes("08:15"));
  const viewer = await call("reportPreview", {
    employeeId: employee,
    from: "2026-10-21",
    to: "2026-10-21",
  });
  assert.ok(viewer.html.includes("Jornada contratual"));
  assert.ok(viewer.html.includes("08:15"));
  const schedule2 = await call("save", {
    type: "schedule",
    data: {
      name: "Reduzida",
      start: "08:00",
      end: "12:00",
      days: [1, 2, 3, 4, 5],
    },
  });
  await call("save", {
    type: "assignment",
    data: {
      employeeId: employee,
      scheduleId: schedule2,
      effective: "2026-11-01",
    },
  });
  report = await call("report", {
    employeeId: employee,
    from: "2026-10-21",
    to: "2026-10-21",
  });
  assert.equal(report.rows[0].planned, 480);
  report = await call("report", {
    employeeId: employee,
    from: "2026-11-02",
    to: "2026-11-02",
  });
  assert.equal(report.rows[0].planned, 240);
  await call("closure", {
    month: "2026-12",
    closed: true,
    reason: "Conferência mensal",
  });
  await assert.rejects(
    call("adjust", {
      employeeId: employee,
      date: "2026-12-01",
      times: [],
      reason: "Teste",
    }),
    /fechada/,
  );
  await call("closure", {
    month: "2026-12",
    closed: false,
    reason: "Revisão autorizada",
  });
  savePath = path.join(dir, "backup.sqlite");
  await call("backup");
  assert.ok(fs.statSync(savePath).size > 0);
  await call("user", {
    name: "func",
    password: "func-123456789",
    role: "Funcionário",
    employeeId: employee,
  });
  await call("user", {
    name: "gestor",
    password: "gestor-123456789",
    role: "RH/Gestor",
    departments: ["Produção"],
  });
  await call("logout");
  await call("login", { name: "func", password: "func-123456789" });
  state = await call("state");
  assert.equal(state.employees.length, 1);
  assert.ok(state.records.every((r) => r.EnNo === "1"));
  assert.equal(state.audit.length, 0);
  await assert.rejects(
    call("report", { employeeId: other, from: "2026-10-01", to: "2026-10-31" }),
    /acesso/,
  );
  await assert.rejects(call("backup"), /autorizada/);
  await assert.rejects(
    call("reportPreview", { all: true, from: "2026-10-01", to: "2026-10-31" }),
    /autorizada/,
  );
  await assert.rejects(
    call("reportPreview", {
      employeeId: other,
      from: "2026-10-01",
      to: "2026-10-31",
    }),
    /acesso/,
  );
  await assert.rejects(
    call("save", {
      type: "employee",
      data: { name: "Intruso", clockId: "99" },
    }),
    /autorizada/,
  );
  await call("logout");
  await call("login", { name: "gestor", password: "gestor-123456789" });
  assert.equal((await call("state")).employees.length, 1);
  await assert.rejects(
    call("adjust", {
      employeeId: other,
      date: "2026-10-01",
      times: [],
      reason: "Teste",
    }),
    /acesso/,
  );
  await call("logout");
  await call("login", { name: "admin", password: "test-123456789" });
  selected = savePath;
  await call("restore");
  assert.equal((await call("status")).session, null);
  await call("login", { name: "admin", password: "test-123456789" });
  assert.equal((await call("state")).records.length, 16);
});

test("ciclo 12×36: vínculos individuais, apuração, feriado, histórico, cartão e restauração", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  const scheduleId = await call("save", {
    type: "schedule",
    data: {
      name: "Vigilantes 12×36",
      kind: "Cíclica",
      cycleStart: "2026-10-01",
      cycle: [
        { day: 0, times: ["08:00", "20:00"], compensated: true },
        { day: 1, times: [] },
      ],
    },
  });
  await assert.rejects(
    call("save", {
      type: "employee",
      data: { name: "Sem início", clockId: "9000", scheduleId },
    }),
    /início do ciclo/,
  );
  const a = await call("save", {
    type: "employee",
    data: {
      name: "Vigilante A",
      clockId: "9001",
      scheduleId,
      cycleStart: "2026-10-01",
      admission: "2026-10-01",
    },
  });
  const b = await call("save", {
    type: "employee",
    data: {
      name: "Vigilante B",
      clockId: "9002",
      scheduleId,
      cycleStart: "2026-10-02",
      admission: "2026-10-01",
    },
  });
  await call("save", {
    type: "holiday",
    data: { name: "Feriado teste", date: "2026-10-01" },
  });
  const params = { from: "2026-10-01", to: "2026-10-08" };
  let ar = await call("report", { employeeId: a, ...params });
  let br = await call("report", { employeeId: b, ...params });
  assert.deepEqual(
    ar.rows.map((r) => r.planned),
    [720, 0, 720, 0, 720, 0, 720, 0],
  );
  assert.deepEqual(
    br.rows.map((r) => r.planned),
    [0, 720, 0, 720, 0, 720, 0, 720],
  );
  assert.equal(ar.rows[0].absence, true);
  assert.equal(br.rows[0].rest, true);
  await call("adjust", {
    employeeId: a,
    date: "2026-10-01",
    times: ["08:00", "20:00"],
    reason: "Conferência do plantão",
  });
  ar = await call("report", { employeeId: a, ...params });
  assert.equal(ar.rows[0].worked, 720);
  assert.equal(ar.rows[0].normal, 720);
  selected = path.join(dir, "plantao-ciclico.txt");
  fs.writeFileSync(
    selected,
    "No\tTMNo\tEnNo\tName\tGMNo\tMode\tDateTime\n1\t1\t9001\t\t0\t1\t2026/10/03 08:00:00\n2\t1\t9001\t\t0\t1\t2026/10/03 20:00:00\n",
  );
  await call("preview");
  await call("import");
  ar = await call("report", { employeeId: a, ...params });
  assert.equal(ar.rows[2].pending, false);
  assert.equal(ar.rows[2].worked, 720);
  assert.equal(ar.rows[2].normal, 720);
  await assert.rejects(
    call("save", {
      type: "assignment",
      data: { employeeId: b, scheduleId, effective: "2026-10-05" },
    }),
    /início do ciclo/,
  );
  await call("save", {
    type: "assignment",
    data: {
      employeeId: b,
      scheduleId,
      effective: "2026-10-05",
      cycleStart: "2026-10-05",
    },
  });
  br = await call("report", { employeeId: b, ...params });
  assert.deepEqual(
    br.rows.map((r) => r.planned),
    [0, 720, 0, 720, 720, 0, 720, 0],
  );
  const preview = await call("reportPreview", { employeeId: a, ...params });
  assert.ok(preview.html.includes("Ciclo de 2 dias"));
  assert.ok(preview.html.includes("Dia 1: 01/10/2026"));
  assert.ok(preview.html.includes("Dia 2"));
  savePath = path.join(dir, "cyclic-backup.sqlite");
  await call("backup");
  selected = savePath;
  await call("restore");
  await call("login", { name: "admin", password: "test-123456789" });
  const restored = await call("report", { employeeId: b, ...params });
  assert.deepEqual(
    restored.rows.map((r) => r.planned),
    br.rows.map((r) => r.planned),
  );
});

test("dados DEMO preenchem relatórios com atrasos, extras, faltas, pendências e vigilantes alternados sem duplicar", async () => {
  const { seedDemo } = require("../scripts/seed-demo.cjs");
  const options = {
    database: process.env.EPONTO_DATA,
    from: "2026-10-01",
    to: "2026-10-24",
    outputDir: path.join(dir, "demo"),
  };
  const seeded = seedDemo(options);
  assert.equal(seeded.employees, 6);
  assert.ok(seeded.punches > 300);
  assert.ok(fs.existsSync(seeded.backupPath));
  const state = await call("state");
  const getReport = (name) =>
    call("report", {
      employeeId: state.employees.find((e) => e.name.startsWith(name)).id,
      from: options.from,
      to: options.to,
    });
  const ana = await getReport("Ana Martins");
  const bruno = await getReport("Bruno Costa");
  const carla = await getReport("Carla Souza");
  const diego = await getReport("Diego Almeida");
  const joao = await getReport("João Pereira");
  const pedro = await getReport("Pedro Santos");
  assert.equal(ana.rows.find((r) => r.date === "2026-10-05").worked, 480);
  assert.equal(bruno.rows.find((r) => r.date === "2026-10-05").late, 18);
  assert.equal(bruno.rows.find((r) => r.date === "2026-10-07").extra, 45);
  assert.equal(bruno.rows.find((r) => r.date === "2026-10-14").absence, true);
  assert.equal(carla.rows.find((r) => r.date === "2026-10-22").pending, true);
  assert.equal(diego.rows.find((r) => r.date === "2026-10-10").pending, true);
  assert.ok(joao.rows.every((r, i) => r.rest !== pedro.rows[i].rest));
  assert.equal(seedDemo(options).alreadyCreated, true);
  assert.equal((await call("state")).records.length, state.records.length);
  const preview = await call("reportPreview", {
    employeeId: ana.employee.id,
    from: options.from,
    to: options.to,
  });
  assert.ok(preview.html.includes("Ana Martins [DEMO]"));
});

test("justificativas: férias inclusivas, abono parcial, histórico, fechamento, exportação e permissões", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  let state = await call("state");
  assert.ok(state.reasons.some((r) => r.id === "reason-vacation"));
  const scheduleId = state.schedules.find(
    (s) => s.name === "Comercial 44h [DEMO]",
  ).id;
  const employeeId = await call("save", {
    type: "employee",
    data: {
      name: "Teste de afastamentos",
      clockId: "92001",
      department: "Produção",
      admission: "2026-10-01",
      scheduleId,
    },
  });
  const reportDay = async (date) =>
    (await call("report", { employeeId, from: date, to: date })).rows[0];
  const vacation = await call("justify", {
    employeeId,
    reasonId: "reason-vacation",
    from: "2026-10-02",
    to: "2026-10-05",
    notes: "Férias programadas teste",
  });
  const r = await call("report", {
    employeeId,
    from: "2026-10-02",
    to: "2026-10-05",
  });
  assert.deepEqual(
    r.rows.map((x) => x.abono),
    [480, 240, 0, 480],
  );
  assert.ok(
    r.rows.every((x) => x.missing === 0 && x.worked === 0 && !x.absence),
  );
  const vacationReason = state.reasons.find((r) => r.id === "reason-vacation");
  await call("save", {
    type: "reason",
    data: { ...vacationReason, paid: false, name: "Férias novas regras" },
  });
  assert.equal((await reportDay("2026-10-02")).abono, 480);
  assert.equal((await reportDay("2026-10-02")).justificationLabels, "Férias");
  const html = (
    await call("reportPreview", {
      employeeId,
      from: "2026-10-02",
      to: "2026-10-05",
    })
  ).html;
  assert.ok(html.includes("Abono"));
  assert.ok(html.includes("Férias programadas teste"));
  await call("cancelJustification", {
    id: vacation,
    reason: "Correção do período de férias",
  });
  assert.equal((await reportDay("2026-10-02")).missing, 480);
  assert.ok(
    (await call("state")).leaves.find((l) => l.id === vacation).canceled,
  );
  await call("adjust", {
    employeeId,
    date: "2026-10-06",
    times: ["08:00", "12:00"],
    reason: "Batidas da manhã conferidas",
  });
  await call("justify", {
    employeeId,
    reasonId: "reason-hours",
    from: "2026-10-06",
    to: "2026-10-06",
    minutes: 240,
    notes: "Reunião escolar",
  });
  const partial = await reportDay("2026-10-06");
  assert.equal(partial.abono, 240);
  assert.equal(partial.worked, 240);
  assert.equal(partial.missing, 0);
  selected = path.join(dir, "abono-parcial-original.txt");
  fs.writeFileSync(
    selected,
    "No\tTMNo\tEnNo\tName\tGMNo\tMode\tDateTime\n1\t1\t92001\t\t0\t1\t2026/10/09 08:00:00\n2\t1\t92001\t\t0\t1\t2026/10/09 12:00:00\n",
  );
  await call("preview");
  await call("import");
  assert.equal((await reportDay("2026-10-09")).pending, true);
  const originalAbono = await call("justify", {
    employeeId,
    reasonId: "reason-hours",
    from: "2026-10-09",
    to: "2026-10-09",
    minutes: 240,
    notes: "Reunião escolar com batidas reais de manhã",
  });
  const originalPartial = await reportDay("2026-10-09");
  assert.equal(originalPartial.pending, false);
  assert.equal(originalPartial.abono, 240);
  assert.equal(originalPartial.worked, 240);
  assert.equal(originalPartial.missing, 0);
  await call("cancelJustification", {
    id: originalAbono,
    reason: "Teste de retorno à revisão",
  });
  assert.equal((await reportDay("2026-10-09")).pending, true);
  await call("adjust", {
    employeeId,
    date: "2026-10-07",
    times: ["10:00", "12:00", "14:00", "16:00"],
    reason: "Conferido",
  });
  for (let i = 0; i < 2; i++)
    await call("justify", {
      employeeId,
      reasonId: "reason-period",
      from: "2026-10-07",
      to: "2026-10-07",
      startTime: "16:00",
      endTime: "18:00",
      notes: "Período autorizado",
    });
  const interval = await reportDay("2026-10-07");
  assert.equal(interval.abono, 120);
  assert.equal(interval.missing, 120);
  assert.equal(interval.late, 120);
  assert.equal(interval.early, 0);
  await assert.rejects(
    call("justify", {
      employeeId,
      reasonId: "reason-hours",
      from: "2026-10-07",
      to: "2026-10-08",
      minutes: 240,
      notes: "Teste",
    }),
    /único dia/,
  );
  await call("justify", {
    employeeId,
    reasonId: "reason-medical",
    from: "2026-11-02",
    to: "2026-11-03",
    notes: "Atestado futuro",
  });
  await call("closure", {
    month: "2026-11",
    closed: true,
    reason: "Teste de bloqueio",
  });
  await assert.rejects(
    call("justify", {
      employeeId,
      reasonId: "reason-medical",
      from: "2026-10-31",
      to: "2026-11-01",
      notes: "Cruza competência",
    }),
    /fechada/,
  );
  const futureLeave = (await call("state")).leaves.find(
    (l) => l.notes === "Atestado futuro",
  );
  await assert.rejects(
    call("cancelJustification", { id: futureLeave.id, reason: "Teste" }),
    /fechada/,
  );
  await call("closure", {
    month: "2026-11",
    closed: false,
    reason: "Fim do teste",
  });
  await call("user", {
    name: "gestor-just",
    password: "gestor-123456789",
    role: "RH/Gestor",
    departments: ["Produção"],
  });
  await call("user", {
    name: "func-just",
    password: "func-123456789",
    role: "Funcionário",
    employeeId: state.employees.find((e) => e.department === "Outro").id,
  });
  await call("login", { name: "gestor-just", password: "gestor-123456789" });
  const outside = state.employees.find((e) => e.department === "Outro");
  await assert.rejects(
    call("justify", {
      employeeId: outside.id,
      reasonId: "reason-medical",
      from: "2026-10-02",
      to: "2026-10-02",
      notes: "Teste",
    }),
    /acesso/,
  );
  await assert.rejects(
    call("save", {
      type: "reason",
      data: { name: "Motivo restrito", mode: "days", active: true, paid: true },
    }),
    /autorizada/,
  );
  await call("justify", {
    employeeId,
    reasonId: "reason-medical",
    from: "2026-10-08",
    to: "2026-10-08",
    notes: "Atestado por gestor autorizado",
  });
  await call("login", { name: "func-just", password: "func-123456789" });
  assert.ok(
    (await call("state")).leaves.every((l) => l.employeeId !== employeeId),
  );
  await assert.rejects(
    call("justify", {
      employeeId,
      reasonId: "reason-medical",
      from: "2026-10-08",
      to: "2026-10-08",
      notes: "Sem permissão",
    }),
    /autorizada/,
  );
  await call("login", { name: "admin", password: "test-123456789" });
});

test("usuários permitem editar nome, perfil, senha e foto sem expor credenciais", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  const admin = (await call("state")).users.find((u) => u.name === "admin");
  await assert.rejects(
    call("user", { ...admin, role: "RH/Gestor" }),
    /pelo menos um administrador/,
  );
  await call("user", {
    name: "foto-teste",
    password: "FotoTeste123",
    role: "RH/Gestor",
    departments: [],
  });
  const user = (await call("state")).users.find((u) => u.name === "foto-teste");
  const photo =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=";
  await call("user", {
    ...user,
    name: "foto-editada",
    photo,
    departments: ["Portaria"],
    password: "",
  });
  const edited = (await call("state")).users.find((u) => u.id === user.id);
  assert.equal(edited.photo, photo);
  assert.deepEqual(edited.departments, ["Portaria"]);
  assert.equal(edited.password, undefined);
  assert.equal(edited.salt, undefined);
  await assert.rejects(
    call("user", { ...edited, photo: "data:image/svg+xml;base64,PHN2Zz4=" }),
    /foto PNG/,
  );
  await assert.rejects(
    call("user", { ...edited, password: "123" }),
    /8 caracteres/,
  );
  await assert.rejects(call("user", { ...edited, name: "admin" }), /Já existe/);
  await assert.rejects(
    call("user", { ...edited, id: "inexistente" }),
    /não encontrado/,
  );
  const session = await call("login", {
    name: "foto-editada",
    password: "FotoTeste123",
  });
  assert.equal(session.photo, photo);
  await assert.rejects(call("user", { ...edited, photo: "" }), /não autorizada/);
  await call("login", { name: "admin", password: "test-123456789" });
  await call("user", { ...edited, password: "NovaFoto123", photo: "" });
  await assert.rejects(
    call("login", { name: "foto-editada", password: "FotoTeste123" }),
    /senha inválidos/,
  );
  assert.equal(
    (await call("login", { name: "foto-editada", password: "NovaFoto123" }))
      .photo,
    "",
  );
  await call("login", { name: "admin", password: "test-123456789" });
});

test("termos exigem aceite explícito, guardam versão e integridade por conta e persistem no login", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  await call("user", {
    name: "termos-teste",
    password: "SenhaTermos123",
    role: "RH/Gestor",
    departments: [],
  });
  const raw = service.request;
  await raw("logout");
  const login = await raw("login", {
    name: "termos-teste",
    password: "SenhaTermos123",
  });
  assert.equal(login.termsAccepted, false);
  await assert.rejects(raw("state"), /termos de uso/);
  const terms = await raw("terms");
  assert.equal(terms.license, "MIT");
  assert.equal(terms.sections.length, 3);
  assert.ok(terms.licenseText.includes("and/or sell"));
  assert.ok(terms.licenseText.includes("WITHOUT WARRANTY OF ANY KIND"));
  assert.ok(!terms.text.includes("É proibido vender"));
  assert.equal(terms.consent, undefined);
  const data = {
    version: terms.version,
    documentHash: terms.documentHash,
    fullName: "Usuário fictício de consentimento",
    cpf: "123.456.789-09",
    agreed: true,
  };
  await assert.rejects(
    raw("acceptTerms", { ...data, agreed: false }),
    /concordância/,
  );
  await assert.rejects(
    raw("acceptTerms", { ...data, version: "desatualizada" }),
    /concordância/,
  );
  await assert.rejects(
    raw("acceptTerms", { ...data, documentHash: "alterado" }),
    /concordância/,
  );
  await assert.rejects(
    raw("acceptTerms", { ...data, fullName: " " }),
    /concordância/,
  );
  for (const cpf of [undefined, "11111111111", "12345678900", "1234567890"]) {
    await assert.rejects(raw("acceptTerms", { ...data, cpf }), /CPF válido/);
  }
  const record = await raw("acceptTerms", data);
  assert.equal(record.cpfMasked, "***.***.***-09");
  assert.equal(record.cpf, undefined);
  assert.equal(record.fullName, data.fullName);
  assert.equal(record.documentHash, terms.documentHash);
  assert.deepEqual(
    await raw("acceptTerms", { ...data, fullName: "Outro nome" }),
    record,
  );
  assert.ok((await raw("state")).employees.length > 0);
  await raw("logout");
  assert.equal(
    (await raw("login", { name: "termos-teste", password: "SenhaTermos123" }))
      .termsAccepted,
    true,
  );
  assert.equal((await raw("terms")).consent.fullName, data.fullName);
  await call("login", { name: "admin", password: "test-123456789" });
});
test("cadastros auxiliares, foto e desligamento do funcionário", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  const department = await call("save", {
    type: "department",
    data: { name: "Logística teste" },
  });
  await assert.rejects(
    call("save", { type: "department", data: { name: " logística TESTE " } }),
    /Já existe/,
  );
  await call("save", { type: "sector", data: { name: "Expedição teste" } });
  await call("save", { type: "jobTitle", data: { name: "Conferente teste" } });
  const unused = await call("save", {
    type: "jobTitle",
    data: { name: "Temporário teste" },
  });
  const photo =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=";
  await assert.rejects(
    call("save", {
      type: "employee",
      data: { name: "Foto inválida", clockId: "99120", photo: "javascript:x" },
    }),
    /foto/,
  );
  const id = await call("save", {
    type: "employee",
    data: {
      name: "Pessoa cadastro teste",
      clockId: "99121",
      department: "Logística teste",
      sector: "Expedição teste",
      job: "Conferente teste",
      admission: "2026-01-05",
      photo,
      active: true,
    },
  });
  const find = async () =>
    (await call("state")).employees.find((e) => e.id === id);
  const employee = await find();
  assert.equal(employee.photo, photo);
  assert.equal(employee.sector, "Expedição teste");
  await assert.rejects(
    call("save", {
      type: "employee",
      data: { ...employee, termination: "2026-03-10" },
    }),
    /motivo do desligamento/,
  );
  await assert.rejects(
    call("save", {
      type: "employee",
      data: {
        ...employee,
        termination: "2025-12-31",
        terminationReason: "Pedido de demissão",
      },
    }),
    /anterior à admissão/,
  );
  await call("save", {
    type: "employee",
    data: {
      ...employee,
      termination: "2026-03-10",
      terminationReason: "Pedido de demissão",
      terminationNotes: "Aviso cumprido",
      active: true,
    },
  });
  const dismissed = await find();
  assert.equal(dismissed.active, false);
  assert.equal(dismissed.terminationReason, "Pedido de demissão");
  await call("save", {
    type: "department",
    data: { id: department, name: "Logística renomeada" },
  });
  assert.equal((await find()).department, "Logística renomeada");
  await assert.rejects(
    call("remove", { type: "department", id: department }),
    /em uso/,
  );
  assert.equal(await call("remove", { type: "jobTitle", id: unused }), true);
  assert.ok(
    !(await call("state")).jobTitles.some((j) => j.id === unused),
  );
  const holiday = await call("save", {
    type: "holiday",
    data: { date: "2026-12-25", name: "Natal teste" },
  });
  await assert.rejects(
    call("save", {
      type: "holiday",
      data: { date: "2026-12-25", name: "Duplicado" },
    }),
    /Já existe um feriado/,
  );
  assert.equal(await call("remove", { type: "holiday", id: holiday }), true);
});
test("feriado que repete todo ano vale a partir do ano cadastrado", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  const employee = (await call("state")).employees.find(
    (e) => !e.termination && !e.admission,
  );
  const id = await call("save", {
    type: "holiday",
    data: { date: "2026-08-15", name: "Padroeira teste", recurring: true },
  });
  const day = async (date) =>
    (await call("report", { employeeId: employee.id, from: date, to: date }))
      .rows[0];
  const next = await day("2028-08-15");
  assert.equal(next.holiday, true);
  assert.equal(next.holidayName, "Padroeira teste");
  assert.equal((await day("2025-08-15")).holiday, false);
  await assert.rejects(
    call("save", {
      type: "holiday",
      data: { date: "2029-08-15", name: "Duplicado" },
    }),
    /Já existe um feriado/,
  );
  await assert.rejects(
    call("save", {
      type: "holiday",
      data: { date: "2024-08-15", name: "Outro recorrente", recurring: true },
    }),
    /Já existe um feriado/,
  );
  await call("save", {
    type: "holiday",
    data: { id, date: "2026-08-15", name: "Padroeira teste", recurring: false },
  });
  assert.equal((await day("2028-08-15")).holiday, false);
  assert.equal(await call("remove", { type: "holiday", id }), true);
});
test("virada noturna, DSR e feriado por departamento", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  const night = (day) => ({
    day,
    times: ["18:00", "07:00"],
    compensated: true,
    overnight: true,
    turnEnd: "12:00",
  });
  const week = [
    { day: 0, times: [], dsr: true },
    night(1),
    night(2),
    night(3),
    night(4),
    night(5),
    { day: 6, times: [] },
  ];
  await assert.rejects(
    call("save", {
      type: "schedule",
      data: {
        name: "Noturno sem virada",
        kind: "Semanal",
        week: week.map((r) => ({ ...r, turnEnd: "" })),
      },
    }),
    /virada noturna/,
  );
  await assert.rejects(
    call("save", {
      type: "schedule",
      data: {
        name: "DSR com horário",
        kind: "Semanal",
        week: week.map((r) => (r.day === 1 ? { ...r, dsr: true } : r)),
      },
    }),
    /DSR/,
  );
  const scheduleId = await call("save", {
    type: "schedule",
    data: { name: "Noturno 18h às 7h", kind: "Semanal", week },
  });
  const employeeId = await call("save", {
    type: "employee",
    data: {
      name: "Noturno teste",
      clockId: "9301",
      department: "Produção noturna",
      admission: "2026-09-01",
      scheduleId,
      active: true,
    },
  });
  selected = path.join(dir, "noturno.txt");
  fs.writeFileSync(
    selected,
    "No\tTMNo\tEnNo\tName\tGMNo\tMode\tDateTime\n" +
      [
        "2026/09/01 18:00:00",
        "2026/09/02 07:00:00",
        "2026/09/02 18:01:00",
        "2026/09/03 07:02:00",
        "2026/09/03 17:58:00",
        "2026/09/04 06:55:00",
      ]
        .map((t, i) => `${i + 1}\t1\t9301\t\t0\t1\t${t}`)
        .join("\n") +
      "\n",
  );
  await call("preview");
  await call("import");
  const holiday = await call("save", {
    type: "holiday",
    data: {
      date: "2026-09-03",
      name: "Feriado da produção",
      departments: ["Produção noturna"],
    },
  });
  const report = await call("report", {
    employeeId,
    from: "2026-09-01",
    to: "2026-09-06",
  });
  const row = (date) => report.rows.find((r) => r.date === date);
  assert.deepEqual(row("2026-09-01").times, ["18:00", "07:00"]);
  assert.equal(row("2026-09-01").worked, 780);
  assert.equal(row("2026-09-01").pending, false);
  assert.deepEqual(row("2026-09-02").times, ["18:01", "07:02"]);
  assert.equal(row("2026-09-03").holiday, true);
  assert.equal(row("2026-09-03").holidayName, "Feriado da produção");
  assert.equal(row("2026-09-04").absence, true);
  assert.equal(row("2026-09-06").dsr, true);
  assert.equal(row("2026-09-06").dsrLost, true);
  const other = (await call("state")).employees.find(
    (e) => !e.termination && !e.admission && e.department !== "Produção noturna",
  );
  const otherRow = (
    await call("report", {
      employeeId: other.id,
      from: "2026-09-03",
      to: "2026-09-03",
    })
  ).rows[0];
  assert.equal(otherRow.holiday, false);
  assert.equal(await call("remove", { type: "holiday", id: holiday }), true);
});
test("DSR sem desconto por falta quando a regra está desligada", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  const week = [0, 1, 2, 3, 4, 5, 6].map((day) =>
    day === 0
      ? { day, times: [], dsr: true }
      : { day, times: day === 6 ? [] : ["08:00", "12:00"] },
  );
  const scheduleId = await call("save", {
    type: "schedule",
    data: { name: "Sem desconto DSR", kind: "Semanal", week, dsrLoss: false },
  });
  const employeeId = await call("save", {
    type: "employee",
    data: {
      name: "DSR sem desconto",
      clockId: "9401",
      admission: "2026-09-01",
      scheduleId,
      active: true,
    },
  });
  const rows = (
    await call("report", { employeeId, from: "2026-09-01", to: "2026-09-06" })
  ).rows;
  const sunday = rows.find((r) => r.date === "2026-09-06");
  assert.ok(rows.some((r) => r.absence));
  assert.equal(sunday.dsr, true);
  assert.ok(!sunday.dsrLost);
});
test("banco de horas: saldo acumulado, lançamentos, zerar e cancelar", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  const company = (await call("state")).company;
  await call("save", {
    type: "company",
    data: { ...company, bankEnabled: true, compensateDelays: true },
  });
  const week = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    day,
    times: day >= 1 && day <= 5 ? ["08:00", "12:00"] : [],
    compensated: true,
  }));
  const scheduleId = await call("save", {
    type: "schedule",
    data: { name: "Banco teste 4h", kind: "Semanal", week },
  });
  const employeeId = await call("save", {
    type: "employee",
    data: {
      name: "Banco teste",
      clockId: "9501",
      admission: "2026-09-01",
      scheduleId,
      active: true,
    },
  });
  selected = path.join(dir, "banco.txt");
  fs.writeFileSync(
    selected,
    "No\tTMNo\tEnNo\tName\tGMNo\tMode\tDateTime\n" +
      [
        "2026/09/07 08:00:00",
        "2026/09/07 13:00:00",
        "2026/09/08 08:00:00",
        "2026/09/08 11:00:00",
      ]
        .map((t, i) => `${i + 1}\t1\t9501\t\t0\t1\t${t}`)
        .join("\n") +
      "\n",
  );
  await call("preview");
  await call("import");
  const period = async (from, to) =>
    call("report", { employeeId, from, to });
  let r = await period("2026-09-07", "2026-09-08");
  assert.equal(r.bankOpening, 0);
  assert.deepEqual(
    r.rows.map((x) => [x.bank, x.bankBalance]),
    [
      [60, 60],
      [-60, 0],
    ],
  );
  await assert.rejects(
    call("bankEntry", {
      employeeId,
      date: "2026-09-08",
      kind: "credit",
      minutes: 120,
    }),
    /motivo/,
  );
  await call("bankEntry", {
    employeeId,
    date: "2026-09-08",
    kind: "credit",
    minutes: 120,
    reason: "Ajuste de saldo inicial",
  });
  await call("bankEntry", {
    employeeId,
    date: "2026-09-08",
    kind: "debit",
    minutes: 30,
    reason: "Pagamento de horas extras",
  });
  r = await period("2026-09-08", "2026-09-08");
  assert.equal(r.bankOpening, 60);
  assert.equal(r.rows[0].bankAdjust, 90);
  assert.equal(r.rows[0].bankBalance, 90);
  const reset = await call("bankEntry", {
    employeeId,
    date: "2026-09-08",
    kind: "reset",
    reason: "Fechamento do banco",
  });
  assert.equal((await period("2026-09-08", "2026-09-08")).bankClosing, 0);
  await assert.rejects(
    call("bankEntry", {
      employeeId,
      date: "2026-09-08",
      kind: "reset",
      reason: "De novo",
    }),
    /zerado/,
  );
  await call("cancelBankEntry", { id: reset, reason: "Lançado por engano" });
  const summary = await call("bankSummary", { date: "2026-09-08" });
  assert.equal(summary.enabled, true);
  const mine = summary.rows.find((x) => x.employeeId === employeeId);
  assert.equal(mine.balance, 90);
  assert.equal(mine.start, "2026-09-07");
  await call("save", { type: "company", data: company });
});
test("banco de horas: lista de saldos e extrato para imprimir", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  const state = await call("state");
  const employee = state.employees.find((e) => e.name === "Banco teste");
  await call("save", {
    type: "company",
    data: { ...state.company, bankEnabled: false },
  });
  await assert.rejects(
    call("bankDocument", { kind: "list", date: "2026-09-08" }),
    /Habilite/,
  );
  await call("save", {
    type: "company",
    data: { ...state.company, bankEnabled: true, compensateDelays: true },
  });
  const list = await call("bankDocument", {
    kind: "list",
    date: "2026-09-08",
    ids: [employee.id],
    filterLabel: "Departamento: todos",
  });
  assert.match(list.html, /Saldos dos colaboradores/);
  assert.match(list.html, /Banco teste/);
  assert.match(list.html, /\+01:30/);
  const statement = await call("bankDocument", {
    kind: "statement",
    employeeId: employee.id,
    from: "2026-09-07",
    to: "2026-09-08",
    onlyMoves: true,
  });
  assert.match(statement.html, /Ajuste de saldo inicial/);
  assert.match(statement.html, /Pagamento de horas extras/);
  assert.match(statement.html, /\(cancelado\)/);
  assert.match(statement.html, /Saldo em 08\/09\/2026/);
  await call("save", { type: "company", data: state.company });
});
test("segurança: limite de tentativas, sessão encerrada ao trocar a senha e jornada pelo gestor", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  const terms = require("../core/terms.cjs");
  const accept = (ctx) =>
    service.requestWithContext(ctx, "acceptTerms", {
      version: terms.version,
      documentHash: terms.documentHash,
      fullName: "Pessoa fictícia de teste",
      cpf: "12345678909",
      agreed: true,
    });
  const employees = (await call("state")).employees;
  const inside = await call("save", {
    type: "employee",
    data: { name: "Equipe norte", clockId: "9601", department: "Norte teste", active: true },
  });
  const outside = await call("save", {
    type: "employee",
    data: { name: "Equipe sul", clockId: "9602", department: "Sul teste", active: true },
  });
  const scheduleId = (await call("state")).schedules[0].id;
  await call("user", {
    name: "gestor-norte",
    password: "GestorNorte123",
    role: "RH/Gestor",
    departments: ["Norte teste"],
  });
  const adminCtx = { session: null, preview: [] };
  const admin = (action, data = {}) =>
    service.requestWithContext(adminCtx, action, data);
  await admin("login", { name: "admin", password: "test-123456789" });
  await accept(adminCtx);
  const gestor = { session: null, preview: [] };
  await service.requestWithContext(gestor, "login", {
    name: "gestor-norte",
    password: "GestorNorte123",
  });
  await accept(gestor);

  await service.requestWithContext(gestor, "save", {
    type: "assignment",
    data: { employeeId: inside, scheduleId, effective: "2027-02-01" },
  });
  await assert.rejects(
    service.requestWithContext(gestor, "save", {
      type: "assignment",
      data: { employeeId: outside, scheduleId, effective: "2027-02-01" },
    }),
    /fora do seu acesso/,
  );

  const user = (await admin("state")).users.find((u) => u.name === "gestor-norte");
  await admin("user", { ...user, password: "GestorNorte456" });
  await assert.rejects(
    service.requestWithContext(gestor, "state"),
    /sessão foi encerrada/,
  );
  assert.equal(gestor.session, null);
  const status = await service.requestWithContext(gestor, "status");
  assert.equal(status.session, null);

  const fresh = { session: null, preview: [] };
  const logged = await service.requestWithContext(fresh, "login", {
    name: "gestor-norte",
    password: "GestorNorte456",
  });
  assert.equal(logged.credential, undefined);

  const attacker = { session: null, preview: [] };
  for (let i = 0; i < 4; i++)
    await assert.rejects(
      service.requestWithContext(attacker, "login", {
        name: "gestor-norte",
        password: "errada" + i,
      }),
      /inválidos/,
    );
  await assert.rejects(
    service.requestWithContext(attacker, "login", {
      name: "gestor-norte",
      password: "errada-final",
    }),
    /Muitas tentativas/,
  );
  await assert.rejects(
    service.requestWithContext(attacker, "login", {
      name: "Gestor-Norte",
      password: "GestorNorte456",
    }),
    /Muitas tentativas/,
  );
  const audit = (await admin("state")).audit.map((a) => a.action);
  assert.ok(audit.includes("Login recusado"));
  assert.ok(audit.includes("Login bloqueado por tentativas"));
  const again = { session: null, preview: [] };
  await service.requestWithContext(again, "login", {
    name: "admin",
    password: "test-123456789",
  });
  assert.ok(employees.length > 0);
});
test("equipamentos: editar, código único e excluir sem apagar marcações", async () => {
  await call("login", { name: "admin", password: "test-123456789" });
  const id = await call("save", {
    type: "device",
    data: { code: "TESTE-9", name: "Portaria" },
  });
  await assert.rejects(
    call("save", { type: "device", data: { code: "TESTE-9", name: "Outro" } }),
    /Já existe um equipamento/,
  );
  await assert.rejects(
    call("save", { type: "device", data: { code: " ", name: "Sem código" } }),
    /código TMNo/,
  );
  await call("save", {
    type: "device",
    data: { id, code: "TESTE-9", name: "Portaria principal" },
  });
  let state = await call("state");
  assert.equal(state.devices.find((d) => d.id === id).name, "Portaria principal");
  const records = state.records.length;
  assert.equal(await call("remove", { type: "device", id }), true);
  state = await call("state");
  assert.ok(!state.devices.some((d) => d.id === id));
  assert.equal(state.records.length, records);
});
