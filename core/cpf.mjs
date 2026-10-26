export function normalizeCPF(value) {
  if (
    typeof value !== "string" ||
    !/^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(value.trim())
  )
    return "";
  return value.replace(/\D/g, "");
}
export function isValidCPF(value) {
  const digits = normalizeCPF(value);
  if (!digits || /^(\d)\1{10}$/.test(digits)) return false;
  for (let length = 9; length <= 10; length++) {
    let sum = 0;
    for (let i = 0; i < length; i++)
      sum += Number(digits[i]) * (length + 1 - i);
    const digit = (sum * 10) % 11;
    if (Number(digits[length]) !== (digit === 10 ? 0 : digit)) return false;
  }
  return true;
}
export function formatCPF(value) {
  return String(value)
    .replace(/\D/g, "")
    .slice(0, 11)
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");
}
export function maskCPF(value) {
  const digits = normalizeCPF(value);
  return digits ? `***.***.***-${digits.slice(-2)}` : "";
}
