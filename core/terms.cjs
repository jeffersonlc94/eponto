const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const version = "2026-10-25.5";
const repository = "https://github.com/jeffersonlc94/eponto";
const license = "MIT";
const licenseText = fs.readFileSync(
  path.join(__dirname, "../LICENSE.md"),
  "utf8",
);
const sections = [
  {
    title: "Projeto independente",
    text: "O ePonto foi criado de forma independente para facilitar a visualização e a conferência de marcações de relógios Duravell. Não é desenvolvido pela Duravell ou por outra empresa de ponto. Não possui homologação do Ministério do Trabalho e seus relatórios são apenas auxiliares.",
  },
  {
    title: "Gratuito e de código aberto",
    text: "O autor disponibiliza o ePonto gratuitamente, sob a licença MIT. Qualquer pessoa pode usar, copiar, modificar, compartilhar e até comercializar o código, mantendo os avisos de autoria e a licença.",
  },
  {
    title: "Sem garantia ou suporte",
    text: "O software é fornecido como está, sem garantias. O desenvolvedor não oferece suporte e não se compromete com atualizações, correções ou prazos. Conforme a licença MIT, os autores não assumem responsabilidade por danos ou perdas decorrentes do uso, nos limites permitidos pela lei.",
  },
];
const title = "Termos de uso do ePonto";
const text =
  `${title}\nVersão ${version}\n\n` +
  sections.map((s) => `${s.title}\n${s.text}`).join("\n\n") +
  "\n\nO aceite fica registrado neste computador com nome, CPF e data.\n\n" +
  licenseText;
const documentHash = crypto.createHash("sha256").update(text).digest("hex");
module.exports = {
  version,
  title,
  repository,
  license,
  licenseText,
  sections,
  text,
  documentHash,
};
