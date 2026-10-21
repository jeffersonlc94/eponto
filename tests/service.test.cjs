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
const call = service.request;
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
  savePath = path.join(dir, "report.xlsx");
  await call("excel", {
    employeeId: employee,
    from: "2026-10-21",
    to: "2026-10-21",
  });
  assert.ok(fs.statSync(savePath).size > 1000);
  savePath = path.join(dir, "report.pdf");
  await call("pdf", {
    employeeId: employee,
    from: "2026-10-21",
    to: "2026-10-21",
  });
  assert.ok(pdfHTML.includes("Funcionário teste"));
  assert.ok(pdfHTML.includes("08:15"));
  const viewer = await call("reportPreview", {
    employeeId: employee,
    from: "2026-10-21",
    to: "2026-10-21",
  });
  assert.ok(viewer.html.includes("HORÁRIO DE TRABALHO"));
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
