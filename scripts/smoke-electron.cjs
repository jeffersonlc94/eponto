const { app, dialog } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
// Keep captures reliable on Windows desktops without an active GPU surface.
app.disableHardwareAcceleration();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eponto-electron-"));
process.env.EPONTO_DATA = path.join(dir, "smoke.sqlite");
app.setPath("userData", dir);
let printCalls = 0;
app.on("browser-window-created", (_, w) => {
  w.webContents.print = (_options, callback) => {
    printCalls++;
    callback(true);
  };
});
dialog.showOpenDialog = async () => ({
  canceled: false,
  filePaths: [path.resolve("tests/fixtures/AGL_001.TXT")],
});
let savePath = path.join(dir, "cartao.pdf");
let selectedFile = path.resolve("tests/fixtures/AGL_001.TXT");
dialog.showOpenDialog = async () => ({
  canceled: false,
  filePaths: [selectedFile],
});
dialog.showSaveDialog = async () => ({ canceled: false, filePath: savePath });
app.once("browser-window-created", (_, win) => {
  win.webContents.on("console-message", (_event, ...args) => {
    if (String(args).includes("error")) console.log("RENDERER", ...args);
  });
  win.webContents.once("did-finish-load", async () => {
    try {
      const invoke = async (a, p) => {
        const result = await win.webContents.executeJavaScript(
          `window.api.call(${JSON.stringify(a)},${JSON.stringify(p || {})})`,
        );
        if (a === "login" && result.ok) {
          const terms = require("../core/terms.cjs");
          await win.webContents.executeJavaScript(
            `window.api.call('acceptTerms',${JSON.stringify({ version: terms.version, documentHash: terms.documentHash, fullName: "Pessoa fictícia smoke", cpf: "12345678909", agreed: true })})`,
          );
        }
        return result;
      };
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      await wait(500);
      assert.ok(
        (
          await win.webContents.executeJavaScript("document.body.innerText")
        ).includes("Configure seu acesso"),
      );
      const setup = await invoke("setup", {
        name: "admin",
        password: "teste-123456789",
      });
      assert.equal(setup.ok, true);
      assert.ok(setup.data.recoveryCode);
      const login = await invoke("login", {
        name: "admin",
        password: "teste-123456789",
      });
      assert.equal(login.ok, true);
      const schedule = (
        await invoke("save", {
          type: "schedule",
          data: {
            name: "Comercial",
            start: "08:00",
            breakStart: "12:00",
            breakEnd: "14:00",
            end: "18:00",
            days: [1, 2, 3, 4, 5],
            tolerance: 0,
            kind: "Semanal",
            week: Array.from({ length: 7 }, (_, day) => ({
              day,
              times:
                day === 0
                  ? []
                  : day === 6
                    ? ["08:00", "12:00"]
                    : ["08:00", "12:00", "14:00", "18:00"],
              freeLunch: true,
              compensated: true,
              neutral: false,
            })),
          },
        })
      ).data;
      const employee = (
        await invoke("save", {
          type: "employee",
          data: {
            name: "Funcionário de teste",
            clockId: "1",
            department: "Operações",
            scheduleId: schedule,
            admission: "2026-10-01",
          },
        })
      ).data;
      assert.equal((await invoke("preview")).data[0].records.length, 16);
      assert.equal((await invoke("import")).data[0].inserted, 16);
      selectedFile = path.join(dir, "limpo.txt");
      fs.writeFileSync(
        selectedFile,
        "No\tTMNo\tEnNo\tName\tGMNo\tMode\tDateTime\n" +
          ["07:52:00", "13:01:00", "15:00:00", "18:04:00"]
            .map((t, i) => `${20 + i}\t1\t1\t\t0\t1\t2026/10/01 ${t}`)
            .join("\n"),
      );
      await invoke("preview");
      assert.equal((await invoke("import")).data[0].inserted, 4);
      const clean = (
        await invoke("report", {
          employeeId: employee,
          from: "2026-10-01",
          to: "2026-10-01",
        })
      ).data.rows[0];
      assert.equal(clean.pending, false);
      assert.equal(clean.normal, 480);
      assert.equal(clean.worked, 493);
      assert.equal(clean.extra, 13);
      assert.equal(
        (
          await invoke("adjust", {
            employeeId: employee,
            date: "2026-10-21",
            times: ["08:15", "12:00", "14:00", "18:30"],
            reason: "Teste do fluxo completo",
          })
        ).ok,
        true,
      );
      assert.equal(
        (
          await invoke("pdf", {
            employeeId: employee,
            from: "2026-10-01",
            to: "2026-10-31",
          })
        ).ok,
        true,
      );
      assert.equal(fs.readFileSync(savePath).subarray(0, 4).toString(), "%PDF");
      fs.copyFileSync(savePath, path.resolve("tests/cartao-smoke.pdf"));
      await win.webContents.executeJavaScript("location.reload()");
      await wait(1200);
      let body = await win.webContents.executeJavaScript(
        "document.body.innerText",
      );
      assert.equal(
        await win.webContents.executeJavaScript(
          "document.querySelector('main h1').textContent",
        ),
        "Dashboard",
      );
      await win.webContents.executeJavaScript(
        "document.querySelector('.sidebar-toggle').click()",
      );
      await wait(100);
      assert.equal(
        await win.webContents.executeJavaScript(
          "document.querySelector('.app').classList.contains('sidebar-collapsed')",
        ),
        true,
      );
      await win.webContents.executeJavaScript(
        "document.querySelector('.sidebar-toggle').click()",
      );
      await wait(100);
      fs.writeFileSync(
        path.resolve("tests/dashboard-smoke.png"),
        (await win.webContents.capturePage()).toPNG(),
      );
      for (const name of [
        "Funcionários",
        "Jornadas e escalas",
        "Importar marcações",
        "Marcações",
        "Apuração de ponto",
        "Cartão de ponto",
        "Relatórios",
        "Banco de horas",
        "Afastamentos e abonos",
        "Motivos de ajuste",
        "Usuários",
        "Configurações",
        "Backup",
      ]) {
        await win.webContents.executeJavaScript(
          `Array.from(document.querySelectorAll('nav button')).find(b=>b.textContent.startsWith(${JSON.stringify(name)})).click()`,
        );
        await wait(100);
        assert.ok(
          (
            await win.webContents.executeJavaScript(
              'document.querySelector("h1").textContent',
            )
          ).includes(name),
        );
      }
      const click = async (selector, text) => {
        await win.webContents.executeJavaScript(
          `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).find(b=>b.textContent.includes(${JSON.stringify(text)})).click()`,
        );
        await wait(300);
      };
      for (const [page, action] of [
        ["Funcionários", "Novo funcionário"],
        ["Jornadas e escalas", "Novo vínculo"],
        ["Usuários", "Novo usuário"],
        ["Configurações", "Editar empresa"],
        ["Configurações", "Adicionar feriado"],
        ["Configurações", "Adicionar equipamento"],
      ]) {
        await click("nav button", page);
        await click("main button", action);
        assert.equal(
          await win.webContents.executeJavaScript(
            "!!document.querySelector('main .registration-form') && !document.querySelector('.overlay')",
          ),
          true,
          action,
        );
        if (page === "Funcionários") {
          fs.writeFileSync(
            path.resolve("tests/funcionario-inline-smoke.png"),
            (await win.webContents.capturePage()).toPNG(),
          );
        }
        await click(".registration-form button", "Cancelar");
        assert.equal(
          await win.webContents.executeJavaScript(
            "!!document.querySelector('.registration-form')",
          ),
          false,
        );
      }
      await click("nav button", "Configurações");
      await click("main button", "Adicionar equipamento");
      await win.webContents.executeJavaScript(`
        document.querySelector('.registration-form input[name="code"]').value = 'INLINE-TEST';
        document.querySelector('.registration-form input[name="name"]').value = 'Equipamento teste integrado';
        document.querySelector('.registration-form').requestSubmit();
      `);
      await wait(600);
      assert.equal(
        await win.webContents.executeJavaScript(
          "!!document.querySelector('.registration-form')",
        ),
        false,
      );
      assert.ok(
        (
          await win.webContents.executeJavaScript("document.body.innerText")
        ).includes("Equipamento teste integrado"),
      );
      assert.equal(
        await win.webContents.executeJavaScript(
          "document.querySelector('.save-notification[role=status] span').textContent",
        ),
        "Alterações salvas com sucesso.",
      );
      await win.webContents.executeJavaScript(
        "document.querySelector('.save-notification button').click()",
      );
      await wait(100);
      assert.equal(
        await win.webContents.executeJavaScript(
          "!!document.querySelector('.save-notification')",
        ),
        false,
      );
      await click("nav button", "Jornadas e escalas");
      await click("button", "Nova jornada");
      assert.equal(
        await win.webContents.executeJavaScript(
          "!!document.querySelector('main .schedule-editor') && !document.querySelector('.overlay')",
        ),
        true,
      );
      assert.ok(
        (
          await win.webContents.executeJavaScript("document.body.innerText")
        ).includes("44:00"),
      );
      fs.writeFileSync(
        path.resolve("tests/jornada-semanal-smoke.png"),
        (await win.webContents.capturePage()).toPNG(),
      );
      await click(".schedule-footer button", "Cancelar");
      await click("button", "Editar horário");
      assert.ok(
        (
          await win.webContents.executeJavaScript("document.body.innerText")
        ).includes("Salvar nova versão"),
      );
      await click(".schedule-footer button", "Cancelar");
      await click("button", "Nova jornada");
      await win.webContents.executeJavaScript(`
        const repetition = document.querySelector('select[aria-label="Repetição"]');
        repetition.value = 'Cíclica';
        repetition.dispatchEvent(new Event('change', { bubbles: true }));
      `);
      await wait(200);
      assert.equal(
        await win.webContents.executeJavaScript(
          "document.querySelectorAll('.schedule-sheet tbody tr').length",
        ),
        2,
      );
      await win.webContents.executeJavaScript(`
        const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        const name = document.querySelector('.schedule-meta input');
        setValue.call(name, 'Vigilantes cíclica teste');
        name.dispatchEvent(new Event('input', {bubbles: true}));
        const start = document.querySelector('.cycle-settings input[type=date]');
        setValue.call(start, '2026-10-01');
        start.dispatchEvent(new Event('input', {bubbles: true}));
      `);
      await wait(200);
      fs.writeFileSync(
        path.resolve("tests/ciclo-smoke.png"),
        (await win.webContents.capturePage()).toPNG(),
      );
      await win.webContents.executeJavaScript(
        "document.querySelector('.schedule-editor').requestSubmit()",
      );
      await wait(600);
      const cyclicSchedule = (await invoke("state")).data.schedules.find(
        (s) => s.name === "Vigilantes cíclica teste",
      );
      assert.equal(cyclicSchedule.kind, "Cíclica");
      assert.equal(cyclicSchedule.cycle.length, 2);
      await click("button", "Novo vínculo");
      await win.webContents.executeJavaScript(`
        const select = document.querySelector('.registration-form select[name=scheduleId]');
        select.value = ${JSON.stringify(cyclicSchedule.id)};
        select.dispatchEvent(new Event('change', {bubbles: true}));
      `);
      await wait(200);
      assert.equal(
        await win.webContents.executeJavaScript(
          "document.querySelector('.registration-form input[name=cycleStart]').value",
        ),
        "2026-10-01",
      );
      await win.webContents.executeJavaScript(`
        document.querySelector('.registration-form select[name=employeeId]').value = ${JSON.stringify(employee)};
        document.querySelector('.registration-form input[name=effective]').value = '2027-01-01';
        document.querySelector('.registration-form input[name=cycleStart]').value = '2027-01-02';
        document.querySelector('.registration-form').requestSubmit();
      `);
      await wait(600);
      assert.ok(
        (await invoke("state")).data.assignments.some(
          (a) =>
            a.scheduleId === cyclicSchedule.id && a.cycleStart === "2027-01-02",
        ),
      );
      await click("nav button", "Motivos de ajuste");
      await click("button", "Novo motivo");
      await win.webContents.executeJavaScript(`
        document.querySelector('.registration-form input[name=name]').value = 'Reunião escolar teste';
        document.querySelector('.registration-form input[name=code]').value = 'ESC';
        document.querySelector('.registration-form select[name=mode]').value = 'hours';
        document.querySelector('.registration-form').requestSubmit();
      `);
      await wait(600);
      const schoolReason = (await invoke("state")).data.reasons.find(
        (r) => r.code === "ESC",
      );
      assert.ok(schoolReason);
      await click("nav button", "Afastamentos e abonos");
      await click("button", "Novo lançamento");
      await win.webContents.executeJavaScript(`
        const reasonSelect = document.querySelector('.registration-form select[name=reasonId]');
        reasonSelect.value = ${JSON.stringify(schoolReason.id)};
        reasonSelect.dispatchEvent(new Event('change', {bubbles:true}));
      `);
      await wait(200);
      await win.webContents.executeJavaScript(`
        document.querySelector('.registration-form select[name=employeeId]').value = ${JSON.stringify(employee)};
        document.querySelector('.registration-form input[name=from]').value = '2026-10-02';
        document.querySelector('.registration-form textarea[name=notes]').value = 'Reunião na escola do filho: quatro horas';
      `);
      fs.writeFileSync(
        path.resolve("tests/justificativa-smoke.png"),
        (await win.webContents.capturePage()).toPNG(),
      );
      await win.webContents.executeJavaScript(
        "document.querySelector('.registration-form').requestSubmit()",
      );
      await wait(600);
      const justified = await invoke("report", {
        employeeId: employee,
        from: "2026-10-02",
        to: "2026-10-02",
      });
      assert.equal(justified.data.rows[0].abono, 240);
      assert.equal(justified.data.rows[0].worked, 0);
      await click("button", "Cancelar lançamento");
      await win.webContents.executeJavaScript(`
        document.querySelector('.registration-form textarea[name=reason]').value='Cancelamento de teste';
        document.querySelector('.registration-form').requestSubmit();
      `);
      await wait(600);
      assert.equal(
        (
          await invoke("report", {
            employeeId: employee,
            from: "2026-10-02",
            to: "2026-10-02",
          })
        ).data.rows[0].abono,
        0,
      );
      await click("nav button", "Apuração de ponto");
      await click("button", "Apurar período");
      assert.ok(
        await win.webContents.executeJavaScript(
          '!!document.querySelector(".apuracao")',
        ),
      );
      fs.writeFileSync(
        path.resolve("tests/apuracao-grade-smoke.png"),
        (await win.webContents.capturePage()).toPNG(),
      );
      await click("button", "Visualizar / imprimir");
      await wait(700);
      assert.ok(
        await win.webContents.executeJavaScript(
          '!!document.querySelector(".report-viewer iframe")',
        ),
      );
      const previewText = await win.webContents.executeJavaScript(
        'document.querySelector(".report-viewer iframe").srcdoc',
      );
      assert.ok(previewText.includes("Jornada contratual"));
      assert.ok(previewText.includes("Horas normais"));
      fs.writeFileSync(
        path.resolve("tests/viewer-cartao-smoke.png"),
        (await win.webContents.capturePage()).toPNG(),
      );
      await click(".viewer-toolbar button", "Fechar");
      await win.webContents.executeJavaScript(
        'document.querySelector(".apuracao tbody .punch-cell").click()',
      );
      await wait(250);
      await win.webContents.executeJavaScript(
        `document.querySelector('.modal input[name="time0"]').value='08:00';document.querySelector('.modal input[name="reason"]').value='Correção justificada no teste de interface';document.querySelector('.modal').requestSubmit();`,
      );
      await wait(600);
      assert.equal(
        (
          await invoke("report", {
            employeeId: employee,
            from: "2026-10-01",
            to: "2026-10-01",
          })
        ).data.rows[0].times[0],
        "08:00",
      );
      assert.ok(
        !(
          await win.webContents.executeJavaScript("document.body.innerText")
        ).includes("Revisar marcações •"),
      );
      await click("button", "Visualizar / imprimir");
      await click(".viewer-toolbar button", "Imprimir");
      assert.equal(printCalls, 1);
      await click(".viewer-toolbar button", "Fechar");
      await click("nav button", "Relatórios");
      await click("button", "Visualizar cartões de todos");
      assert.ok(
        await win.webContents.executeJavaScript(
          '!!document.querySelector(".report-viewer")',
        ),
      );
      await click(".viewer-toolbar button", "Imprimir");
      assert.equal(printCalls, 2);
      await click(".viewer-toolbar button", "Fechar");
      console.log(
        "SMOKE OK: Electron, SQLite, 14 telas, jornadas semanal e cíclica, justificativas, abono e cancelamento, apuração, viewer e PDF A4.",
      );
      app.exit(0);
    } catch (e) {
      if (!win.isDestroyed()) {
        fs.writeFileSync(
          path.resolve("tests/smoke-error.png"),
          (await win.webContents.capturePage()).toPNG(),
        );
        console.error(
          await win.webContents.executeJavaScript("document.body.innerText"),
        );
      }
      console.error("SMOKE FAILED", e);
      app.exit(1);
    }
  });
});
require("../electron/main.cjs");
