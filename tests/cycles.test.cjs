const { test } = require("node:test");
const assert = require("node:assert/strict");
const { daySchedule, validateSchedule } = require("../core/schedules.cjs");
const { calculate } = require("../core/engine.cjs");
const cyclic = {
  name: "Vigilantes 12×36",
  kind: "Cíclica",
  cycleStart: "2026-10-01",
  cycle: [
    { day: 0, times: ["08:00", "20:00"], compensated: true },
    { day: 1, times: [] },
  ],
};
test("12×36 alterna dois vigilantes com âncoras consecutivas, inclusive antes da âncora", () => {
  validateSchedule(cyclic);
  for (let i = 1; i <= 15; i++) {
    const date = `2026-10-${String(i).padStart(2, "0")}`;
    const a = daySchedule(cyclic, date, { cycleStart: "2026-10-01" });
    const b = daySchedule(cyclic, date, { cycleStart: "2026-10-02" });
    assert.equal(a.working, i % 2 === 1);
    assert.equal(b.working, !a.working);
    assert.equal(calculate([], a, a.working).planned, a.working ? 720 : 0);
    assert.equal(calculate([], b, b.working).absence, b.working);
  }
});
test("ciclo atravessa meses, anos e ano bissexto sem reiniciar na semana", () => {
  for (const [start, next, third] of [
    ["2026-10-31", "2026-11-01", "2026-11-02"],
    ["2026-12-31", "2027-01-01", "2027-01-02"],
    ["2028-02-28", "2028-02-29", "2028-03-01"],
  ]) {
    const s = { ...cyclic, cycleStart: start };
    assert.equal(daySchedule(s, start).working, true);
    assert.equal(daySchedule(s, next).working, false);
    assert.equal(daySchedule(s, third).working, true);
  }
});
test("ciclo personalizado 5×1 e turno noturno preservam cálculo", () => {
  const s = {
    ...cyclic,
    cycle: Array.from({ length: 6 }, (_, day) => ({
      day,
      times: day < 5 ? ["08:00", "15:00"] : [],
    })),
  };
  validateSchedule(s);
  assert.equal(daySchedule(s, "2026-10-06").working, false);
  assert.equal(daySchedule(s, "2026-10-07").working, true);
  const night = {
    ...cyclic,
    cycle: [
      { day: 0, times: ["19:00", "07:00"], compensated: true },
      { day: 1, times: [] },
    ],
  };
  validateSchedule(night);
  const schedule = daySchedule(night, "2026-10-01");
  const r = calculate(["19:00", "07:00"], schedule, true, true);
  assert.equal(r.worked, 720);
  assert.equal(r.extra, 0);
});
test("rejeita ciclos sem âncora válida, com dias inválidos ou horários incompletos", () => {
  for (const s of [
    { ...cyclic, cycleStart: "" },
    { ...cyclic, cycleStart: "2026-02-30" },
    { ...cyclic, cycle: [] },
    { ...cyclic, cycle: [{ day: 0, times: [] }] },
    {
      ...cyclic,
      cycle: [
        { day: 1, times: [] },
        { day: 0, times: [] },
      ],
    },
    {
      ...cyclic,
      cycle: [
        { day: 0, times: ["08:00"] },
        { day: 1, times: [] },
      ],
    },
    { ...cyclic, kind: "Outro" },
  ])
    assert.throws(() => validateSchedule(s));
});
