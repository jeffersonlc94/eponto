# Dados de demonstração

Período: **01/10/2026 a 24/10/2026**. Foram cadastrados seis funcionários, três jornadas e 312 marcações fictícias, identificados com **[DEMO]** e equipamento **DEMO**. Nenhum CPF, PIS ou contato real foi utilizado.

| Funcionário | Jornada | Situações para testar |
| --- | --- | --- |
| Ana Martins [DEMO] | Comercial 44h | Marcações regulares |
| Bruno Costa [DEMO] | Comercial 44h | Atraso de 18 minutos nas segundas, 45 minutos extras nas quartas e falta em 14/10 |
| Carla Souza [DEMO] | Comercial 44h | Saída 30 minutos antes nas sextas e marcação incompleta em 22/10 |
| Diego Almeida [DEMO] | Atendimento 6h | Batidas próximas em 10/10, pendentes de revisão |
| João Pereira [DEMO] | 12×36 | Trabalha nos dias ímpares, folga nos pares e falta em 13/10 |
| Pedro Santos [DEMO] | 12×36 | Trabalha nos dias pares, folga nos ímpares, atraso em 10/10 e extra em 20/10 |

Em **Apuração de ponto**, escolha o período acima, marque os funcionários e clique em **Abrir apuração**. No menu **Exportar**, use **Visualizar / imprimir** para conferir o cartão. Em **Relatórios**, selecione o mesmo período para gerar vários cartões.

As marcações incompletas e próximas são intencionais. Clique num horário da apuração ou use **Próxima pendência** para testar o tratamento das pendências. As marcações originais ficam preservadas.

O TXT desta pasta já foi importado na base do aplicativo; reimportá-lo permite testar a deduplicação. Os dados não fecham competências nem alteram configurações da empresa. Feriados existentes e regras de banco de horas da empresa continuam sendo respeitados.

Foi criado um backup da base anterior na pasta `backups` dos dados do aplicativo. O script `scripts/seed-demo.cjs` evita gerar novamente o mesmo conjunto e bloqueia conflitos de IDs ou competência fechada.
