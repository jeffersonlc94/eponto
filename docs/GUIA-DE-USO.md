# Guia de uso do ePonto

Este guia detalha o fluxo de trabalho e as regras de cálculo. Para instalar e dar o primeiro acesso, veja o [README](../README.md).

## Fluxo de trabalho

1. **Configurações:** cadastre a empresa (nome, CNPJ, logotipo), o backup automático e as regras de hora extra.
2. **Cadastros gerais:** mantenha departamentos, setores, cargos e feriados. Renomear um cadastro atualiza os funcionários que o usam; itens em uso não podem ser excluídos, apenas desativados.
3. **Jornadas e escalas:** cadastre as jornadas semanais ou as escalas cíclicas (12×36, 4×2 e outras).
4. **Funcionários:** cadastre cada pessoa com o **ID do relógio**, que deve ser igual ao `EnNo` do arquivo TXT, e escolha a jornada.
5. **Importar marcações:** selecione um ou vários TXT do relógio Duravell, confira a prévia e confirme.
6. **Apuração de ponto:** confira os dias, revise batidas pendentes e registre ausências, folgas e abonos.
7. **Banco de horas, Relatórios e Marcações:** acompanhe saldos, imprima cartões e extratos e consulte os registros originais.

## Importação de marcações

- Cada linha do TXT é preservada como veio do relógio: equipamento, `EnNo`, nome, `GMNo`, `Mode`, data e hora, número da linha e texto original.
- Registros são identificados por um hash de todos os campos originais. Reimportar o mesmo arquivo não duplica nada.
- Batidas com até 30 segundos de diferença geram alerta, sem serem removidas. Linhas com formato inválido ou datas suspeitas também ficam guardadas e sinalizadas.
- IDs do relógio sem funcionário cadastrado ficam aguardando. A tela **Marcações** mostra esses IDs e permite cadastrar o funcionário direto a partir deles.
- As marcações originais não podem ser alteradas nem excluídas, nem mesmo pelo banco de dados.

Um arquivo anonimizado de referência está em `tests/fixtures/AGL_001.TXT`, e um conjunto completo de demonstração em `output/demo/`.

## Jornadas e escalas

- **Semanal:** horários por dia da semana, até três períodos por dia. Dias sem horário são folgas.
- **Escala cíclica:** sequência de 2 a 31 dias que se repete a partir do **Dia 1**. Cada funcionário pode ter o seu próprio Dia 1, por exemplo dois vigilantes em dias alternados na 12×36.
- **Modelos prontos:** Comercial 44h, Comercial 40h, 6×1, meio período, 12×36 diurna e noturna e 4×2.
- **Intervalo flexível:** o intervalo pode ser deslocado, desde que a duração seja mantida.
- **Compensa no dia:** compara o total do dia com a carga prevista. Desmarcado, atrasos e extras ficam separados.
- **Dia opcional:** sem marcações, o dia vira folga; com marcações, vale o horário cadastrado.
- **Virada noturna:** define até que horário as batidas do dia seguinte pertencem ao turno. Com entrada às 18:00, saída às 07:00 e virada até 12:00, a batida das 07:00 do dia 02 entra no dia 01.
- **Descanso (DSR):** dia de descanso semanal remunerado. Uma falta sem justificativa nos seis dias anteriores marca o DSR como perdido (opção que pode ser desligada).
- **Tolerâncias:** por batida com limite diário (padrão de 5 e 10 minutos) ou por total de cada categoria. O total trabalhado sempre preserva os minutos reais.
- Editar uma jornada que já tem funcionários cria uma nova versão. Para aplicá-la, use **Alterar jornada** no cadastro do funcionário com a data de vigência; os períodos anteriores continuam com a versão antiga.

## Funcionários

- Foto, dados pessoais, departamento, setor, cargo e jornada ficam no cadastro.
- **Alterar jornada** cria um novo vínculo com data de vigência e mantém o histórico.
- **Registrar desligamento** exige data e motivo e inativa o cadastro. A apuração até a data de saída continua disponível. **Cancelar desligamento** readmite a pessoa.

