const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parse, analyze, calculate } = require("../core/engine.cjs");
const fixture = fs.readFileSync(
  require("node:path").join(__dirname, "fixtures/AGL_001.TXT"),
  "utf8",
);
test("arquivo anonimizado: 16 registros, campos vazios preservados, EnNo e sete datas suspeitas", () => {
  const r = parse(fixture);
  assert.equal(r.length, 16);
  assert.equal(r[0].Name, "");
  assert.equal(r[6].Name, "PESSOA TESTE");
  assert.equal(r[6].EnNo, "2");
  assert.equal(r.filter((x) => x.flags.includes("Data suspeita")).length, 7);
  assert.equal(new Set(r.map((x) => x.key)).size, 16);
  assert.deepEqual(
    parse(fixture).map((x) => x.key),
    r.map((x) => x.key),
  );
});
test("detecta proximidade sem eliminar registros", () => {
  const r = analyze(parse(fixture));
  assert.equal(r.length, 16);
  assert.ok(r[0].flags.includes("Marcações próximas"));
  assert.ok(!r[6].flags.includes("Marcações próximas"));
});
test("rejeita cabeçalho e sinaliza data inválida", () => {
  assert.throws(() => parse("qualquer"));
  assert.ok(
    parse(fixture.replace("2026/01/01", "2026/02/30"))[6].flags.includes(
      "Formato inválido",
    ),
  );
});
test("não presume entrada/saída sem confirmação", () => {
  assert.equal(calculate(["08:00", "18:00"]).worked, null);
  assert.equal(calculate(["08:00"], undefined, true, true).pending, true);
});
test("jornada com intervalo, atraso e extra sem compensação", () => {
  const r = calculate(
    ["08:15", "12:00", "14:00", "18:30"],
    undefined,
    true,
    true,
  );
  assert.equal(r.planned, 480);
  assert.equal(r.worked, 495);
  assert.equal(r.late, 15);
  assert.equal(r.extra, 30);
  assert.equal(r.balance, 15);
});
test("falta, descanso e tolerância", () => {
  assert.equal(calculate([], undefined, true).absence, true);
  assert.equal(calculate([], undefined, false).planned, 0);
  assert.equal(
    calculate(
      ["08:03", "12:00", "14:00", "18:03"],
      {
        start: "08:00",
        breakStart: "12:00",
        breakEnd: "14:00",
        end: "18:00",
        tolerance: 5,
      },
      true,
      true,
    ).late,
    0,
  );
  assert.equal(
    calculate(["08:00", "10:00"], undefined, false, true).extra,
    120,
  );
});
test("jornada noturna cruza meia-noite", () => {
  const r = calculate(
    ["22:00", "02:00", "03:00", "07:00"],
    { start: "22:00", breakStart: "02:00", breakEnd: "03:00", end: "07:00" },
    true,
    true,
  );
  assert.equal(r.worked, 480);
  assert.equal(r.planned, 480);
  assert.equal(r.extra, 0);
});
test("trabalho no intervalo conta como extra sem compensar atraso", () => {
  const r = calculate(
    ["08:15", "12:30", "14:00", "18:00"],
    undefined,
    true,
    true,
  );
  assert.equal(r.extra, 30);
  assert.equal(r.late, 15);
  assert.equal(r.balance, 15);
});
test("atraso no retorno e saída antecipada são separados", () => {
  const r = calculate(
    ["08:00", "11:45", "14:10", "18:00"],
    undefined,
    true,
    true,
  );
  assert.equal(r.late, 10);
  assert.equal(r.early, 15);
  assert.equal(r.worked, 455);
});
