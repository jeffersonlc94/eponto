const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { parse, analyze } = require("../core/engine.cjs");
const {
  daySchedule,
  validDate,
  validateSchedule,
} = require("../core/schedules.cjs");

function seedDemo({ database, from, to, outputDir }) {
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/Sao_Paulo",
  });
  if (
    !validDate(from) ||
    !validDate(to) ||
    from > to ||
    to > today ||
    from.slice(0, 7) !== to.slice(0, 7)
  )
    throw Error("Informe um período passado dentro do mesmo mês.");
  if (!fs.existsSync(database)) throw Error("Banco do sistema não encontrado.");
  const tag = `demo-v1-${from}-${to}`;
  const db = new DatabaseSync(database);
  db.exec("PRAGMA busy_timeout=10000; PRAGMA foreign_keys=ON;");
  const existing = db.prepare("SELECT * FROM imports WHERE id=?").get(tag);
  if (existing) {
    db.close();
    return { alreadyCreated: true, punches: existing.inserted, from, to };
  }
  const entities = db
    .prepare("SELECT * FROM entities")
    .all()
    .map((r) => ({ type: r.type, ...JSON.parse(r.data), id: r.id }));
  if (
    entities.some(
      (e) => e.type === "closure" && e.closed && e.month === from.slice(0, 7),
    )
  ) {
    db.close();
    throw Error("A competência está fechada. Nenhum dado foi criado.");
  }
  const row = (day, times) => ({
    day,
    times,
    freeLunch: false,
    compensated: false,
    neutral: false,
  });
  const schedules = [
    {
      id: `${tag}-weekly`,
      name: "Comercial 44h [DEMO]",
      kind: "Semanal",
      active: true,
      tolerance: 0,
      week: Array.from({ length: 7 }, (_, day) =>
        row(
          day,
          day === 0
            ? []
            : day === 6
              ? ["08:00", "12:00"]
              : ["08:00", "12:00", "14:00", "18:00"],
        ),
      ),
    },
    {
      id: `${tag}-six`,
      name: "Atendimento 6h [DEMO]",
      kind: "Semanal",
      active: true,
      tolerance: 0,
      week: Array.from({ length: 7 }, (_, day) =>
        row(day, day === 0 ? [] : ["07:00", "13:00"]),
      ),
    },
    {
      id: `${tag}-cycle`,
      name: "Vigilância 12×36 [DEMO]",
      kind: "Cíclica",
      active: true,
      tolerance: 0,
      cycleStart: from,
      cycle: [row(0, ["08:00", "20:00"]), row(1, [])],
    },
  ];
  schedules.forEach(validateSchedule);
  const nextDate = new Date(from + "T12:00:00Z");
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const specs = [
    [
      "Ana Martins",
      "Administrativo",
      "Assistente administrativa",
      0,
      "regular",
    ],
    ["Bruno Costa", "Administrativo", "Analista", 0, "delay-extra"],
    [
      "Carla Souza",
      "Administrativo",
      "Auxiliar administrativa",
      0,
      "incomplete",
    ],
    ["Diego Almeida", "Atendimento", "Atendente", 1, "nearby"],
    ["João Pereira", "Vigilância", "Vigilante", 2, "guard-a"],
    ["Pedro Santos", "Vigilância", "Vigilante", 2, "guard-b"],
  ];
  const employees = specs.map(
    ([name, department, job, scheduleIndex, scenario], i) => ({
      id: `${tag}-employee-${i + 1}`,
      name: `${name} [DEMO]`,
      clockId: String(990001 + i),
      registration: `DEMO-${i + 1}`,
      department: `Demonstração / ${department}`,
      job,
      admission: from,
      active: true,
      scheduleId: schedules[scheduleIndex].id,
      cycleStart:
        scheduleIndex === 2
          ? i === 4
            ? from
            : nextDate.toISOString().slice(0, 10)
          : undefined,
      scenario,
    }),
  );
  for (const employee of employees) {
    if (
      entities.some(
        (e) =>
          e.id === employee.id ||
          (e.type === "employee" && e.clockId === employee.clockId),
      )
    ) {
      db.close();
      throw Error(
        `ID de demonstração já utilizado: ${employee.clockId}. Nenhum dado foi alterado.`,
      );
    }
  }
  const lines = ["No\tTMNo\tEnNo\tName\tGMNo\tMode\tDateTime"];
  let sequence = 1;
  for (const employee of employees) {
    const schedule = schedules.find((s) => s.id === employee.scheduleId);
    for (
      let day = new Date(from + "T12:00:00Z");
      day <= new Date(to + "T12:00:00Z");
      day.setUTCDate(day.getUTCDate() + 1)
    ) {
      const date = day.toISOString().slice(0, 10);
      const plan = daySchedule(schedule, date, {
        cycleStart: employee.cycleStart,
      });
      if (!plan.working) continue;
      const n = day.getUTCDate();
      if (
        (employee.scenario === "delay-extra" && n === 14) ||
        (employee.scenario === "guard-a" && n === 13)
      )
        continue;
      let times = [...plan.times];
      if (employee.scenario === "delay-extra") {
        if (day.getUTCDay() === 1) times[0] = "08:18";
        if (day.getUTCDay() === 3) times[times.length - 1] = "18:45";
      }
      if (employee.scenario === "incomplete") {
        if (n === 22) times.pop();
        else if (day.getUTCDay() === 5) times[times.length - 1] = "17:30";
      }
      if (employee.scenario === "guard-b" && n === 10) times[0] = "08:20";
      if (employee.scenario === "guard-b" && n === 20)
        times[times.length - 1] = "20:40";
      times = times.map((t) => t + ":00");
      if (employee.scenario === "nearby" && n === 10)
        times.splice(1, 0, "07:00:15");
      for (const time of times)
        lines.push(
          `${sequence++}\tDEMO\t${employee.clockId}\t${employee.name}\t0\t1\t${date.replaceAll("-", "/")} ${time}`,
        );
    }
  }
  const text = lines.join("\n") + "\n";
  const records = analyze(parse(text));
  fs.mkdirSync(outputDir, { recursive: true });
  const txtPath = path.join(outputDir, `marcacoes-demo-${from}-${to}.txt`);
  fs.writeFileSync(txtPath, text);
  const backupDir = path.join(path.dirname(database), "backups");
  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(backupDir, `antes-demo-${Date.now()}.sqlite`);
  db.prepare("VACUUM INTO ?").run(backupPath);
  const at = new Date().toISOString();
  const audit = (action, data) =>
    db
      .prepare("INSERT INTO audit(actor,action,data,at) VALUES(?,?,?,?)")
      .run(
        "Demonstração solicitada pelo usuário",
        action,
        JSON.stringify(data),
        at,
      );
  const save = (type, data) => {
    db.prepare("INSERT INTO entities(id,type,data) VALUES(?,?,?)").run(
      data.id,
      type,
      JSON.stringify(data),
    );
    audit("Salvar " + type, { current: data, demo: true });
  };
  db.exec("BEGIN IMMEDIATE");
  try {
    schedules.forEach((s) => save("schedule", s));
    employees.forEach((employee) => {
      save("employee", employee);
      save("assignment", {
        id: `${employee.id}-assignment`,
        employeeId: employee.id,
        scheduleId: employee.scheduleId,
        effective: from,
        cycleStart: employee.cycleStart,
      });
    });
    save("device", {
      id: `${tag}-device`,
      code: "DEMO",
      name: "Relógio de demonstração",
    });
    const issues = records.filter((r) => r.flags.length).length;
    db.prepare("INSERT INTO imports VALUES(?,?,?,?,?,?,?)").run(
      tag,
      path.basename(txtPath),
      at,
      records.length,
      records.length,
      0,
      issues,
    );
    const insert = db.prepare("INSERT INTO punches VALUES(?,?,?,?,?,?)");
    records.forEach((r) =>
      insert.run(r.key, r.TMNo, r.EnNo, r.DateTime, JSON.stringify(r), tag),
    );
    audit("Importação de demonstração", {
      id: tag,
      inserted: records.length,
      issues,
      from,
      to,
      employees: employees.map((e) => e.id),
    });
    db.exec("COMMIT");
    db.close();
    return {
      employees: employees.length,
      schedules: schedules.length,
      punches: records.length,
      issues,
      from,
      to,
      backupPath,
      txtPath,
    };
  } catch (error) {
    db.exec("ROLLBACK");
    db.close();
    throw error;
  }
}
if (require.main === module) {
  const args = process.argv.slice(2);
  const value = (name) => args[args.indexOf(name) + 1];
  if (
    !["--database", "--from", "--to", "--output"].every((name) =>
      args.includes(name),
    )
  )
    throw Error(
      "Uso: node scripts/seed-demo.cjs --database CAMINHO --from AAAA-MM-DD --to AAAA-MM-DD --output PASTA",
    );
  console.log(
    JSON.stringify(
      seedDemo({
        database: path.resolve(value("--database")),
        from: value("--from"),
        to: value("--to"),
        outputDir: path.resolve(value("--output")),
      }),
      null,
      2,
    ),
  );
}
module.exports = { seedDemo };
