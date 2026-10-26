const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isValidCPF,
  normalizeCPF,
  formatCPF,
  maskCPF,
} = require("../core/cpf.mjs");

test("CPF confere ambos os dígitos verificadores e rejeita entradas inválidas", () => {
  assert.equal(isValidCPF("12345678909"), true);
  assert.equal(isValidCPF("123.456.789-09"), true);
  for (const value of [
    null,
    undefined,
    "",
    "12345678900",
    "12345678919",
    "1234567890",
    "123456789090",
    "abc12345678909",
    ...Array.from({ length: 10 }, (_, i) => String(i).repeat(11)),
  ]) {
    assert.equal(isValidCPF(value), false, String(value));
  }
});
test("CPF aplica máscara de entrada e oculta os nove primeiros dígitos", () => {
  assert.equal(formatCPF("12345678909"), "123.456.789-09");
  assert.equal(formatCPF("1234"), "123.4");
  assert.equal(normalizeCPF("123.456.789-09"), "12345678909");
  assert.equal(maskCPF("12345678909"), "***.***.***-09");
  assert.equal(maskCPF(null), "");
});
