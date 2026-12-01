# ePonto — aplicação local no navegador

Aplicação local para importar arquivos Duravell, preservar marcações originais, revisar jornadas e emitir cartões de ponto gerenciais. Electron + React/TypeScript + Vite, SQLite nativo, Recharts e ExcelJS. Não há servidor externo nem armazenamento de negócio em localStorage.

Projeto independente e gratuito, sem vínculo com a Duravell ou outra empresa de ponto e sem homologação declarada pelo Ministério do Trabalho. Uso auxiliar e gerencial, sem garantia ou suporte. Código aberto sob [licença MIT](LICENSE.md), permitindo uso, modificação, distribuição e comercialização, com preservação da licença e dos avisos de autoria.

No primeiro acesso de cada conta, os termos exigem nome, CPF válido e concordância explícita antes de liberar os dados. O aceite registra localmente conta, nome informado, CPF, data, versão, texto e hash de integridade; não é assinatura digital qualificada. A validação confere os dígitos do CPF, sem confirmar identidade nem consultar cadastros externos. O CPF fica neste computador e aparece mascarado na consulta do aceite. Nova versão dos termos exige novo aceite. Em **Sobre**, consulte o texto e o aceite e abra os links de **Reportar problema** e **Sugestão de melhorias** para as Issues do GitHub. Esses links não enviam dados automaticamente e dependem das permissões do repositório.

## Executar no Windows

Requisito de desenvolvimento: Node.js 24 ou superior e npm.

```powershell
npm install
npm run dev
```

O primeiro início cria um administrador. Use senha com pelo menos oito caracteres e guarde o código de recuperação exibido. Não há senha padrão. A recuperação exige esse código e gera outro código após a troca de senha.

O Vite atende apenas `127.0.0.1:5173` durante o desenvolvimento e encaminha a API para o serviço local. A interface abre no navegador padrão. O atalho instalado inicia o serviço em segundo plano em `http://127.0.0.1:17860` e abre o navegador; não depende de Node.js ou Vite instalados no computador do usuário. Os dados existentes são preservados em `%APPDATA%/eponto`. O ícone na bandeja permite abrir novamente ou encerrar o serviço. Ao abrir o atalho outra vez, a instância existente é reutilizada.

Para executar a versão compilada a partir do código: `npm run build` e `npm start`. Para gerar o instalador Windows com ícone e atalho: `npm run dist`. Feche o ePonto pela bandeja antes de iniciar uma instância de desenvolvimento.

O serviço escuta exclusivamente em `127.0.0.1`, com sessões independentes por navegador, cookie HttpOnly e SameSite, verificação de origem e API fora dos arquivos públicos. Importação, backup, restauração, troca da logo e exportações usam os diálogos locais de arquivo do aplicativo. A interface funciona offline. Instalação das dependências e primeiro download do Electron precisam de internet.

Identidade visual em `public/brand/`: logo do ePonto, ícone e logo da empresa fictícia **Aurora Serviços Integrados**. `build/icon.ico` é usado no executável, na bandeja e no atalho. A empresa de demonstração utiliza identificadores explicitamente fictícios; nenhum CNPJ real foi cadastrado.

## Fluxo de uso

1. Configure empresa, regras de banco e backup em **Configurações**. Em **Cadastros gerais**, mantenha departamentos, setores, cargos e feriados; o botão **Adicionar feriados nacionais** inclui os feriados nacionais do ano escolhido. Cada feriado pode **repetir todo ano** (a partir do ano da data) e valer para todos os funcionários ou só para departamentos escolhidos. Renomear um cadastro atualiza os funcionários que o usam; itens em uso não podem ser excluídos, apenas desativados.
2. Cadastre as jornadas em **Jornadas e escalas** e depois os funcionários. O campo **ID do relógio** deve corresponder exatamente ao `EnNo` do TXT. No cadastro do funcionário ficam a foto, o departamento, o setor, o cargo e a jornada: a jornada inicial vale a partir da admissão e **Alterar jornada** cria um novo vínculo com data de vigência, preservando o histórico. **Registrar desligamento** exige data e motivo e inativa o cadastro; a apuração até a data de saída continua disponível. Na jornada, o editor mostra os funcionários vinculados. Duplicar uma jornada pede confirmação. A coluna **DSR** marca o descanso semanal remunerado (dia sem horário); uma falta sem justificativa nos seis dias anteriores aparece como **DSR perdido** na apuração. A coluna **Virada noturna** define até que horário as batidas do dia seguinte pertencem ao turno: com entrada 18:00, saída 07:00 e virada até 12:00, a batida das 07:00 do dia 02 entra no dia 01. Ao digitar um turno que passa da meia-noite, a virada é marcada automaticamente até 12:00 e pode ser ajustada.
3. Em **Importar marcações**, selecione um ou vários TXT, confira a prévia e confirme. IDs desconhecidos ficam preservados até o cadastro correspondente.
4. Abra **Apuração de ponto**, escolha o período pelos atalhos ou pelas datas e marque os funcionários. **Refinar seleção** permite restringir departamento, cargo e jornada. Clique em **Abrir apuração**. O seletor de funcionário (com busca) e os botões anterior/próximo, ou **Alt + ←/→**, alternam entre as pessoas sem refazer a busca.
5. A apuração mostra uma grade com uma linha por dia: previsto, entradas e saídas, trabalhadas, noturnas, faltas e atrasos, abono e extras, com o total do período no rodapé. **Colunas** acrescenta os grupos de cálculo, banco de horas (dia e saldo acumulado, quando o banco está ativo) e ajuste; a escolha e o formato **HH:MM / Decimal** ficam salvos no navegador. Batidas faltantes aparecem como **Falta**, sequências a conferir em amarelo, batidas incluídas em revisão em verde com **I** e horários a mais de 10 minutos do previsto em vermelho. Os filtros (**Inconsistências**, **Conferir batidas**, **Faltas e atrasos**, **Extras**, **Justificados**) e **Ir para o dia** reduzem as linhas sem alterar os totais. **Próxima pendência** abre o próximo dia com batidas a conferir. Clique no dia para ver detalhes, em um horário para revisar as batidas ou no lápis para registrar ausência, folga ou abono. Os ajustes preservam as marcações originais.
6. No menu **Exportar**, abra **Visualizar / imprimir**, **Planilha Excel** ou **PDF do cartão**. **Relatórios** também permite visualizar cartões de vários funcionários antes de imprimir ou salvar. **Alterar filtros** preserva o período e a seleção de funcionários.
7. Confira as pendências antes de usar os relatórios. Dias com marcações incompletas mantêm os totais identificados como parciais.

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

