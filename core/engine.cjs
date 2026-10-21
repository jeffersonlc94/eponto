const crypto = require("node:crypto");
function parse(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const header = lines.shift().split("\t");
  if (header.join("|") !== "No|TMNo|EnNo|Name|GMNo|Mode|DateTime")
    throw Error("Cabeçalho Duravell inválido.");
  return lines.flatMap((raw, i) => {
    if (!raw.trim()) return [];
    const c = raw.split("\t");
    const r = Object.fromEntries(header.map((k, j) => [k, c[j] ?? ""]));
    const m = r.DateTime.match(
      /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})$/,
    );
    let valid = false;
    if (m) {
      const [, y, mo, d, h, mi, s] = m.map(Number);
      const dt = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
      valid =
        dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === mo - 1 &&
        dt.getUTCDate() === d &&
        h < 24 &&
        mi < 60 &&
        s < 60;
    }
    const flags = [];
    if (!valid || c.length !== 7 || !r.EnNo || !r.TMNo)
      flags.push("Formato inválido");
    if (valid && +m[1] < 2020) flags.push("Data suspeita");
    const key = crypto
      .createHash("sha256")
      .update(JSON.stringify(header.map((k) => r[k])))
      .digest("hex");
    return [
      {
        ...r,
        raw,
        line: i + 2,
        key,
        flags,
        date: r.DateTime.slice(0, 10).replaceAll("/", "-"),
      },
    ];
  });
}
function analyze(records, seconds = 30) {
  return records.map((r) => {
    const flags = [...r.flags];
    if (
      records.some(
        (o) =>
          o.key !== r.key &&
          o.TMNo === r.TMNo &&
          o.EnNo === r.EnNo &&
          Math.abs(
            Date.parse(o.DateTime.replaceAll("/", "-").replace(" ", "T")) -
              Date.parse(r.DateTime.replaceAll("/", "-").replace(" ", "T")),
          ) <=
            seconds * 1000,
      )
    )
      flags.push("Marcações próximas");
    return { ...r, flags };
  });
}
const { ordered, toMinutes } = require("./schedules.cjs");
function calculate(
  times,
  schedule = {
    start: "08:00",
    breakStart: "12:00",
    breakEnd: "14:00",
    end: "18:00",
    tolerance: 0,
  },
  expected = true,
  confirmed = false,
) {
  const plan = ordered(
    schedule.times ||
      [
        schedule.start,
        schedule.breakStart,
        schedule.breakEnd,
        schedule.end,
      ].filter(Boolean),
  );
  if (schedule.neutral && !times.length) expected = false;
  const sumPairs = (xs) =>
    xs.reduce((n, t, i) => (i % 2 ? n + t - xs[i - 1] : n), 0);
  const planned = expected ? sumPairs(plan) : 0;
  const base = {
    planned,
    worked: 0,
    normal: 0,
    interval: 0,
    night: 0,
    extra: 0,
    late: 0,
    early: 0,
    missing: planned,
    balance: -planned,
    absence: expected,
    pending: false,
  };
  if (!times.length) return base;
  const pending = () => ({
    ...base,
    worked: null,
    normal: null,
    interval: null,
    night: null,
    extra: null,
    late: null,
    early: null,
    missing: null,
    balance: null,
    absence: false,
    pending: true,
  });
  if (
    !confirmed ||
    times.length % 2 ||
    times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))
  )
    return pending();
  const actual = ordered(times);
  if (
    actual.at(-1) - actual[0] > 1440 ||
    actual.some((v, i) => i && v < actual[i - 1])
  )
    return pending();
  const worked = sumPairs(actual);
  const interval = actual.reduce(
    (n, t, i) => (i > 0 && i % 2 === 0 ? n + t - actual[i - 1] : n),
    0,
  );
  let overlap = 0;
  for (let i = 0; i < actual.length; i += 2)
    for (let j = 0; j < plan.length; j += 2)
      overlap += Math.max(
        0,
        Math.min(actual[i + 1], plan[j + 1]) - Math.max(actual[i], plan[j]),
      );
  let late = expected
    ? actual.length === plan.length
      ? actual.reduce(
          (n, t, i) => (i % 2 ? n : n + Math.max(0, t - plan[i])),
          0,
        )
      : Math.max(0, actual[0] - plan[0])
    : 0;
  let early = expected
    ? actual.length === plan.length
      ? actual.reduce(
          (n, t, i) => (i % 2 ? n + Math.max(0, plan[i] - t) : n),
          0,
        )
      : Math.max(0, plan.at(-1) - actual.at(-1))
    : 0;
  let extra = expected ? Math.max(0, worked - overlap) : worked;
  let normal = expected ? Math.min(planned, overlap) : 0;
  if (expected && schedule.freeLunch) {
    const lunch = plan.reduce(
      (n, t, i) => (i > 0 && i % 2 === 0 ? n + t - plan[i - 1] : n),
      0,
    );
    late = Math.max(0, actual[0] - plan[0]) + Math.max(0, interval - lunch);
    early = Math.max(0, plan.at(-1) - actual.at(-1));
    extra =
      Math.max(0, plan[0] - actual[0]) +
      Math.max(0, actual.at(-1) - plan.at(-1)) +
      Math.max(0, lunch - interval);
    normal = Math.max(0, Math.min(planned, worked - extra));
  }
  if (expected && schedule.compensated) {
    extra = Math.max(0, worked - planned);
    normal = Math.min(worked, planned);
  }
  let missing = expected ? Math.max(0, planned - normal) : 0;
  const tol = Number(schedule.tolerance) || 0;
  if (schedule.toleranceMode === "perPunch" && expected) {
    const per = Number(schedule.tolerancePerPunch) || 0,
      daily = Number(schedule.toleranceDaily) || 0;
    let deviations;
    if (schedule.freeLunch && actual.length >= 2 && plan.length >= 2) {
      const lunch = plan.reduce(
        (n, t, i) => (i > 0 && i % 2 === 0 ? n + t - plan[i - 1] : n),
        0,
      );
      deviations = [
        Math.abs(actual[0] - plan[0]),
        Math.abs(actual.at(-1) - plan.at(-1)),
        Math.abs(interval - lunch),
      ];
    } else
      deviations =
        actual.length === plan.length
          ? actual.map((v, i) => Math.abs(v - plan[i]))
          : [Infinity];
    const accepted =
      deviations.every((n) => n <= per) &&
      deviations.reduce((a, b) => a + b, 0) <= daily;
    if (accepted) {
      extra = 0;
      late = 0;
      early = 0;
      missing = 0;
    }
  } else {
    late = late > tol ? late : 0;
    early = early > tol ? early : 0;
    extra = extra > tol ? extra : 0;
    missing = missing > tol ? missing : 0;
  }
  const ns = toMinutes(schedule.nightStart || "22:00"),
    ne = toMinutes(schedule.nightEnd || "05:00");
  let night = 0;
  for (let i = 0; i < actual.length; i += 2)
    for (let m = actual[i]; m < actual[i + 1]; m++) {
      const v = m % 1440;
      if (ns > ne ? v >= ns || v < ne : v >= ns && v < ne) night++;
    }
  return {
    ...base,
    worked,
    normal,
    interval,
    night,
    extra,
    late,
    early,
    missing,
    balance: worked - planned,
    absence: false,
    pending: false,
  };
}
module.exports = { parse, analyze, calculate };
