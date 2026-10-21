# ePonto Desktop

Aplicação local para importar arquivos Duravell, preservar marcações originais, revisar jornadas e emitir cartões de ponto gerenciais. Electron + React/TypeScript + Vite, SQLite nativo, Recharts e ExcelJS. Não há servidor externo nem armazenamento de negócio em localStorage.

## Executar no Windows

Requisito de desenvolvimento: Node.js 24 ou superior e npm.

```powershell
npm install
npm run dev
```

O primeiro início cria um administrador. Use senha com pelo menos dez caracteres e guarde o código de recuperação exibido. Não há senha padrão. A recuperação exige esse código e gera outro código após a troca de senha.

O Vite atende apenas `127.0.0.1:5173` durante o desenvolvimento; a interface aparece em uma janela Electron. O aplicativo empacotado carrega arquivos locais e funciona offline. Instalação de dependências e primeiro download do Electron precisam de internet.

## Fluxo de uso

1. Configure empresa, feriados, regras de banco e backup em **Configurações**.
2. Cadastre a jornada e os funcionários. O campo **ID do relógio** deve corresponder exatamente ao `EnNo` do TXT.
3. Em **Importar marcações**, selecione um ou vários TXT, confira a prévia e confirme. IDs desconhecidos ficam preservados até o cadastro correspondente.
4. Consulte as marcações originais e use **Apuração de ponto** para selecionar funcionário e período.
5. Clique em **Revisar** para confirmar ou corrigir a sequência de horários, sempre com justificativa. O ajuste registra usuário e data, sem substituir o original.
6. Clique em **Visualizar / imprimir** para conferir o cartão no viewer, ajustar o zoom e depois imprimir ou salvar PDF A4. Excel continua disponível na apuração. **Relatórios** também permite visualizar os cartões de vários funcionários antes de imprimir ou salvar.
7. Confira pendências e feche a competência. Reabertura exige administrador e justificativa.

## Dados e segurança

- Banco em `app.getPath('userData')/eponto.sqlite`, normalmente `%APPDATA%/eponto/eponto.sqlite` no desenvolvimento. O diretório exato pode variar com o nome do aplicativo instalado.
- Dados ficam fora da pasta de instalação. Atualizações e desinstalação foram configuradas para preservar os dados.
- Backup manual usa snapshot SQLite consistente (`VACUUM INTO`). O automático, quando habilitado, cria uma cópia diária em `userData/backups`, ao abrir e nas verificações horárias enquanto o programa está aberto. Não roda com o aplicativo fechado. Não apaga backups antigos automaticamente.
- Restauração valida a integridade SQLite e as tabelas, salva uma cópia do banco anterior e encerra a sessão.
- Senhas usam scrypt com salt aleatório. O código de recuperação é armazenado por hash.
- Permissões são verificadas no processo principal. Funcionário só consulta seus próprios dados; gestor pode ser limitado por departamentos. Lista vazia de departamentos do gestor significa acesso a todos.
- Renderer com isolamento de contexto, sandbox, sem Node e com API IPC restrita. CPF mascarado na listagem.
- O SQLite não é criptografado: proteja a conta Windows, a pasta de dados e os backups, que contêm dados pessoais.
- Migração inicial versionada em `migrations`. Originais têm restrições SQLite contra alteração e exclusão.

## Importação real

O arquivo de referência está em `tests/fixtures/AGL_001.TXT`: 16 linhas de marcação, dois `EnNo` e sete registros com ano 2000. O parser mantém nomes vazios, `Mode`, `GMNo`, sequência, equipamento, timestamp, linha e texto original.

Deduplicação por SHA-256 de todos os campos originais. Reimportar o mesmo registro não o duplica. Registros com sequências diferentes permanecem separados, mesmo com horário idêntico. Batidas próximas até 30 segundos são alertas, não são removidas. Linhas com formato inválido também são preservadas e sinalizadas.

## Regras de apuração

