const { test } = require("node:test");
const assert = require("node:assert/strict");
const { calculate } = require("../core/engine.cjs");
const { daySchedule, validateSchedule } = require("../core/schedules.cjs");
const { reportHTML } = require("../core/report.cjs");
const week = Array.from({ length: 7 }, (_, day) => ({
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
}));
const schedule = {
  name: "Horário Comercial",
  kind: "Semanal",
  week,
  tolerance: 0,
};
test("jornada de referência: semana 44h e sábado 4h", () => {
  validateSchedule(schedule);
  assert.equal(
    calculate([], daySchedule(schedule, "2026-10-17"), true).planned,
    240,
  );
  assert.equal(daySchedule(schedule, "2026-10-18").working, false);
  assert.equal(
    [19, 20, 21, 22, 23, 24].reduce(
      (n, d) =>
        n + calculate([], daySchedule(schedule, "2026-10-" + d), true).planned,
      0,
    ),
    2640,
  );
});
test("almoço livre e compensado: exemplo 01/10 do cartão tem 8h13 trabalhadas", () => {
  const s = daySchedule(schedule, "2026-10-01");
  const r = calculate(["07:52", "13:01", "15:00", "18:04"], s, true, true);
  assert.equal(r.worked, 493);
  assert.equal(r.normal, 480);
  assert.equal(r.extra, 13);
  assert.equal(r.interval, 119);
  assert.equal(r.missing, 0);
});
test("compensado: atraso sem compensação suficiente reduz horas normais", () => {
  const r = calculate(
    ["09:17", "13:08", "15:04", "17:25"],
    daySchedule(schedule, "2026-10-06"),
    true,
    true,
  );
  assert.equal(r.worked, 372);
  assert.equal(r.normal, 372);
  assert.equal(r.extra, 0);
  assert.equal(r.missing, 108);
});
test("almoço livre não classifica o deslocamento do intervalo como hora extra", () => {
  const r = calculate(
    ["08:00", "13:00", "15:00", "18:00"],
    { ...daySchedule(schedule, "2026-10-01"), compensated: false },
    true,
    true,
  );
  assert.equal(r.worked, 480);
  assert.equal(r.extra, 0);
  assert.equal(r.late, 0);
  assert.equal(r.normal, 480);
});
test("sem compensação mantém atraso e extra separados", () => {
  const s = {
    ...daySchedule(schedule, "2026-10-01"),
    freeLunch: false,
    compensated: false,
  };
  const r = calculate(["08:15", "12:00", "14:00", "18:30"], s, true, true);
  assert.equal(r.normal, 465);
  assert.equal(r.late, 15);
  assert.equal(r.extra, 30);
  assert.equal(r.missing, 15);
});
test("tolerância por batida respeita limite diário e não altera total real", () => {
  const s = {
    ...daySchedule(schedule, "2026-10-01"),
    toleranceMode: "perPunch",
    tolerancePerPunch: 5,
    toleranceDaily: 10,
  };
  const r = calculate(["08:03", "12:00", "14:00", "18:04"], s, true, true);
  assert.equal(r.worked, 481);
  assert.equal(r.extra, 0);
  assert.equal(r.late, 0);
  const outside = calculate(
    ["08:06", "12:00", "14:00", "18:00"],
    s,
    true,
    true,
  );
  assert.equal(outside.missing, 6);
});
test("neutro sem marcações não gera falta e sequência ímpar é pendente", () => {
  const s = { ...daySchedule(schedule, "2026-10-01"), neutral: true };
  assert.equal(calculate([], s, true, true).absence, false);
  assert.equal(calculate(["08:04"], s, true, true).pending, true);
});
test("noturno e intervalos são minutos reais", () => {
  const r = calculate(
    ["22:00", "02:00", "03:00", "07:00"],
    { times: ["22:00", "02:00", "03:00", "07:00"] },
    true,
    true,
  );
  assert.equal(r.worked, 480);
  assert.equal(r.interval, 60);
  assert.equal(r.night, 360);
});
test("jornada inválida não é aceita", () => {
  assert.throws(() =>
    validateSchedule({ ...schedule, week: [{ day: 1, times: ["08:00"] }] }),
  );
  assert.throws(() =>
    validateSchedule({
      ...schedule,
      week: week.map((r) =>
        r.day === 1 ? { ...r, times: ["08:00", "25:00"] } : r,
      ),
    }),
  );
});
test("cartão usa campos do modelo e escapa texto sem copiar dados do anexo", () => {
  const html = reportHTML({
    employee: {
      name: "Teste <script>alert(1)</script>",
      pis: "123",
      ctps: "456",
    },
    company: { name: "Empresa", stateRegistration: "789" },
    rows: [
      {
        date: "2026-10-01",
        times: ["08:00"],
        expectedTimes: week[1].times,
        pending: true,
        normal: null,
        worked: null,
        notes: "Pendente",
      },
    ],
    from: "2026-10-01",
    to: "2026-10-01",
    schedules: [schedule],
  });
  assert.ok(html.includes("HORÁRIO DE TRABALHO"));
  assert.ok(html.includes("PIS DO FUNCIONÁRIO"));
  assert.ok(html.includes("TOTAL<br>NORMAIS"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("não são definitivos"));
});
