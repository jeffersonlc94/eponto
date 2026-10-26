const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const database = process.argv[2];
if (!database || !fs.existsSync(database))
  throw Error("Informe o banco existente do sistema.");
const db = new DatabaseSync(database);
const existing = db
  .prepare("SELECT * FROM entities WHERE type=? LIMIT 1")
  .get("company");
const previous = existing ? JSON.parse(existing.data) : {};
if (
  previous.name &&
  !previous.name.includes("DEMO") &&
  !previous.name.includes("Aurora")
)
  throw Error("Já existe uma empresa cadastrada. Não foi substituída.");
const logo =
  "data:image/png;base64," +
  fs
    .readFileSync(path.join(__dirname, "../public/brand/aurora-logo.png"))
    .toString("base64");
const company = {
  ...previous,
  id: existing?.id || "demo-company-aurora",
  name: "Aurora Serviços Integrados Ltda. [DEMO]",
  tradeName: "Aurora Serviços Integrados",
  cnpj: "00.000.000/0000-00",
  stateRegistration: "ISENTO",
  address: "Avenida Exemplo, 100 — Centro — São Paulo/SP",
  phone: "(11) 0000-0000",
  extraPercent: previous.extraPercent ?? 50,
  bankEnabled: previous.bankEnabled ?? false,
  compensateDelays: previous.compensateDelays ?? false,
  autoBackup: previous.autoBackup ?? false,
  logo,
};
const backups = path.join(path.dirname(database), "backups");
fs.mkdirSync(backups, { recursive: true });
db.prepare("VACUUM INTO ?").run(
  path.join(backups, "antes-empresa-demo-" + Date.now() + ".sqlite"),
);
db.exec("BEGIN IMMEDIATE");
try {
  db.prepare(
    "INSERT INTO entities(id,type,data) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
  ).run(company.id, "company", JSON.stringify(company));
  db.prepare("INSERT INTO audit(actor,action,data,at) VALUES(?,?,?,?)").run(
    "Demonstração solicitada pelo usuário",
    "Empresa de demonstração",
    JSON.stringify({ previous, current: company }),
    new Date().toISOString(),
  );
  db.exec("COMMIT");
  console.log("Empresa de demonstração cadastrada: " + company.name);
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
} finally {
  db.close();
}
