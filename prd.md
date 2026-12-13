PRD – Finanças da Casa
Versão: 1.0 (rascunho) · Data: 07/12/2026 · Tipo de produto: Aplicação web responsiva (desktop e celular)
1. Resumo
O Finanças da Casa é um site para gerenciar as finanças domésticas de forma simples e visual. O usuário organiza seus gastos por categoria, registra despesas digitando o valor e anexando a foto da notinha, acompanha os vencimentos em um calendário de pagamentos, define limites de gasto por categoria e recebe orientações de como otimizar o que ainda pode gastar no mês. Um painel de estatísticas mostra para onde o dinheiro está indo.
2. Problema e oportunidade
•	Notinhas e comprovantes se perdem em gavetas, carteiras e galerias de fotos.
•	Contas com vencimento são esquecidas, gerando multa e juros.
•	Planilhas são trabalhosas e pouco visuais; apps de banco não cobrem gastos em dinheiro vivo ou compras sem registro.
•	Falta uma visão clara de "quanto ainda posso gastar este mês" em cada categoria.
Oportunidade: reunir registro, comprovantes, calendário e limites em um único lugar, com baixo atrito de uso (registrar um gasto em menos de 30 segundos).
3. Objetivos e métricas de sucesso
Objetivo	Métrica	Meta (MVP)
Facilitar o registro de gastos	Tempo para registrar uma despesa com foto	≤ 30 s
Evitar atrasos de pagamento	Contas pagas até o vencimento	≥ 90%
Controlar o orçamento	Meses com todas as categorias dentro do limite	Aumento mensal acompanhado
Engajamento	Usuários que registram ao menos 1 gasto por semana	≥ 60%
Visibilidade	Usuários que abrem o painel de estatísticas por mês	≥ 70%
4. Público-alvo e personas
Persona principal – Responsável financeiro da casa: pessoa ou casal que cuida das contas da família, quer entender para onde vai o dinheiro e não tem tempo para planilhas complexas.
Persona secundária – Pessoa que quer economizar: tem uma meta (viagem, quitar dívida, reserva) e precisa de limites claros para atingi-la.
5. Escopo
Dentro do escopo (MVP)
1.	Cadastro/login e perfil do usuário.
2.	Categorias de gasto (padrão e personalizadas).
3.	Registro de despesas com valor, data, categoria, descrição e anexo de foto/arquivo.
4.	Calendário de pagamentos com contas recorrentes e lembretes.
5.	Limites de gasto mensais por categoria e total.
6.	Gráfico em rosca ("rodinha") com orçamento do mês e sugestões de otimização.
7.	Painel de estatísticas por categoria e por período.
Fora do escopo (versões futuras)
•	Integração automática com bancos (Open Finance).
•	Leitura automática dos valores da notinha por OCR (previsto como evolução).
•	Múltiplos usuários com permissões avançadas, metas de investimento, exportação para declaração de imposto.
6. Requisitos funcionais
6.1 Categorias
•	RF-01: O sistema deve oferecer categorias padrão: Moradia, Mercado, Transporte, Saúde, Educação, Lazer, Contas (água, luz, internet), Vestuário, Dívidas e Outros.
•	RF-02: O usuário pode criar, editar, arquivar e excluir categorias, escolhendo nome, cor e ícone.
•	RF-03: Excluir uma categoria com despesas associadas exige mover as despesas para outra categoria ou arquivá-la.
6.2 Registro de despesas e anexos
•	RF-04: O usuário pode adicionar uma despesa informando valor, data, categoria, descrição (opcional) e forma de pagamento (dinheiro, débito, crédito, Pix).
•	RF-05: O usuário pode anexar foto da notinha ou arquivo (JPG, PNG, PDF, até 10 MB por arquivo, até 5 arquivos por despesa).
•	RF-06: No celular, o botão de anexo deve permitir abrir a câmera diretamente ou escolher da galeria.
•	RF-07: O usuário pode visualizar, ampliar, baixar e remover os anexos de uma despesa.
•	RF-08: O usuário pode editar e excluir despesas; a exclusão pede confirmação.
•	RF-09: Lista de despesas com busca e filtros por período, categoria, forma de pagamento e presença de comprovante.
•	RF-10: Despesas podem ser marcadas como parceladas (nº de parcelas), gerando as parcelas futuras automaticamente.
6.3 Calendário de pagamentos
•	RF-11: Calendário mensal (e visão em lista) exibindo contas a pagar, com status: a vencer, vence hoje, atrasada e paga.
•	RF-12: O usuário pode cadastrar uma conta com nome, valor, vencimento, categoria e recorrência (única, mensal, semanal, anual).
•	RF-13: Marcar uma conta como paga gera automaticamente a despesa na categoria correspondente, permitindo anexar o comprovante.
•	RF-14: Lembretes configuráveis (ex.: 3 dias antes e no dia) por e-mail e/ou notificação do navegador.
•	RF-15: Contas recorrentes são geradas automaticamente para os meses seguintes, com valor editável por mês (ex.: conta de luz variável).
•	RF-16: Destaque visual para dias com muitos vencimentos e total a pagar na semana/mês.
6.4 Limites de gasto
•	RF-17: O usuário define um limite mensal total e limites por categoria.
•	RF-18: Cada categoria mostra barra de progresso: gasto / limite, com cores (verde até 70%, amarelo de 70% a 100%, vermelho acima de 100%).
•	RF-19: Alertas ao atingir 80% e 100% do limite de uma categoria ou do total.
•	RF-20: Limites podem ser copiados do mês anterior e ajustados.
•	RF-21: A soma dos limites por categoria não deve ultrapassar o limite total; caso ultrapasse, o sistema avisa e pede ajuste.
6.5 Rosca de orçamento e otimização
•	RF-22: Gráfico em rosca exibindo a distribuição do orçamento do mês: gasto por categoria, valor comprometido (contas a pagar ainda não pagas) e saldo livre para gastar.
•	RF-23: No centro da rosca, mostrar "Você ainda pode gastar R$ X" e o valor diário recomendado até o fim do mês (saldo livre ÷ dias restantes).
•	RF-24: Painel de sugestões de otimização baseado em regras, por exemplo:
o	Categoria acima do ritmo esperado do mês (gasto proporcional ao dia atual maior que o limite proporcional).
o	Categorias com sobra recorrente nos últimos meses, sugerindo reduzir o limite e realocar o valor.
o	Categoria que estourou o limite por 2 meses seguidos, sugerindo aumentar o limite ou reduzir o consumo.
o	Simulação "e se": o usuário arrasta um controle para mover valor de uma categoria para outra e vê o impacto no saldo livre e no valor diário.
•	RF-25: O usuário pode aceitar uma sugestão com um clique (ajusta o limite) ou ignorá-la.
6.6 Estatísticas
•	RF-26: Painel com filtro de período (mês atual, mês anterior, 3 meses, 12 meses, personalizado).
•	RF-27: Indicadores: total gasto, categoria em que mais gastou (valor e % do total), categoria em que menos gastou, maior despesa individual, média diária e comparação com o mês anterior (variação %).
•	RF-28: Gráficos: rosca/pizza por categoria, barras de gasto mensal, linha de evolução ao longo dos meses e ranking das categorias.
•	RF-29: Ao clicar em uma categoria, ver o detalhamento: total gasto, quanto restou do limite, lista de despesas e evolução mensal.
•	RF-30: Exportar relatório do período em CSV e PDF.
6.7 Conta e configurações
•	RF-31: Cadastro e login por e-mail e senha (e opcionalmente login com Google); recuperação de senha.
•	RF-32: Preferências: moeda (BRL como padrão), dia de início do mês financeiro, notificações e tema claro/escuro.
7. Requisitos não funcionais
•	Responsividade: uso confortável em celular (prioridade, pois a foto da notinha será tirada no dia a dia) e desktop.
•	Desempenho: telas principais carregam em até 2 s em conexão 4G; upload de imagem com compressão no navegador antes do envio.
•	Segurança: conexão HTTPS, senhas com hash seguro, arquivos privados acessíveis apenas ao dono, URLs de anexos temporárias/assinadas.
•	Privacidade e LGPD: coleta mínima de dados, opção de exportar e excluir todos os dados da conta.
•	Disponibilidade: backup diário dos dados e dos anexos.
•	Acessibilidade: contraste adequado, navegação por teclado e rótulos para leitores de tela; cores dos limites sempre acompanhadas de ícone/texto.
•	Idioma: Português (Brasil), com formatação de datas (dd/mm/aaaa) e valores (R$ 1.234,56).
8. Fluxos principais
Registrar gasto com notinha: Home → botão "+ Gasto" → digitar valor → escolher categoria → tirar foto ou anexar → salvar → barra da categoria e rosca atualizam na hora.
Pagar uma conta: Calendário → clicar na conta → "Marcar como paga" → confirmar valor e anexar comprovante → despesa criada e conta marcada como paga.
Definir limites: Limites → informar limite total → distribuir por categoria → salvar → ver rosca com saldo livre e sugestões.
Analisar o mês: Estatísticas → escolher período → ver categoria mais cara, comparação com o mês anterior e detalhar por categoria.
9. Estrutura de telas
1.	Início (Dashboard): rosca do orçamento, saldo livre, próximos vencimentos, últimos gastos e atalho "+ Gasto".
2.	Despesas: lista com filtros, busca e visualização de comprovantes.
3.	Calendário: visão mensal, lista de contas, cadastro de recorrências.
4.	Limites e otimização: limites por categoria, barras de progresso, sugestões e simulador.
5.	Estatísticas: indicadores e gráficos.
6.	Categorias: gerenciamento.
7.	Configurações: perfil, notificações, exportação de dados.
10. Modelo de dados (resumo)
•	Usuário: id, nome, e-mail, preferências.
•	Categoria: id, usuário, nome, cor, ícone, arquivada.
•	Despesa: id, usuário, categoria, valor, data, descrição, forma de pagamento, parcela (n/total), conta_origem (opcional).
•	Anexo: id, despesa, nome do arquivo, tipo, tamanho, caminho de armazenamento.
•	Conta a pagar: id, usuário, categoria, nome, valor previsto, vencimento, recorrência, status, despesa vinculada.
•	Limite: id, usuário, categoria (nula = total), mês/ano, valor.
•	Sugestão: id, usuário, tipo, categoria, mensagem, status (nova, aceita, ignorada).
11. Sugestão de arquitetura técnica
•	Front-end: React (ou Next.js) com Tailwind; biblioteca de gráficos (Recharts ou Chart.js); calendário (FullCalendar ou componente próprio).
•	Back-end: Node.js ou Python (FastAPI) com API REST.
•	Banco de dados: PostgreSQL.
•	Armazenamento de arquivos: serviço de objetos (S3 ou equivalente) com URLs assinadas.
•	Notificações: e-mail transacional e Web Push.
•	Hospedagem: plataforma com HTTPS e backups automáticos.
Alternativa simples para uso pessoal: usar um back-end gerenciado (como Supabase ou Firebase) para autenticação, banco e arquivos, reduzindo o tempo de desenvolvimento.
12. Critérios de aceite do MVP
•	Registrar uma despesa com valor, categoria e foto e vê-la na lista e no painel.
•	Cadastrar uma conta recorrente e vê-la no calendário nos meses seguintes com lembrete.
•	Definir limites e ver alerta ao atingir 80% e 100%.
•	A rosca mostra corretamente o saldo livre e o valor diário recomendado.
•	Estatísticas mostram a categoria com maior gasto no período e a comparação com o mês anterior.
•	Funciona bem em celular e desktop.
13. Roadmap sugerido
Fase	Entregas	Prazo estimado
1	Login, categorias, registro de despesas com anexos	3 semanas
2	Calendário, contas recorrentes e lembretes	2 semanas
3	Limites, alertas e rosca de orçamento	2 semanas
4	Sugestões de otimização e estatísticas	3 semanas
5	Ajustes, testes, exportação e lançamento	2 semanas
14. Riscos e mitigação
Risco	Mitigação
Usuário desiste por ter que digitar tudo	Fluxo de registro ultrarrápido; OCR da notinha em versão futura
Armazenamento de fotos cresce e encarece	Compressão no navegador e limite de tamanho
Sugestões pouco úteis	Começar com regras simples e transparentes; permitir ignorar e dar feedback
Dados financeiros sensíveis	Criptografia, acesso restrito e opção de excluir a conta
Decisões tomadas
•	Rosca: gráfico em rosca com o orçamento do mês, quanto ainda pode ser gasto e sugestões de otimização.
•	Uso: familiar, com perfis compartilhados (cada membro com login próprio e os mesmos dados).
•	Acesso: pela internet, com o site publicado no GitHub Pages.
•	Receitas: haverá registro de receitas, e o limite mensal é calculado automaticamente a partir delas.
•	Lembretes: por notificação do navegador.
•	Público: uso pessoal da família, sem cadastro aberto.
Questões em aberto
•	Quantos membros terá a família e todos podem definir limites, ou só o administrador? Só o administrador pode, serão 4 membros e 2 administradores
•	Qual a meta de economia padrão? A sugestão é 10% das receitas pode ser.
•	Como tratar receitas variáveis (comissão, horas extras) no cálculo do limite? Me de sugestões
•	Prefere Supabase ou Firebase como back-end? supabase
