const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createWebServer } = require("../core/web-server.cjs");
test("servidor local valida origem, isola sessões, serializa ações e serve apenas os arquivos públicos", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "eponto-http-"));
  fs.writeFileSync(path.join(root, "index.html"), "<h1>ePonto</h1>");
  fs.writeFileSync(path.join(root, "secret.sqlite"), "privado");
  let running = 0;
  const local = createWebServer({
    root,
    port: 0,
    execute: async (ctx, action, data) => {
      assert.equal(running++, 0);
      try {
        if (action === "login") {
          await new Promise((r) => setTimeout(r, 5));
          ctx.session = { name: data.name };
        }
        if (action === "logout") ctx.session = null;
        return { session: ctx.session };
      } finally {
        running--;
      }
    },
  });
  const url = await local.start();
  const api = (action, data = {}, cookie = "", origin = url) =>
    fetch(url + "/api", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-ePonto-Client": "browser",
        Origin: origin,
        Cookie: cookie,
      },
      body: JSON.stringify({ action, data }),
    });
  try {
    assert.equal((await fetch(url + "/")).status, 200);
    assert.equal((await fetch(url + "/secret.sqlite")).status, 404);
    assert.equal((await fetch(url + "/%2e%2e/package.json")).status, 404);
    assert.equal(
      (await api("login", {}, "", "https://example.com")).status,
      403,
    );
    assert.equal((await fetch(url + "/api")).status, 405);
    const a = await api("login", { name: "admin" });
    const cookie = a.headers.get("set-cookie").split(";")[0];
    assert.ok(a.headers.get("set-cookie").includes("HttpOnly"));
    assert.equal((await a.json()).data.session.name, "admin");
    assert.equal((await (await api("status")).json()).data.session, null);
    assert.equal(
      (await (await api("status", {}, cookie)).json()).data.session.name,
      "admin",
    );
    await Promise.all([
      api("login", { name: "one" }),
      api("login", { name: "two" }),
    ]);
    await api("logout", {}, cookie);
    assert.equal(
      (await (await api("status", {}, cookie)).json()).data.session,
      null,
    );
  } finally {
    await local.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});
