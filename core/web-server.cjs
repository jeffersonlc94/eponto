const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".woff2": "font/woff2",
};
function createWebServer({ root, execute, port = 17860, devOrigin }) {
  const sessions = new Map();
  let queue = Promise.resolve();
  const server = http.createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "same-origin");
    const origin = `http://127.0.0.1:${server.address().port}`;
    const json = (code, data) => {
      res.writeHead(code, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      if (req.headers.host !== new URL(origin).host)
        return json(403, { ok: false, error: "Endereço local inválido." });
      const url = new URL(req.url, origin);
      if (req.method === "GET" && url.pathname === "/health")
        return json(200, { application: "eponto", version: "1.0.0" });
      if (url.pathname === "/api") {
        if (req.method !== "POST")
          return json(405, { ok: false, error: "Método não permitido." });
        if (
          ![origin, devOrigin].filter(Boolean).includes(req.headers.origin) ||
          req.headers["x-eponto-client"] !== "browser" ||
          !req.headers["content-type"]?.startsWith("application/json")
        )
          return json(403, {
            ok: false,
            error: "Solicitação de origem não autorizada.",
          });
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (Buffer.byteLength(body) > 12 * 1024 * 1024)
            return json(413, { ok: false, error: "Solicitação muito grande." });
        }
        let payload;
        try {
          payload = JSON.parse(body);
        } catch {
          return json(400, { ok: false, error: "Solicitação inválida." });
        }
        if (
          typeof payload.action !== "string" ||
          !payload.data ||
          typeof payload.data !== "object" ||
          Array.isArray(payload.data)
        )
          return json(400, { ok: false, error: "Solicitação inválida." });
        const now = Date.now();
        for (const [key, value] of sessions)
          if (now - value.at > (value.session ? 12 * 3600000 : 30 * 60000))
            sessions.delete(key);
        let token = (req.headers.cookie || "")
          .split(";")
          .map((p) => p.trim())
          .find((p) => p.startsWith("eponto_session="))
          ?.slice(15);
        if (!sessions.has(token)) {
          if (sessions.size >= 128) {
            let oldest = null;
            for (const [key, value] of sessions)
              if (!value.session && (!oldest || value.at < sessions.get(oldest).at))
                oldest = key;
            if (!oldest)
              return json(503, { ok: false, error: "Muitas sessões abertas." });
            sessions.delete(oldest);
          }
          token = crypto.randomBytes(32).toString("hex");
          sessions.set(token, { session: null, preview: [], at: now });
          res.setHeader(
            "Set-Cookie",
            `eponto_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`,
          );
        }
        const context = sessions.get(token);
        context.at = now;
        const run = async () => {
          try {
            if (sessions.get(token) !== context) {
              context.session = null;
              context.preview = [];
            }
            const data = await execute(context, payload.action, payload.data);
            if (payload.action === "restore" && data) sessions.clear();
            return { ok: true, data };
          } catch (e) {
            return { ok: false, error: e.message };
          }
        };
        const operation = queue.then(run, run);
        queue = operation.then(
          () => {},
          () => {},
        );
        return json(200, await operation);
      }
      if (!["GET", "HEAD"].includes(req.method))
        return json(405, { ok: false, error: "Método não permitido." });
      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        return json(400, { ok: false, error: "Caminho inválido." });
      }
      const file = path.resolve(
        root,
        "." + (pathname === "/" ? "/index.html" : pathname),
      );
      const relative = path.relative(root, file);
      if (
        relative.startsWith("..") ||
        path.isAbsolute(relative) ||
        !mime[path.extname(file)]
      )
        return json(404, { ok: false, error: "Arquivo não encontrado." });
      let content;
      try {
        content = await fs.promises.readFile(file);
      } catch {
        return json(404, { ok: false, error: "Arquivo não encontrado." });
      }
      res.writeHead(200, {
        "Content-Type": mime[path.extname(file)],
        "Cache-Control": "no-cache",
      });
      res.end(req.method === "HEAD" ? undefined : content);
    } catch (e) {
      if (!res.headersSent)
        json(500, { ok: false, error: "Falha ao processar solicitação." });
      else res.end();
    }
  });
  return {
    server,
    sessions,
    start: () =>
      new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, "127.0.0.1", () =>
          resolve(`http://127.0.0.1:${server.address().port}`),
        );
      }),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
module.exports = { createWebServer };