## Importação de exemplo

O arquivo anonimizado de referência está em `tests/fixtures/AGL_001.TXT`: 16 linhas de marcação, dois `EnNo` e sete registros com ano 2000. O parser mantém nomes vazios, `Mode`, `GMNo`, sequência, equipamento, timestamp, linha e texto original.

Deduplicação por SHA-256 de todos os campos originais. Reimportar o mesmo registro não o duplica. Registros com sequências diferentes permanecem separados, mesmo com horário idêntico. Batidas próximas até 30 segundos são alertas, não são removidas. Linhas com formato inválido também são preservadas e sinalizadas.

## Regras de apuração

- **Motivos de ajuste:** administradores podem cadastrar e editar motivos com modalidade de dias inteiros, período de horas ou quantidade de horas, com ou sem abono. Há motivos iniciais de férias, folga, atestado médico, licença casamento, ausência por período e abono de horas. Desativar um motivo impede novos lançamentos sem apagar os anteriores.
- **Afastamentos e abonos:** administrador e RH/Gestor podem lançar justificativas para os funcionários aos quais têm acesso. Férias e afastamentos usam data inicial e final inclusivas; por período ou quantidade de horas, o lançamento é para um único dia. Na apuração, **Ajustes do dia** abre um painel sobre a grade com funcionário e data selecionados, motivos frequentes, histórico do dia e acesso à revisão de batidas. Salvar, cancelar ou fechar mantém a mesma apuração, os filtros e a posição da tabela; os valores são atualizados no lugar.
- O **Abono** aparece separado das horas trabalhadas na apuração, no cartão/PDF e no Excel. Limita-se à ausência apurada na jornada, não abona almoço nem minutos já trabalhados, não duplica períodos sobrepostos, não gera extras e não modifica marcações originais. Atestados não ocultam batidas pendentes de revisão. Dias futuros exibem o lançamento sem contabilizar abono antecipado.
- Lançamentos preservam nome e regra do motivo no momento do registro, autor e data. Correções são feitas por cancelamento justificado e novo lançamento. O histórico é preservado. Lançamentos e cancelamentos que afetariam competências fechadas são bloqueados; funcionários apenas consultam seus próprios lançamentos.

- **Repetição cíclica:** em Jornadas e escalas, selecione **Cíclica**. O modelo 12×36 começa com Dia 1 das 08:00 às 20:00 e Dia 2 de folga; os horários são editáveis. Ciclos personalizados aceitam de 2 a 31 dias, até três pares de marcações por dia, com total por ciclo e prévia de trabalho/folga.
- **Início individual:** o início do ciclo identifica a data correspondente ao Dia 1. No cadastro do funcionário (jornada inicial ou **Alterar jornada**), informe o início individual. Para dois vigilantes em dias opostos na mesma escala 12×36, use, por exemplo, 01/10 para o primeiro e 02/10 para o segundo, com a mesma vigência. O ciclo atravessa semanas e meses sem reiniciar. Alterações de vigência preservam os vínculos anteriores.
- Na escala cíclica, um plantão previsto continua previsto em feriados. Dias de folga não geram falta. A apuração usa o início individual do vínculo e o cartão mostra a sequência do ciclo e sua data de referência. Turnos que atravessam meia-noite continuam exigindo revisão para associar marcações dos dois dias civis, como nas jornadas semanais.

