const { validDate, ordered } = require("./schedules.cjs");
const modes = ["days", "interval", "hours"];
const defaultReasons = [
  { id: "reason-vacation", name: "Férias", code: "FER", mode: "days" },
  { id: "reason-rest", name: "Folga", code: "FOL", mode: "days" },
  { id: "reason-medical", name: "Atestado médico", code: "ATM", mode: "days" },
  {
    id: "reason-marriage",
    name: "Licença casamento",
    code: "CAS",
    mode: "days",
  },
  {
    id: "reason-period",
    name: "Ausência por período",
    code: "AUS",
    mode: "interval",
  },
  { id: "reason-hours", name: "Abono de horas", code: "ABH", mode: "hours" },
].map((r) => ({ ...r, paid: true, active: true }));
function validateReason(data) {
  if (
    !data.name?.trim() ||
    data.name.length > 120 ||
    !modes.includes(data.mode) ||
    typeof data.paid !== "boolean" ||
    typeof data.active !== "boolean"
  )
    throw Error(
      "Informe nome, modalidade, efeito e situação válidos para o motivo.",
    );
}
function validateLeave(data, reason) {
  if (!reason || reason.active === false)
    throw Error("Selecione um motivo ativo.");
  if (!validDate(data.from) || !validDate(data.to) || data.from > data.to)
    throw Error("Informe as datas de início e fim em ordem válida.");
  if (reason.mode !== "days" && data.from !== data.to)
    throw Error("Para abono por horas ou período, selecione um único dia.");
  if (
    reason.mode === "hours" &&
    (!Number.isInteger(data.minutes) ||
      data.minutes <= 0 ||
      data.minutes > 1440)
  )
    throw Error(
      "Informe uma quantidade de horas maior que zero e de até 24 horas.",
    );
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (
    reason.mode === "interval" &&
    (!timePattern.test(data.startTime) ||
      !timePattern.test(data.endTime) ||
      data.startTime === data.endTime)
  )
    throw Error("Informe o horário inicial e final da ausência.");
  if (!data.notes?.trim())
    throw Error("Informe a descrição ou justificativa do lançamento.");
}
function minuteSet(times) {
  const values = ordered(times);
  const set = new Set();
  for (let i = 0; i < values.length; i += 2)
    for (let m = values[i]; m < values[i + 1]; m++) set.add(m);
  return set;
}
function applyJustifications(
  result,
  { schedule, times, leaves, future = false },
) {
  const active = leaves.filter((l) => !l.canceled);
  const metadata = {
    justificationLabels: [...new Set(active.map((l) => l.reasonName))].join(
      " / ",
    ),
    justificationNotes: active
      .map(
        (l) =>
          `${l.reasonName}${l.mode === "interval" ? ` (${l.startTime}–${l.endTime})` : l.mode === "hours" ? ` (${String(Math.floor(l.minutes / 60)).padStart(2, "0")}:${String(l.minutes % 60).padStart(2, "0")})` : ""}: ${l.notes}`,
      )
      .join("; "),
    justifications: active,
  };
  if (result.pending || future || !schedule)
    return { ...result, ...metadata, abono: result.pending ? null : 0 };
  const planned = minuteSet(schedule.times || []);
  const actual = minuteSet(times);
  const eligible = new Set([...planned].filter((m) => !actual.has(m)));
  const covered = new Set();
  let quantity = 0;
  for (const leave of active.filter((l) => l.paid)) {
    if (leave.mode === "hours") {
      quantity += leave.minutes;
      continue;
    }
    let start = -Infinity,
      end = Infinity;
    if (leave.mode === "interval") {
      [start, end] = ordered([leave.startTime, leave.endTime]);
      // A morning interval can belong to the second civil day of a night shift.
      if (
        planned.size &&
        Math.max(...planned) >= 1440 &&
        end <= Math.min(...planned)
      ) {
        start += 1440;
        end += 1440;
      }
    }
    for (const m of eligible) if (m >= start && m < end) covered.add(m);
  }
  const intervalCredit = Math.min(result.missing || 0, covered.size);
  const quantityCredit = Math.min(
    Math.max(0, (result.missing || 0) - intervalCredit),
    quantity,
  );
  const abono = intervalCredit + quantityCredit;
  const missing = Math.max(0, (result.missing || 0) - abono);
  const plan = ordered(schedule.times || []),
    work = ordered(times);
  let lateCredit = 0,
    earlyCredit = 0;
  for (let i = 0; i < plan.length; i += 2) {
    const actualStart =
      work.length === plan.length ? work[i] : i === 0 ? work[0] : undefined;
    const actualEnd =
      work.length === plan.length
        ? work[i + 1]
        : i === plan.length - 2
          ? work.at(-1)
          : undefined;
    for (const m of covered) {
      if (
        actualStart != null &&
        m >= plan[i] &&
        m < Math.min(actualStart, plan[i + 1])
      )
        lateCredit++;
      if (
        actualEnd != null &&
        m >= Math.max(actualEnd, plan[i]) &&
        m < plan[i + 1]
      )
        earlyCredit++;
    }
  }
  let late = Math.max(
    0,
    (result.late || 0) - Math.min(intervalCredit, lateCredit),
  );
  let early = Math.max(
    0,
    (result.early || 0) - Math.min(intervalCredit, earlyCredit),
  );
  const lateQuantity = Math.min(quantityCredit, late);
  late -= lateQuantity;
  early = Math.max(0, early - (quantityCredit - lateQuantity));
  if (!missing && abono) {
    late = 0;
    early = 0;
  }
  return {
    ...result,
    ...metadata,
    abono,
    missing,
    late,
    early,
    balance: result.balance + abono,
    absence: result.absence && missing > 0,
  };
}
module.exports = {
  defaultReasons,
  validateReason,
  validateLeave,
  applyJustifications,
};