- Cálculos em minutos inteiros, sem usar `Mode` para inferir entrada/saída.
- No novo horário semanal, uma sequência completa com a quantidade de marcações prevista para aquele dia, sem alertas de origem, pode ser apurada automaticamente. Marcações ímpares, com alertas ou quantidade diferente continuam pendentes. Horários antigos preservam a exigência de confirmação manual.
- Horários confirmados são interpretados em pares consecutivos entrada/saída. Não há limite de quatro eventos. Para jornada noturna, informe a sequência cronológica a partir da entrada, incluindo os horários seguintes à meia-noite na mesma revisão do dia inicial.
- Apuração automática organiza originais por data civil. A associação entre dois dias de uma jornada noturna exige revisão; não é inferida pelo relógio.
- O editor semanal tem entradas e saídas por dia, até três pares, total diário e semanal, status e opções **Almoço livre**, **Compensado** e **Neutro**. Dias sem horários são folgas. O modelo inicial tem 08:00–12:00 / 14:00–18:00 de segunda a sexta e 08:00–12:00 aos sábados, totalizando 44h. Todos os campos são editáveis antes de salvar.
- Almoço livre permite deslocar o intervalo mantendo a duração prevista. Compensado, quando expressamente marcado, compara a carga diária com o total realizado. Desmarcado, atrasos e extras são separados. Neutro sem marcações é folga. A definição é por dia e não altera versões já vinculadas.
- Há tolerância por categoria e por batida com limite diário. No modo por batida, as diferenças precisam respeitar tanto o limite individual quanto o acumulado diário; se excederem, não são desconsideradas. O total trabalhado preserva os minutos reais. Horários antigos mantêm a tolerância cadastrada anteriormente.
- Horas normais, total trabalhado, intervalo, total noturno, faltas, atrasos e extras têm colunas separadas. O total noturno usa minutos reais entre 22:00 e 05:00; não há conversão em valor de folha ou fator reduzido.
- Nova jornada/vigência preserva o histórico. Ao editar um horário vinculado, o sistema salva uma nova versão, que deve ser aplicada por vínculo com data de vigência.
- Dias sem marcações e com expediente previsto são faltas identificadas. Dias futuros não são contados como faltas. Períodos sem jornada ficam pendentes.
- Feriados e descanso podem ter trabalho registrado como extra. Banco desabilitado por padrão; quando habilitado, usa somente extras ou saldo bruto, conforme a opção expressa de compensação.
- O percentual de adicional fica cadastrado na empresa para referência; não converte minutos em valores monetários.
- Totais de períodos com pendências são apresentados como pendentes ou parciais, inclusive no PDF.

## Testes e compilação

```powershell
npm test
npm run build
npm run smoke
npm run dist
```

- Testes unitários: arquivo real, nomes vazios, datas inválidas/suspeitas, proximidade, pares incompletos, intervalos, jornada noturna, extras, atrasos, faltas e tolerância.
- Integração: SQLite real, deduplicação, ajustes, mudança de escala, fechamento, Excel, backup/restauração e isolamento por perfil/departamento. Diálogos e renderização PDF são simulados nesta suíte.
- Smoke: inicia Vite e Electron reais, usa banco temporário, testa as 12 telas, importação e PDF real. Gera `tests/dashboard-smoke.png` e `tests/cartao-smoke.pdf`. Não importa dados no banco de trabalho.
- `build`: verificação TypeScript e bundle de produção.
- `dist`: instalador NSIS em `release/`, com Electron embarcado, escolha de diretório e atalho. O cliente não precisa de Node.js. Sem certificado configurado, o instalador não tem assinatura digital.

O teste de smoke fecha o ambiente ao terminar. Se já houver Vite na porta 5173, feche-o antes de executar o teste.

## Organização

- `core/engine.cjs`: importador e motor de cálculo independentes da interface.
- `core/schedules.cjs`: resolução por dia da semana e validação de horários.
- `core/report.cjs`: relatório ePonto "Jornada em detalhe", usado pelo viewer, PDF e impressão. Destaca o colaborador e os totais, agrupa entradas/saídas por período e apresenta a jornada contratual ao final, com observações e assinaturas.
- `electron/main.cjs`: banco, permissões, serviços, exportações e ciclo do desktop.
- `electron/preload.cjs`: ponte IPC.
- `src/`: interface React e estilos locais, sem fontes remotas.
- `tests/`: testes e arquivo real de referência.

A interface usa a identidade visual do ePonto: jornadas organizadas por dia e período, situações descritas por texto, resumos da apuração e cartão com marca própria. Os campos, regras de cálculo, revisão por célula, histórico e viewer permanecem disponíveis. Não foram acrescentados módulos. Escalas cíclicas, cálculo monetário de adicionais, extrato contábil de movimentações do banco e assinatura digital continuam fora deste ajuste. O cartão gerado é gerencial; o projeto não declara certificação como sistema oficial trabalhista.