- Cálculos em minutos inteiros, sem usar `Mode` para inferir entrada/saída.
- No novo horário semanal, uma sequência completa com a quantidade de marcações prevista para aquele dia, sem alertas de origem, pode ser apurada automaticamente. Marcações ímpares, com alertas ou quantidade diferente continuam pendentes. Horários antigos preservam a exigência de confirmação manual.
- Horários confirmados são interpretados em pares consecutivos entrada/saída. Não há limite de quatro eventos. Para jornada noturna, informe a sequência cronológica a partir da entrada, incluindo os horários seguintes à meia-noite na mesma revisão do dia inicial.
- Apuração automática organiza originais por data civil. A associação entre dois dias de uma jornada noturna exige revisão; não é inferida pelo relógio.
- O editor semanal tem entradas e saídas por dia, até três pares, total diário e semanal, status e opções **Almoço livre**, **Compensado** e **Neutro**. Dias sem horários são folgas. O modelo inicial tem 08:00–12:00 / 14:00–18:00 de segunda a sexta e 08:00–12:00 aos sábados, totalizando 44h. Todos os campos são editáveis antes de salvar.
- Almoço livre permite deslocar o intervalo mantendo a duração prevista. Compensado, quando expressamente marcado, compara a carga diária com o total realizado. Desmarcado, atrasos e extras são separados. Neutro sem marcações é folga. A definição é por dia e não altera versões já vinculadas.
- Há tolerância por categoria e por batida com limite diário. No modo por batida, as diferenças precisam respeitar tanto o limite individual quanto o acumulado diário; se excederem, não são desconsideradas. O total trabalhado preserva os minutos reais. Horários antigos mantêm a tolerância cadastrada anteriormente.
- Horas normais, total trabalhado, intervalo, total noturno, faltas, atrasos e extras têm colunas separadas. O total noturno usa minutos reais entre 22:00 e 05:00; não há conversão em valor de folha ou fator reduzido.
- Nova jornada/vigência preserva o histórico. Ao editar um horário vinculado, o sistema salva uma nova versão, que deve ser aplicada em **Alterar jornada**, no cadastro do funcionário, com data de vigência.
- Dias sem marcações e com expediente previsto são faltas identificadas. Dias futuros não são contados como faltas. Períodos sem jornada ficam pendentes.
- Feriados e descanso podem ter trabalho registrado como extra. Banco desabilitado por padrão; quando habilitado, usa somente extras ou saldo bruto, conforme a opção expressa de compensação.
- O percentual de adicional fica cadastrado na empresa para referência; não converte minutos em valores monetários.
- Totais de períodos com pendências são apresentados como pendentes ou parciais, inclusive no PDF.

## Testes e compilação

```powershell
npm test
npm run build
npm run smoke
npm run smoke:web
npm run dist
```

- Testes unitários: arquivo anonimizado, nomes vazios, datas inválidas/suspeitas, proximidade, pares incompletos, intervalos, jornada noturna, extras, atrasos, faltas e tolerância.
- Integração: SQLite real, deduplicação, ajustes, mudança de escala, fechamento, Excel, backup/restauração e isolamento por perfil/departamento. Diálogos e renderização PDF são simulados nesta suíte.
- Smoke: inicia Vite e Electron reais, usa banco temporário, testa as 14 telas, cadastro e cancelamento de abono, importação e PDF real. Gera `tests/dashboard-smoke.png` e `tests/cartao-smoke.pdf`. Não importa dados no banco de trabalho.
- `build`: verificação TypeScript e bundle de produção.
- `smoke:web`: serve a aplicação compilada por HTTP, testa login sem preload, isolamento de sessões, empresa com logo, dados de exemplo, apuração e PDF. Usa banco temporário.
- `dist`: instalador NSIS em `release/`, com Electron embarcado, escolha de diretório e atalho. O cliente não precisa de Node.js. Sem certificado configurado, o instalador não tem assinatura digital.

O teste de smoke fecha o ambiente ao terminar. Se já houver Vite na porta 5173, feche-o antes de executar o teste.

## Organização

- `core/engine.cjs`: importador e motor de cálculo independentes da interface.
- `core/schedules.cjs`: resolução por dia da semana e validação de horários.
- `core/report.cjs`: relatório ePonto "Jornada em detalhe", usado pelo viewer, PDF e impressão. Destaca o colaborador e os totais, agrupa entradas/saídas por período e apresenta a jornada contratual ao final, com observações e assinaturas.
- `electron/main.cjs`: banco, permissões, serviços, exportações e ciclo do desktop.
- `electron/preload.cjs`: ponte IPC.
- `src/`: interface React e estilos locais, sem fontes remotas.
- `tests/`: testes e arquivo anonimizado de referência.

A interface usa a identidade visual do ePonto: jornadas semanais e cíclicas, situações descritas por texto, ajustes dentro da apuração e cartão com marca própria. O cartão gerado é gerencial; o projeto não declara certificação como sistema oficial trabalhista.

Em **Usuários**, administradores podem criar e editar acessos, alterar perfil, departamentos e funcionário vinculado, selecionar ou remover uma foto. Ao editar, deixar a nova senha em branco mantém a atual. A foto é ajustada para o perfil e salva localmente; aparece na lista e no topo do sistema. O último administrador não pode perder esse perfil.
