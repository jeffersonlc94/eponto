const { test } = require("node:test");
const assert = require("node:assert/strict");
const { calculate } = require("../core/engine.cjs");
const {
  applyJustifications,
  validateLeave,
  validateReason,
} = require("../core/justifications.cjs");
const schedule = {
  times: ["08:00", "12:00", "14:00", "18:00"],
  working: true,
  tolerance: 0,
};
const reason = { name: "Atestado", mode: "days", paid: true, active: true };
const leave = {
  reasonName: "Atestado",
  paid: true,
  mode: "days",
  notes: "Documento apresentado",
};
const apply = (times, leaves, options = {}) =>
  applyJustifications(calculate(times, schedule, true, true), {
    schedule,
    times,
    leaves,
    ...options,
  });
test("dia inteiro abona a jornada sem criar horas trabalhadas, normais, extras ou marcações", () => {
  const r = apply([], [leave]);
  assert.equal(r.abono, 480);
  assert.equal(r.worked, 0);
  assert.equal(r.normal, 0);
  assert.equal(r.missing, 0);
  assert.equal(r.balance, 0);
  assert.equal(r.absence, false);
  assert.equal(r.extra, 0);
});
test("ausência de quatro horas pode ser abonada por quantidade ou pelo período da tarde", () => {
  for (const l of [
    { ...leave, mode: "hours", minutes: 240 },
    { ...leave, mode: "interval", startTime: "14:00", endTime: "18:00" },
  ]) {
    const r = apply(["08:00", "12:00"], [l]);
    assert.equal(r.abono, 240);
    assert.equal(r.worked, 240);
    assert.equal(r.normal, 240);
    assert.equal(r.missing, 0);
    assert.equal(r.extra, 0);
    assert.equal(r.balance, 0);
  }
});
test("períodos não abonam almoço nem horas já trabalhadas; sobreposições e quantidade não excedem a ausência", () => {
  let r = apply(
    ["08:00", "10:00", "14:00", "18:00"],
    [{ ...leave, mode: "interval", startTime: "10:00", endTime: "14:00" }],
  );
  assert.equal(r.abono, 120);
  assert.equal(r.worked, 360);
  assert.equal(r.balance, 0);
  r = apply(["08:00", "12:00", "14:00", "18:00"], [leave]);
  assert.equal(r.abono, 0);
  r = apply([], [leave, leave, { ...leave, mode: "hours", minutes: 480 }]);
  assert.equal(r.abono, 480);
  assert.equal(r.balance, 0);
  r = apply(
    [],
    [{ ...leave, mode: "interval", startTime: "12:00", endTime: "14:00" }],
  );
  assert.equal(r.abono, 0);
  assert.equal(r.missing, 480);
});
test("abono por período retira somente o atraso ou saída antecipada coberto", () => {
  const times = ["10:00", "12:00", "14:00", "16:00"];
  const r = apply(times, [
    { ...leave, mode: "interval", startTime: "16:00", endTime: "18:00" },
  ]);
  assert.equal(r.abono, 120);
  assert.equal(r.missing, 120);
  assert.equal(r.late, 120);
  assert.equal(r.early, 0);
});
test("folga, dia futuro, justificativa sem abono e cancelamento não concedem crédito indevido", () => {
  const restSchedule = { ...schedule, times: [], working: false };
  const rest = applyJustifications(calculate([], restSchedule, false, true), {
    schedule: restSchedule,
    times: [],
    leaves: [leave],
  });
  assert.equal(rest.abono, 0);
  assert.equal(apply([], [leave], { future: true }).abono, 0);
  assert.equal(apply([], [{ ...leave, paid: false }]).missing, 480);
  assert.equal(apply([], [{ ...leave, canceled: true }]).missing, 480);
  assert.equal(
    apply([], [{ ...leave, canceled: true }]).justificationLabels,
    "",
  );
});
test("atestado não esconde batidas incompletas ou inconsistentes", () => {
  const r = apply(["08:00"], [leave]);
  assert.equal(r.pending, true);
  assert.equal(r.abono, null);
  assert.equal(r.worked, null);
});
test("período de horas também abona a parte após meia-noite em jornada revisada", () => {
  const night = { times: ["19:00", "07:00"], tolerance: 0 };
  const times = ["19:00", "05:00"];
  const r = applyJustifications(calculate(times, night, true, true), {
    schedule: night,
    times,
    leaves: [
      { ...leave, mode: "interval", startTime: "05:00", endTime: "07:00" },
    ],
  });
  assert.equal(r.abono, 120);
  assert.equal(r.worked, 600);
  assert.equal(r.missing, 0);
});
test("valida motivo, datas, horas, intervalos e descrição", () => {
  validateReason(reason);
  assert.throws(() => validateReason({ ...reason, mode: "outro" }));
  const base = { from: "2026-10-01", to: "2026-10-02", notes: "Teste" };
  validateLeave(base, reason);
  assert.throws(() => validateLeave({ ...base, to: "2026-09-30" }, reason));
  assert.throws(() => validateLeave({ ...base, from: "2026-02-30" }, reason));
  assert.throws(() => validateLeave({ ...base, notes: "" }, reason));
  assert.throws(() => validateLeave(base, { ...reason, active: false }));
  assert.throws(() =>
    validateLeave({ ...base, minutes: 240 }, { ...reason, mode: "hours" }),
  );
  assert.throws(() =>
    validateLeave(
      { ...base, to: base.from, minutes: 0 },
      { ...reason, mode: "hours" },
    ),
  );
  assert.throws(() =>
    validateLeave(
      { ...base, to: base.from, startTime: "08:00", endTime: "08:00" },
      { ...reason, mode: "interval" },
    ),
  );
});
