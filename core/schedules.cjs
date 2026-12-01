const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMinutes = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
function ordered(times) {
  const result = [];
  let offset = 0;
  for (const time of times) {
    let value = toMinutes(time) + offset;
    if (result.length && value < result.at(-1)) {
      offset += 1440;
      value += 1440;
    }
    result.push(value);
  }
  return result;
}
function validDate(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value + "T00:00:00Z")) &&
    new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value
  );
}
function daySchedule(schedule, date, assignment = {}) {
  if (!schedule) return undefined;
  const day = new Date(date + "T12:00:00Z").getUTCDay();
  if (schedule.kind === "Cíclica") {
    const anchor = assignment.cycleStart || schedule.cycleStart;
    if (!validDate(anchor) || !validDate(date) || !schedule.cycle?.length)
      return undefined;
    const elapsed = Math.round(
      (Date.parse(date + "T00:00:00Z") - Date.parse(anchor + "T00:00:00Z")) /
        86400000,
    );
    const index =
      ((elapsed % schedule.cycle.length) + schedule.cycle.length) %
      schedule.cycle.length;
    const row = schedule.cycle[index];
    return {
      ...schedule,
      ...row,
      cycleDay: index + 1,
      times: row.times || [],
      working: !!row.times?.length,
    };
  }
  if (schedule.week) {
    const row = schedule.week.find((r) => Number(r.day) === day);
    return {
      ...schedule,
      ...(row || {}),
      times: row?.times || [],
      working: !!row?.times?.length,
    };
  }
  const times = [
    schedule.start,
    schedule.breakStart,
    schedule.breakEnd,
    schedule.end,
  ].filter(Boolean);
  return {
    ...schedule,
    times,
    working: (schedule.days || [1, 2, 3, 4, 5]).includes(day),
  };
}
function validateSchedule(s) {
  if (!s.name?.trim()) throw Error("Informe o nome do horário.");
  if (s.kind && !["Semanal", "Cíclica"].includes(s.kind))
    throw Error("Tipo de repetição inválido.");
  if (s.kind === "Cíclica" || s.week) {
    const cyclic = s.kind === "Cíclica";
    const rows = cyclic ? s.cycle : s.week;
    if (
      cyclic &&
      (!validDate(s.cycleStart) ||
        !Array.isArray(rows) ||
        rows.length < 2 ||
        rows.length > 31)
    )
      throw Error("Informe o início do ciclo e uma sequência de 2 a 31 dias.");
    if (
      !cyclic &&
      (!Array.isArray(rows) ||
        rows.length !== 7 ||
        new Set(rows.map((r) => r.day)).size !== 7)
    )
      throw Error("Informe os sete dias da semana.");
    for (const [index, row] of rows.entries()) {
      if (
        !Number.isInteger(row.day) ||
        row.day < 0 ||
        row.day > (cyclic ? rows.length - 1 : 6) ||
        (cyclic && row.day !== index) ||
        !Array.isArray(row.times) ||
        ![0, 2, 4, 6].includes(row.times.length) ||
        row.times.some((t) => !timePattern.test(t))
      )
        throw Error(
          "Preencha entradas e saídas em pares, sem deixar horários intermediários vazios.",
        );
      if (row.overnight && !timePattern.test(row.turnEnd || ""))
        throw Error("Informe até que horário vai a virada noturna.");
      if (row.dsr && row.times.length)
        throw Error("O DSR deve ficar em um dia sem horário de trabalho.");
      const times = ordered(row.times);
      if (
        times.some((t, i) => i && t <= times[i - 1]) ||
        (times.length && times.at(-1) - times[0] > 1440)
      )
        throw Error("Confira a sequência dos horários da jornada.");
    }
  } else if (
    !timePattern.test(s.start) ||
    !timePattern.test(s.end) ||
    !Array.isArray(s.days) ||
    s.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6) ||
    !!s.breakStart !== !!s.breakEnd ||
    [s.breakStart, s.breakEnd].filter(Boolean).some((t) => !timePattern.test(t))
  )
    throw Error("Jornada inválida.");
  for (const k of ["tolerance", "tolerancePerPunch", "toleranceDaily"])
    if (
      s[k] != null &&
      (!Number.isFinite(Number(s[k])) || Number(s[k]) < 0 || Number(s[k]) > 180)
    )
      throw Error("Tolerância inválida.");
}
module.exports = {
  daySchedule,
  validateSchedule,
  ordered,
  toMinutes,
  validDate,
};
