> [!WARNING]
> **Projeto em desenvolvimento (Alpha).** O ePonto já funciona de ponta a ponta, mas ainda recebe mudanças frequentes. Faça backup antes de atualizar e confira os relatórios antes de usá-los em decisões da empresa.

[![Bugs e PRs: leia antes de abrir](https://img.shields.io/badge/Bugs%20e%20PRs-leia%20antes%20de%20abrir-e11d48?style=for-the-badge)](#bugs-e-prs)

<p align="center">
  <img src="public/brand/eponto-logo.svg" alt="ePonto" width="280">
</p>

# ePonto

**Gestão de jornada e apuração de ponto, gratuita, local e de código aberto.**

O ePonto importa as marcações dos relógios de ponto Duravell, preserva os registros originais e ajuda o RH a conferir cada dia: faltas, atrasos, horas extras, abonos, escalas e banco de horas. Tudo roda no próprio computador da empresa, pelo navegador, sem servidor externo e sem mensalidade.

[![Status Alpha](https://img.shields.io/badge/status-alpha-f59e0b?style=flat-square)](#atualizações)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-16a34a?style=flat-square)](LICENSE.md)
[![Node 24+](https://img.shields.io/badge/Node-24%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![React 19](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Electron](https://img.shields.io/badge/Electron-local-47848f?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org)
[![SQLite](https://img.shields.io/badge/SQLite-local-003b57?style=flat-square&logo=sqlite&logoColor=white)](https://www.sqlite.org)
[![Apoie com Pix](https://img.shields.io/badge/apoie-Pix-32bcad?style=flat-square&logo=pix&logoColor=white)](#-me-paga-um-café)

[![Como instalar](https://img.shields.io/badge/Como%20instalar-passo%20a%20passo-16a34a?style=for-the-badge)](#instalação-rápida)
[![Guia de uso](https://img.shields.io/badge/Guia%20de%20uso-regras%20e%20telas-0f766e?style=for-the-badge)](docs/GUIA-DE-USO.md)

<p align="center">
  <img src="docs/telas/02-apuracao.png" alt="Apuração de ponto do ePonto" width="900">
</p>

## ☕ Me paga um café?

O ePonto é gratuito e mantido por uma pessoa. Se ele ajuda na sua empresa, um Pix de qualquer valor ajuda a manter o desenvolvimento.

<p>
  <img src="docs/apoie/pix-qrcode.svg" alt="QR Code Pix" width="200">
</p>

**Pix Copia e Cola:**

```text
00020126580014BR.GOV.BCB.PIX01367ddb9bca-7c41-4f94-9049-fcd7563b65ca5204000053039865802BR5921Jefferson Leite Costa6009SAO PAULO62140510LQa2JrsxPL6304DE32
```

A mesma opção fica no sistema, na tela **Sobre**. A doação é voluntária e não muda nada no uso.

## Instalação rápida

**Windows (PowerShell):**

```powershell
git clone https://github.com/jeffersonlc94/eponto.git
cd eponto
npm install
npm run dev
```

O ePonto abre no navegador em `http://127.0.0.1:5173`. No primeiro acesso, crie o administrador e guarde o código de recuperação exibido.

## Atualizações

- **09/12/2026 · Alpha pública.** Repositório reorganizado, prints das telas, apoio via Pix na tela Sobre e impressão e PDF direto pelo navegador.
- **08/12/2026 · Banco de horas.** Saldo acumulado por funcionário, lançamentos (acrescentar, diminuir, zerar), extrato, lista de saldos para imprimir e reforços de segurança no login.
- **30/11/2026 · Nova apuração e cadastros.** Grade com uma linha por dia, revisão de batidas sem sair da tela, cadastros gerais (departamentos, setores, cargos, feriados que repetem todo ano), foto e desligamento do funcionário, virada noturna e DSR nas jornadas.
- **25/10/2026 · Escalas e termos.** Escalas cíclicas, motivos de ajuste, termos de uso e fotos de usuários.
- **21/10/2026 · Primeira versão.** Importação Duravell, apuração local e cartão de ponto.

## Sobre

O ePonto nasceu para tirar a conferência de ponto das planilhas. Ele lê o arquivo TXT exportado pelo relógio, organiza as batidas por funcionário e por dia, compara com a jornada de cada pessoa e mostra o que precisa de atenção.

> As marcações originais do relógio nunca são alteradas. Toda correção é registrada à parte, com justificativa, autor e data.

Projeto independente, sem vínculo com a Duravell ou com outra empresa de ponto e sem homologação do Ministério do Trabalho. Os relatórios são de uso gerencial.

## O que o sistema reúne

- **Importação Duravell** de um ou vários arquivos TXT, com prévia, sem duplicar registros e com alertas de batidas próximas ou datas suspeitas.
- **Apuração de ponto** em grade, com jornada prevista, horas trabalhadas, faltas, atrasos, extras, abonos e saldo do banco dia a dia.
- **Revisão de batidas e ajustes do dia** (ausência, folga, atestado, abono) num painel, preservando os originais.
- **Jornadas semanais e escalas cíclicas** (12×36, 4×2 e outras), com virada noturna, DSR, tolerâncias e modelos prontos.
- **Banco de horas** com saldo acumulado, lançamentos com motivo, extrato e lista de saldos para imprimir.
- **Funcionários** com foto, departamento, setor, cargo, histórico de jornadas e desligamento com motivo.
- **Cadastros gerais** de departamentos, setores, cargos e feriados (nacionais, por departamento, todo ano).
- **Relatórios** com cartão de ponto individual ou de toda a equipe, em PDF, Excel ou impressão.
- **Perfis de acesso** (Administrador, RH/Gestor por departamento e Funcionário), trilha de auditoria e backup.

## Telas

| | |
| --- | --- |
| [<img src="docs/telas/01-painel.png" alt="Painel">](docs/telas/01-painel.png) | [<img src="docs/telas/02-apuracao.png" alt="Apuração de ponto">](docs/telas/02-apuracao.png) |
| **Painel** · visão geral das marcações e pendências | **Apuração de ponto** · uma linha por dia, com totais e saldo |
| [<img src="docs/telas/03-filtros-apuracao.png" alt="Filtros da apuração">](docs/telas/03-filtros-apuracao.png) | [<img src="docs/telas/04-revisao-batidas.png" alt="Revisão de batidas">](docs/telas/04-revisao-batidas.png) |
| **Filtros da apuração** · período, departamento, cargo, jornada e pessoas | **Tratamento do dia** · revisar batidas ou lançar ausência e abono |
| [<img src="docs/telas/05-marcacoes.png" alt="Marcações">](docs/telas/05-marcacoes.png) | [<img src="docs/telas/06-banco-de-horas.png" alt="Banco de horas">](docs/telas/06-banco-de-horas.png) |
| **Marcações** · batidas originais por dia, alertas e IDs sem cadastro | **Banco de horas** · saldo positivo e negativo de cada funcionário |
| [<img src="docs/telas/07-extrato-banco.png" alt="Extrato do banco de horas">](docs/telas/07-extrato-banco.png) | [<img src="docs/telas/13-cartao-de-ponto.png" alt="Cartão de ponto">](docs/telas/13-cartao-de-ponto.png) |
| **Extrato do banco** · movimento diário, lançamentos e saldo | **Cartão de ponto** · pré-visualização para imprimir ou salvar em PDF |
| [<img src="docs/telas/08-jornadas.png" alt="Jornadas e escalas">](docs/telas/08-jornadas.png) | [<img src="docs/telas/09-editor-jornada.png" alt="Editor de jornada">](docs/telas/09-editor-jornada.png) |
| **Jornadas e escalas** · dias, carga e quem segue cada jornada | **Editor de jornada** · períodos, regras, virada noturna e DSR |
| [<img src="docs/telas/10-funcionarios.png" alt="Funcionários">](docs/telas/10-funcionarios.png) | [<img src="docs/telas/11-cadastro-funcionario.png" alt="Cadastro de funcionário">](docs/telas/11-cadastro-funcionario.png) |
| **Funcionários** · foto, jornada atual e situação | **Cadastro** · dados, jornada com histórico e desligamento |
| [<img src="docs/telas/12-feriados.png" alt="Feriados">](docs/telas/12-feriados.png) | [<img src="docs/telas/14-sobre-apoie.png" alt="Sobre e apoio">](docs/telas/14-sobre-apoie.png) |
| **Cadastros gerais** · feriados que repetem todo ano | **Sobre** · termos, links do projeto e apoio via Pix |

As telas usam a empresa fictícia **Aurora Serviços Integrados** e funcionários **[DEMO]**. Nenhum dado real aparece nas imagens.

## Tecnologias

- **Interface:** React 19, TypeScript, Vite e ícones Lucide.
- **Serviço local:** Electron e Node.js, ouvindo somente em `127.0.0.1`.
- **Dados:** SQLite nativo do Node, no computador da empresa.
- **Relatórios:** PDF gerado localmente, planilhas com ExcelJS e gráficos com Recharts.

## Requisitos

- Windows 10 ou 11.
- Node.js 24 ou superior e npm (apenas para rodar a partir do código).
- Arquivos TXT exportados de um relógio Duravell.

<p align="center">
  <img src="docs/equipamentos/relogio-ponto-biometrico.png" alt="Relógio de ponto biométrico com teclado e leitor de digital" width="360">
  <br>
  <sub>Exemplo de relógio de ponto biométrico. O ePonto lê o arquivo TXT exportado pelo aparelho.</sub>
</p>

## Instalação e execução

Rodar a partir do código, em modo de desenvolvimento:

```powershell
npm install
npm run dev
```

Rodar a versão compilada:

```powershell
npm run build
npm start
```

Gerar o instalador para Windows (pasta `release/`):

```powershell
npm run dist
```

O instalador inclui tudo o que é preciso: quem usa não precisa instalar Node.js. O atalho inicia o serviço em segundo plano em `http://127.0.0.1:17860` e abre o navegador; o ícone na bandeja permite abrir de novo ou encerrar. Os dados ficam em `%APPDATA%\eponto` e são preservados em atualizações e na desinstalação.

### Desenvolvimento

Feche o ePonto instalado pela bandeja antes de rodar `npm run dev`, porque os dois usam a mesma pasta de dados. A interface funciona offline; a internet só é necessária para baixar as dependências na primeira instalação.

## Primeiro acesso

1. Crie o administrador com uma senha de pelo menos 8 caracteres.
2. Guarde o **código de recuperação** exibido: ele é a única forma de recuperar o acesso.
3. Leia e aceite os termos de uso (nome e CPF ficam registrados só neste computador).
4. Em **Configurações**, cadastre a empresa; em **Cadastros gerais**, os departamentos e feriados.
5. Cadastre as jornadas, depois os funcionários com o **ID do relógio** igual ao `EnNo` do TXT.
6. Importe as marcações e abra a **Apuração de ponto**.

### Esqueceu a senha?

Na tela de login, use **Recuperar acesso com código** com o código de recuperação do administrador. Um novo código é gerado a cada uso. Cinco senhas erradas bloqueiam novas tentativas daquele usuário por 15 minutos.

## Comandos disponíveis

| Comando | Uso |
| --- | --- |
| `npm run dev` | Interface e serviço em modo de desenvolvimento |
| `npm run build` | Verifica os tipos e gera a interface de produção |
| `npm start` | Abre a versão compilada |
| `npm run dist` | Gera o instalador Windows em `release/` |
| `npm test` | Testes do motor de cálculo, do serviço e do servidor local |
| `npm run smoke:web` | Teste de ponta a ponta no navegador, com banco temporário |
| `npm run format` | Formata o código com Prettier |

## Estrutura do projeto

```text
eponto/
├── core/        regras de cálculo, importação, relatórios e servidor local
├── electron/    serviço local: banco de dados, permissões e exportações
├── src/         interface React (telas e estilos)
├── public/      logotipos e ícones
├── scripts/     inicialização, dados de demonstração e testes de ponta a ponta
├── tests/       testes automatizados e arquivo anonimizado de referência
├── output/demo/ arquivo de marcações de demonstração
└── docs/        guia de uso, prints das telas, fotos de equipamentos e imagem do Pix
```

## Dados e segurança

- O serviço só aceita conexões do próprio computador (`127.0.0.1`), com verificação de origem, cookie de sessão protegido e sessões separadas por navegador.
- Senhas com `scrypt` e salt; o código de recuperação é guardado como hash.
- Cinco senhas erradas bloqueiam o usuário por 15 minutos. Tentativas recusadas ficam na trilha de auditoria.
- Trocar a senha encerra as outras sessões daquele usuário.
- Permissões verificadas no serviço: o funcionário só vê os próprios dados, e o gestor só os departamentos permitidos.
- As marcações originais não podem ser alteradas nem excluídas.
- Backup manual e automático diário, com restauração validada.
- O banco SQLite **não é criptografado**: proteja a conta do Windows, a pasta de dados e os backups, que contêm dados pessoais.

## Termos e privacidade

No primeiro acesso de cada conta, o sistema exige nome, CPF válido e concordância com os termos de uso. O aceite fica registrado só neste computador, com data, versão e um hash do texto; não é assinatura digital. O CPF aparece mascarado na consulta. Uma nova versão dos termos pede novo aceite. O texto completo e o registro ficam na tela **Sobre**.

## Documentação relacionada

- [Guia de uso](docs/GUIA-DE-USO.md): fluxo de trabalho, regras de cálculo, banco de horas e perfis de acesso.
- [Dados de demonstração](output/demo/LEIA-ME.md): o que cada funcionário fictício permite testar.
- [Licença MIT](LICENSE.md).

## Projeto

Criado e mantido por [Jefferson Leite Costa](https://github.com/jeffersonlc94).

### Créditos

- Ícones: [Lucide](https://lucide.dev) (licença ISC).
- Gráficos: [Recharts](https://recharts.org) (licença MIT).
- Planilhas: [ExcelJS](https://github.com/exceljs/exceljs) (licença MIT).
- A marca **Aurora Serviços Integrados** usada nas telas é fictícia, criada só para demonstração.

## Bugs e PRs

🐞 **Encontrou um problema ou tem uma ideia?** Abra uma [issue](https://github.com/jeffersonlc94/eponto/issues/new/choose) descrevendo o que aconteceu. Não inclua dados pessoais, senhas nem arquivos de ponto de pessoas reais.

🚫 **Este repositório não aceita pull requests.** O desenvolvimento é feito por uma pessoa só, e PRs abertos são fechados automaticamente com uma mensagem.

🍴 **Quer adaptar para a sua empresa?** Faça um fork: a licença MIT permite usar, modificar e distribuir, mantendo os avisos de autoria.
