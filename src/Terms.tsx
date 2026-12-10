import React, { useEffect, useState } from "react";
import { FileCheck2, ExternalLink, LogOut, TriangleAlert } from "lucide-react";
import { formatCPF, isValidCPF } from "../core/cpf.mjs";
import { Support } from "./Support";
async function readTerms() {
  const result = await window.api.call("terms");
  if (!result.ok) throw Error(result.error);
  return result.data;
}
function Document({ document }: any) {
  return (
    <article className="terms-document">
      <p className="muted">Versão {document.version}</p>
      {document.sections.map((section: any) => (
        <section key={section.title}>
          <h3>{section.title}</h3>
          <p>{section.text}</p>
        </section>
      ))}
      <details className="mit-license">
        <summary>Ler a licença MIT completa</summary>
        <pre>{document.licenseText}</pre>
      </details>
    </article>
  );
}
export function TermsGate({ onAccepted, onDecline }: any) {
  const [document, setDocument] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [name, setName] = useState(""),
    [cpf, setCpf] = useState(""),
    [cpfTouched, setCpfTouched] = useState(false),
    [agreed, setAgreed] = useState(false);
  const cpfValid = isValidCPF(cpf);
  const cpfInvalid =
    !cpfValid && (cpfTouched || cpf.replace(/\D/g, "").length === 11);
  useEffect(() => {
    readTerms()
      .then(setDocument)
      .catch((e) => setError(e.message));
  }, []);
  return (
    <div className="terms-screen">
      <div className="terms-card">
        <header className="terms-heading">
          <img src="./brand/eponto-icon.svg" alt="" />
          <div>
            <span className="eyebrow">USO GRATUITO · PROJETO INDEPENDENTE</span>
            <h1>Antes de começar</h1>
            <p>Leia os termos e registre sua concordância para continuar.</p>
          </div>
        </header>
        <div className="terms-highlights">
          <span>Sem vínculo com a Duravell</span>
          <span>Uso auxiliar e gerencial</span>
          <span>MIT · Código aberto</span>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {document ? (
          <Document document={document} />
        ) : (
          <p className="muted">Carregando os termos…</p>
        )}
        <Support compact />
        <form
          className="terms-acceptance"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!document || !agreed || name.trim().length < 3 || !cpfValid)
              return;
            setBusy(true);
            setError("");
            try {
              const result = await window.api.call("acceptTerms", {
                version: document.version,
                documentHash: document.documentHash,
                fullName: name,
                cpf,
                agreed,
              });
              if (!result.ok) throw Error(result.error);
              onAccepted(result.data);
            } catch (e: any) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Nome completo para registro do aceite
            <input
              name="fullName"
              required
              minLength={3}
              maxLength={160}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            CPF de quem está aceitando
            <input
              name="cpf"
              required
              inputMode="numeric"
              autoComplete="off"
              placeholder="000.000.000-00"
              maxLength={14}
              value={cpf}
              onChange={(e) => setCpf(formatCPF(e.target.value))}
              onBlur={() => setCpfTouched(true)}
              aria-invalid={cpfInvalid}
              aria-describedby="cpf-feedback"
            />
            <small
              id="cpf-feedback"
              className={
                cpfValid ? "cpf-valid" : cpfInvalid ? "cpf-invalid" : "muted"
              }
              aria-live="polite"
            >
              {cpfValid
                ? "CPF válido."
                : cpfInvalid
                  ? "Informe um CPF válido."
                  : "Confere os dígitos do CPF, sem consultar cadastros externos."}
            </small>
          </label>
          <label className="terms-checkbox">
            <input
              name="agreed"
              type="checkbox"
              required
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            Li e concordo com os termos de uso e com a licença MIT.
          </label>
          <p className="muted">
            Seu nome, CPF e a data do aceite ficam registrados neste computador.
          </p>
          <div className="actions">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={onDecline}
            >
              <LogOut size={16} />
              Não concordo — sair
            </button>
            <button
              disabled={
                !document ||
                !agreed ||
                name.trim().length < 3 ||
                !cpfValid ||
                busy
              }
            >
              <FileCheck2 size={17} />
              {busy ? "Registrando…" : "Concordo e continuar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
export function About() {
  const [document, setDocument] = useState<any>(null),
    [error, setError] = useState("");
  useEffect(() => {
    readTerms()
      .then(setDocument)
      .catch((e) => setError(e.message));
  }, []);
  const repository = "https://github.com/jeffersonlc94/eponto";
  const bug =
    repository +
    "/issues/new?title=" +
    encodeURIComponent("[Problema] ") +
    "&body=" +
    encodeURIComponent(
      "O que aconteceu?\n\nPassos para reproduzir:\n\nResultado esperado:\n\nVersão do ePonto/Windows:\n\nNão inclua dados pessoais, senhas ou arquivos de ponto identificáveis.",
    );
  const suggestion =
    repository +
    "/issues/new?title=" +
    encodeURIComponent("[Melhoria] ") +
    "&body=" +
    encodeURIComponent(
      "Sugestão de melhorias:\n\nQual dificuldade deseja resolver?\n\nComo a melhoria ajudaria?\n\nNão inclua dados pessoais de funcionários.",
    );
  return (
    <>
      <section className="panel about-intro">
        <img src="./brand/eponto-logo.svg" alt="ePonto" />
        <h2>Visualização de marcações, de forma independente.</h2>
        <p>
          O ePonto é independente e gratuito, criado para visualizar marcações
          de relógios Duravell. Não é um produto da Duravell e não possui
          homologação do Ministério do Trabalho.
        </p>
        <p className="muted">
          Código aberto sob licença MIT: você pode usar, modificar, compartilhar
          e comercializar, mantendo a licença e os avisos de autoria. Fornecido
          como está, sem garantia ou suporte.
        </p>
        <div className="about-links">
          <a href={bug} target="_blank" rel="noopener noreferrer">
            Reportar problema <ExternalLink size={15} />
          </a>
          <a href={suggestion} target="_blank" rel="noopener noreferrer">
            Sugestão de melhorias <ExternalLink size={15} />
          </a>
          <a href={repository} target="_blank" rel="noopener noreferrer">
            Repositório oficial <ExternalLink size={15} />
          </a>
        </div>
        <p className="form-help">
          Os links abrem o GitHub e podem exigir login e acesso ao repositório.
          Nenhum dado é enviado automaticamente.
        </p>
        <div className="privacy-notice" role="note">
          <TriangleAlert size={22} aria-hidden="true" />
          <strong>
            Não publique dados pessoais ou documentos de funcionários.
          </strong>
        </div>
      </section>
      <Support />
      <section className="panel">
        <h2>Termos de uso e registro do aceite</h2>
        {error && <p className="error">{error}</p>}
        {document && (
          <>
            {document.consent && (
              <div className="consent-record">
                <b>Aceite registrado</b>
                <p>
                  {document.consent.fullName} · CPF {document.consent.cpfMasked}{" "}
                  ·{" "}
                  {new Date(document.consent.acceptedAt).toLocaleString(
                    "pt-BR",
                  )}{" "}
                  · versão {document.consent.version}
                </p>
              </div>
            )}
            <Document document={document} />
          </>
        )}
      </section>
    </>
  );
}