## Apuração de ponto

- Uma linha por dia com jornada prevista, entradas e saídas, horas trabalhadas, adicional noturno, faltas e atrasos, horas abonadas, extras e o total do período.
- **Exibir** acrescenta os grupos de detalhamento, banco de horas e observações. O formato das horas (00:00 ou decimal) fica salvo no navegador.
- Batida que falta aparece como `--:--`; dia sem nenhuma batida aparece como **Ausente**. Sequências a conferir ficam em amarelo, batidas incluídas em revisão em verde com **I**, e horários a mais de 10 minutos do previsto em vermelho.
- Clique no dia para ver detalhes, num horário para revisar as batidas ou no lápis para registrar ausência, folga ou abono. Tudo acontece num painel sobre a grade, sem perder a posição.
- **Próxima pendência** leva ao próximo dia com batidas a conferir. Dias pendentes deixam os totais marcados como parciais.
- **Alt + ←/→** alterna entre os funcionários da consulta.

## Ausências e abonos

- Motivos cadastráveis por dias inteiros, período de horas ou quantidade de horas, com ou sem abono. Há motivos iniciais de férias, folga, atestado médico, licença casamento, ausência por período e abono de horas.
- O abono aparece separado das horas trabalhadas. Ele se limita à ausência apurada: não abona almoço nem minutos já trabalhados, não duplica períodos sobrepostos e não gera extras.
- Correções são feitas cancelando o lançamento, com justificativa, e lançando de novo. O histórico é preservado.

## Feriados

- Cada feriado pode **repetir todo ano** (a partir do ano da data) e valer para todos os funcionários ou só para departamentos escolhidos.
- **Adicionar feriados nacionais** inclui os feriados nacionais do ano, com a Sexta-feira Santa calculada a partir da Páscoa.
- Na escala cíclica, um plantão previsto continua previsto em feriados.

## Banco de horas

- Habilite em **Banco de horas** e escolha a regra: **saldo com compensação** (extras somam, atrasos e faltas descontam) ou **somente horas extras**.
- O saldo acumula desde o **Início do banco de horas** ou, sem essa data, desde a primeira batida importada de cada funcionário, nunca antes da admissão.
- **Lançar** acrescenta ou diminui horas, ou zera o saldo (por exemplo, quando a empresa paga as horas), sempre com motivo. O lançamento guarda o responsável e pode ser cancelado com justificativa.
- **Extrato** mostra saldo anterior, movimento do período, banco de cada dia, lançamentos e saldo acumulado.
- **Imprimir lista** gera a lista de saldos dos colaboradores exibidos; **Imprimir extrato** gera o extrato individual com campos de assinatura.
- Dias com batidas a conferir só entram no saldo depois da revisão.

## Relatórios e exportação

- **Visualizar / imprimir** abre o cartão de ponto numa pré-visualização. **Imprimir** usa a janela de impressão do navegador; **Salvar PDF** e **Planilha Excel** são baixados para a pasta Downloads.
- Em **Relatórios**, é possível reunir os cartões de todos os funcionários num único PDF.
- O cartão é um relatório gerencial. O ePonto não é homologado como sistema oficial de registro de ponto.

## Perfis de acesso

| Perfil | O que pode fazer |
| --- | --- |
| Administrador | Tudo, incluindo usuários, configurações, importação, backup e fechamento de competência |
| RH/Gestor | Funcionários (inclusive troca de jornada), revisão de batidas, ausências, abonos e banco de horas dos departamentos permitidos (lista vazia = todos) |
| Funcionário | Consulta apenas as próprias marcações, apuração, cartão e banco de horas |

## Fechamento de competência

Um mês fechado bloqueia ajustes, lançamentos, feriados e vínculos que o afetariam. Reabra a competência antes de corrigir.
