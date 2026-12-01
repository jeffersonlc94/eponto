const { app, BrowserWindow, dialog } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const { createWebServer } = require("../core/web-server.cjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eponto-web-smoke-"));
process.env.EPONTO_TEST = "1";
process.env.EPONTO_DATA = path.join(dir, "web.sqlite");
app.setPath("userData", dir);
app.disableHardwareAcceleration();
dialog.showSaveDialog = async () => ({
  canceled: false,
  filePath: path.join(dir, "cartao.pdf"),
});
const service = require("../electron/main.cjs");
app
  .whenReady()
  .then(async () => {
    service.init();
    const local = createWebServer({
      root: path.resolve("dist"),
      port: 0,
      execute: service.requestWithContext,
    });
    const url = await local.start();
    const windows = [];
    try {
      const a = new BrowserWindow({
        show: false,
        width: 1440,
        height: 960,
        webPreferences: {
          sandbox: true,
          partition: "web-smoke-a",
          backgroundThrottling: false,
          offscreen: true,
        },
      });
      windows.push(a);
      a.webContents.on("console-message", (_event, ...args) =>
        console.log("Renderer:", ...args),
      );
      await a.loadURL(url);
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      await wait(500);
      const call = async (w, action, data = {}) => {
        const result = await w.webContents.executeJavaScript(
          `window.api.call(${JSON.stringify(action)},${JSON.stringify(data)})`,
        );
        if (!result.ok) throw Error(result.error);
        return result.data;
      };
      assert.equal(
        await a.webContents.executeJavaScript("typeof require"),
        "undefined",
      );
      await call(a, "setup", { name: "web-admin", password: "SenhaWeb123" });
      await call(a, "login", { name: "web-admin", password: "SenhaWeb123" });
      assert.equal(
        (await a.webContents.executeJavaScript("window.api.call('state')")).ok,
        false,
      );
      await a.webContents.executeJavaScript("location.reload()");
      await wait(400);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('h1').textContent",
        ),
        "Antes de começar",
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.terms-acceptance button:not([type=button])').disabled",
        ),
        true,
      );
      await a.webContents.executeJavaScript(`
        const nameField=document.querySelector('.terms-acceptance input[name=fullName]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(nameField,'Usuário fictício do teste web');
        nameField.dispatchEvent(new Event('input',{bubbles:true}));
        document.querySelector('.terms-acceptance input[name=agreed]').click();
        const cpfField=document.querySelector('.terms-acceptance input[name=cpf]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(cpfField,'11111111111');
        cpfField.dispatchEvent(new Event('input',{bubbles:true}));
      `);
      await wait(100);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.terms-acceptance button:not([type=button])').disabled",
        ),
        true,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('#cpf-feedback').textContent",
        ),
        "Informe um CPF válido.",
      );
      await a.webContents.executeJavaScript(`
        const field=document.querySelector('.terms-acceptance input[name=cpf]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,'12345678909');
        field.dispatchEvent(new Event('input',{bubbles:true}));
      `);
      await wait(100);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('#cpf-feedback').textContent",
        ),
        "CPF válido.",
      );
      await a.webContents.executeJavaScript(
        "document.querySelector('.terms-acceptance').scrollIntoView({block:'center'})",
      );
      a.webContents.invalidate();
      await wait(200);
      fs.writeFileSync(
        "tests/termos-smoke.png",
        (await a.webContents.capturePage()).toPNG(),
      );
      await a.webContents.executeJavaScript(
        "document.querySelector('.terms-acceptance').requestSubmit()",
      );
      await wait(600);
      assert.equal((await call(a, "status")).session.termsAccepted, true);
      assert.equal(
        (await call(a, "terms")).consent.cpfMasked,
        "***.***.***-09",
      );
      assert.equal(
        (await call(a, "terms")).consent.fullName,
        "Usuário fictício do teste web",
      );
      const logo =
        "data:image/png;base64," +
        fs.readFileSync("public/brand/aurora-logo.png").toString("base64");
      await call(a, "save", {
        type: "company",
        data: {
          name: "Aurora Serviços Integrados [DEMO]",
          tradeName: "Aurora Serviços Integrados",
          logo,
        },
      });
      const { seedDemo } = require("./seed-demo.cjs");
      seedDemo({
        database: process.env.EPONTO_DATA,
        from: "2026-10-01",
        to: "2026-10-24",
        outputDir: path.join(dir, "demo"),
      });
      await a.webContents.executeJavaScript("location.reload()");
      await wait(1600);
      await a.webContents.executeJavaScript(
        "Promise.all(Array.from(document.images).map(img=>img.decode()))",
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.app-brand-icon').naturalWidth > 0",
        ),
        true,
      );
      assert.ok(
        (
          await a.webContents.executeJavaScript("document.body.innerText")
        ).includes("Aurora"),
      );
      assert.equal((await call(a, "state")).employees.length, 6);
      fs.writeFileSync(
        "tests/browser-smoke.png",
        (await a.webContents.capturePage()).toPNG(),
      );
      const state = await call(a, "state");
      await a.webContents.executeJavaScript(
        `Array.from(document.querySelectorAll('nav button')).find(b=>b.textContent.trim()==='Sobre').click()`,
      );
      await wait(250);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.privacy-notice strong').textContent",
        ),
        "Não publique dados pessoais ou documentos de funcionários.",
      );
      fs.writeFileSync(
        "tests/sobre-smoke.png",
        (await a.webContents.capturePage()).toPNG(),
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "Array.from(document.querySelectorAll('.about-links a')).find(a=>a.textContent.includes('Sugestão de melhorias')).href.startsWith('https://github.com/jeffersonlc94/eponto/issues/new?')",
        ),
        true,
      );
      await a.webContents.executeJavaScript(
        `Array.from(document.querySelectorAll('nav button')).find(b=>b.textContent.trim()==='Usuários').click()`,
      );
      await wait(200);
      await a.webContents.executeJavaScript(
        `Array.from(document.querySelectorAll('main button')).find(b=>b.textContent.trim()==='Editar').click()`,
      );
      await wait(150);
      await a.webContents.executeJavaScript(`(async()=>{
        const canvas=document.createElement('canvas');canvas.width=100;canvas.height=100;
        const ctx=canvas.getContext('2d');ctx.fillStyle='#16754a';ctx.fillRect(0,0,100,100);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        const transfer=new DataTransfer();transfer.items.add(new File([blob],'foto-teste.png',{type:'image/png'}));
        const input=document.querySelector('.photo-upload input');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
      })()`);
      await wait(300);
      assert.ok(
        await a.webContents.executeJavaScript(
          "document.querySelector('.user-photo-preview img').src.startsWith('data:image/jpeg;base64,')",
        ),
      );
      fs.writeFileSync(
        "tests/usuario-editar-smoke.png",
        (await a.webContents.capturePage()).toPNG(),
      );
      await a.webContents.executeJavaScript(
        "document.querySelector('.registration-form').requestSubmit()",
      );
      await wait(400);
      assert.ok(
        (await call(a, "status")).session.photo.startsWith(
          "data:image/jpeg;base64,",
        ),
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "!!document.querySelector('.main > header .avatar img')",
        ),
        true,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.user-identity img').src===document.querySelector('.main > header .avatar img').src",
        ),
        true,
      );
      const employee = state.employees.find((e) => e.name.startsWith("Bruno"));
      const params = {
        employeeId: employee.id,
        from: "2026-10-01",
        to: "2026-10-24",
      };
      await a.webContents.executeJavaScript(
        `Array.from(document.querySelectorAll('nav button')).find(b=>b.textContent.includes('Apuração de ponto')).click()`,
      );
      await wait(150);
      assert.equal(
        await a.webContents.executeJavaScript(
          "!!document.querySelector('.apuration-filter')",
        ),
        true,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "!!document.querySelector('.apuracao')",
        ),
        false,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('main').textContent.includes('Fechamento mensal')",
        ),
        false,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.ap-query-period').getBoundingClientRect().left >= document.querySelector('main').getBoundingClientRect().left",
        ),
        true,
      );
      fs.writeFileSync(
        "tests/apuracao-filtros-smoke.png",
        (await a.webContents.capturePage()).toPNG(),
      );
      await a.webContents.executeJavaScript(
        `const filter=document.querySelector('.apuration-filter');
        const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
        setter.call(filter.querySelector('[name=from]'),'2026-10-01');filter.querySelector('[name=from]').dispatchEvent(new Event('input',{bubbles:true}));
        setter.call(filter.querySelector('[name=to]'),'2026-10-24');filter.querySelector('[name=to]').dispatchEvent(new Event('input',{bubbles:true}));
        filter.querySelector('input[type=checkbox][value="${employee.id}"]').click();
        filter.querySelector('input[type=checkbox][value="${state.employees.find((e) => e.name.startsWith("Carla")).id}"]').click();`,
      );
      await wait(150);
      await a.webContents.executeJavaScript(
        "document.querySelector('.apuration-filter').requestSubmit()",
      );
      await wait(700);
      await a.webContents.executeJavaScript(
        "document.querySelector('.ap-team-trigger').click()",
      );
      await wait(100);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelectorAll('.ap-team-list > button').length",
        ),
        2,
      );
      await a.webContents.executeJavaScript(
        "document.querySelector('.ap-team-trigger').click()",
      );
      await wait(100);
      assert.equal(
        await a.webContents.executeJavaScript(
          "!!document.querySelector('.apuration-filter')",
        ),
        false,
      );
      await a.webContents.executeJavaScript(`
        window.testTable=document.querySelector('.apuracao');
        document.querySelector('tr[data-date="2026-10-14"]').scrollIntoView({block:'center'});
        document.querySelector('.apuracao-scroll').scrollLeft=100;
        window.testScroll={y:window.scrollY,x:document.querySelector('.apuracao-scroll').scrollLeft};
        document.querySelector('tr[data-date="2026-10-14"] .justify-day').click();
      `);
      await wait(200);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('main h1').textContent",
        ),
        "Apuração de ponto",
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.day-adjustment [name=from]').value",
        ),
        "2026-10-14",
      );
      await a.webContents.executeJavaScript(
        `Array.from(document.querySelectorAll('.day-reason-shortcuts button')).find(b=>b.textContent==='Abono de horas').click()`,
      );
      await wait(100);
      await a.webContents.executeJavaScript(
        `document.querySelector('.day-adjustment textarea[name=notes]').value='Reunião escolar teste';document.querySelector('.day-adjustment form').requestSubmit()`,
      );
      await wait(800);
      assert.equal(
        await a.webContents.executeJavaScript(
          "!!document.querySelector('.day-adjustment')",
        ),
        false,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "window.testTable===document.querySelector('.apuracao')",
        ),
        true,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "window.scrollY===window.testScroll.y && document.querySelector('.apuracao-scroll').scrollLeft===window.testScroll.x",
        ),
        true,
      );
      assert.equal(
        (
          await call(a, "report", {
            ...params,
            from: "2026-10-14",
            to: "2026-10-14",
          })
        ).rows[0].abono,
        240,
      );
      await a.webContents.executeJavaScript(
        `document.querySelector('tr[data-date="2026-10-14"] .justify-day').click()`,
      );
      await wait(100);
      await a.webContents.executeJavaScript(
        `Array.from(document.querySelectorAll('.day-adjustment-tabs button')).find(b=>b.textContent.includes('Lançamentos')).click()`,
      );
      await wait(100);
      assert.ok(
        (
          await a.webContents.executeJavaScript(
            "document.querySelector('.day-adjustment').innerText",
          )
        ).includes("Reunião escolar teste"),
      );
      await a.webContents.executeJavaScript(
        `Array.from(document.querySelectorAll('.day-records button')).find(b=>b.textContent.includes('Cancelar lançamento')).click()`,
      );
      await wait(100);
      await a.webContents.executeJavaScript(
        `document.querySelector('.day-adjustment textarea[name=reason]').value='Correção teste';document.querySelector('.day-adjustment form').requestSubmit()`,
      );
      await wait(800);
      assert.equal(
        (
          await call(a, "report", {
            ...params,
            from: "2026-10-14",
            to: "2026-10-14",
          })
        ).rows[0].abono,
        0,
      );
      await a.webContents.executeJavaScript(
        `document.querySelector('tr[data-date="2026-10-14"] .justify-day').click()`,
      );
      await wait(100);
      await a.webContents.executeJavaScript(
        `Array.from(document.querySelectorAll('.day-reason-shortcuts button')).find(b=>b.textContent==='Folga').click()`,
      );
      await wait(100);
      a.webContents.invalidate();
      await wait(500);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.day-adjustment').getBoundingClientRect().height > 200",
        ),
        true,
      );
      fs.writeFileSync(
        "tests/ajuste-na-apuracao-smoke.png",
        (await a.webContents.capturePage()).toPNG(),
      );
      await a.webContents.executeJavaScript(
        `document.querySelector('.day-adjustment textarea[name=notes]').value='Folga aprovada teste';document.querySelector('.day-adjustment form').requestSubmit()`,
      );
      await wait(800);
      const rest = await call(a, "report", {
        ...params,
        from: "2026-10-14",
        to: "2026-10-14",
      });
      assert.equal(rest.rows[0].missing, 0);
      assert.equal(rest.rows[0].worked, 0);
      assert.equal(rest.rows[0].abono, 480);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('main h1').textContent",
        ),
        "Apuração de ponto",
      );
      assert.ok(
        (await call(a, "report", params)).rows.some((r) => r.extra > 0),
      );
      assert.ok(
        (await call(a, "reportPreview", params)).html.includes("Aurora"),
      );
      assert.equal(await call(a, "pdf", params), true);
      assert.equal(
        fs.readFileSync(path.join(dir, "cartao.pdf")).subarray(0, 4).toString(),
        "%PDF",
      );
      await a.webContents.executeJavaScript(
        "document.querySelector('.ap-team-trigger').click()",
      );
      await wait(100);
      await a.webContents.executeJavaScript(
        `document.querySelector('.ap-team-list [data-employee="${state.employees.find((e) => e.name.startsWith("Carla")).id}"]').click()`,
      );
      await wait(500);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.ap-employee-heading h2').textContent",
        ),
        state.employees.find((e) => e.name.startsWith("Carla")).name,
      );
      await a.webContents.executeJavaScript(
        "Array.from(document.querySelectorAll('.ap-review-bar button')).find(b=>b.textContent.includes('Próxima pendência')).click()",
      );
      await wait(400);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.ap-day-filters [data-filter=pending]').getAttribute('aria-pressed')",
        ),
        "true",
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.ap-day-open[aria-expanded=true]').closest('tr').dataset.date",
        ),
        "2026-10-22",
      );
      assert.ok(
        (
          await a.webContents.executeJavaScript(
            "document.querySelector('.ap-day-detail').textContent",
          )
        ).includes("Editar batidas"),
      );
      await a.webContents.executeJavaScript(
        "document.querySelector('.ap-day-detail').scrollIntoView({block:'center'})",
      );
      fs.writeFileSync(
        "tests/apuracao-dia-smoke.png",
        (await a.webContents.capturePage()).toPNG(),
      );
      await a.webContents.executeJavaScript(
        "Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('Alterar filtros')).click()",
      );
      await wait(150);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.apuration-filter [name=from]').value",
        ),
        "2026-10-01",
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelectorAll('.employee-choice input:checked').length",
        ),
        2,
      );
      await a.webContents.executeJavaScript(
        "document.querySelector('[name=onlyIssues]').click();document.querySelector('.apuration-filter').requestSubmit()",
      );
      await wait(500);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.ap-day-filters [data-filter=issues]').getAttribute('aria-pressed')==='true'",
        ),
        true,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "!!document.querySelector('tr[data-date=\"2026-10-06\"]')",
        ),
        false,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "!!document.querySelector('tr[data-date=\"2026-10-05\"]')",
        ),
        true,
      );
      await a.webContents.executeJavaScript("window.scrollTo(0,0)");
      await wait(200);
      fs.writeFileSync(
        "tests/apuracao-resultado-smoke.png",
        (await a.webContents.capturePage()).toPNG(),
      );
      await a.webContents.executeJavaScript(
        "document.querySelector('.ap-day-filters [data-filter=extra]').click()",
      );
      await wait(100);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelectorAll('.ap-grid tr[data-date]').length",
        ),
        2,
      );
      await a.webContents.executeJavaScript(
        "document.querySelector('.ap-columns summary').click()",
      );
      await wait(100);
      assert.equal(
        await a.webContents.executeJavaScript(
          "!!document.querySelector('.ep-apuracao')",
        ),
        true,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelectorAll('.ep-apuracao tr[data-date]').length",
        ),
        2,
      );
      await a.webContents.executeJavaScript(
        "document.querySelector('.ap-columns').removeAttribute('open');document.querySelector('.ap-day-filters [data-filter=all]').click()",
      );
      await wait(100);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelectorAll('.ap-grid tr[data-date]').length",
        ),
        24,
      );
      a.setSize(430, 960);
      await wait(300);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.documentElement.scrollWidth<=window.innerWidth+1",
        ),
        true,
      );
      assert.equal(
        await a.webContents.executeJavaScript(
          "['.ap-team','.ap-employee-heading','.ap-metrics','.ap-day-content'].every(s=>document.querySelector(s).getBoundingClientRect().right<=document.querySelector('.ap-workspace').getBoundingClientRect().right)",
        ),
        true,
      );
      fs.writeFileSync(
        "tests/apuracao-mobile-smoke.png",
        (await a.webContents.capturePage()).toPNG(),
      );
      a.setSize(1440, 960);
      await wait(150);
      await a.webContents.executeJavaScript(
        "Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('Alterar filtros')).click()",
      );
      await wait(150);
      await a.webContents.executeJavaScript(
        `(()=>{const selector=document.querySelector('.apuration-filter [name=department]');selector.value=${JSON.stringify(state.employees.find((e) => e.name.startsWith("João")).department)};selector.dispatchEvent(new Event('change',{bubbles:true}));})()`,
      );
      await wait(100);
      assert.equal(
        await a.webContents.executeJavaScript(
          "document.querySelector('.apf-footer').textContent.includes('2 funcionários no filtro') && !document.querySelector('.apuration-filter button:not([type=button])').disabled",
        ),
        true,
      );
      const b = new BrowserWindow({
        show: false,
        webPreferences: { sandbox: true, partition: "web-smoke-b" },
      });
      windows.push(b);
      await b.loadURL(url);
      await wait(500);
      assert.equal((await call(b, "status")).session, null);
      assert.equal(
        (await b.webContents.executeJavaScript("window.api.call('state')")).ok,
        false,
      );
      assert.equal((await call(a, "status")).session.name, "web-admin");
      await call(a, "logout");
      assert.equal((await call(a, "status")).session, null);
      console.log(
        "WEB SMOKE OK: navegador sem preload, login isolado, 6 funcionários, apuração, logo, cartão e PDF.",
      );
    } finally {
      windows.forEach((w) => w.destroy());
      await local.close();
      service.close();
    }
    app.exit(0);
  })
  .catch((e) => {
    console.error(e);
    app.exit(1);
  });
