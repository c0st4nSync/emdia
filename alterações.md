# Alterações

## Etapa 2 (09/12/2026)

### Arquivos
- `index.html`: telas de Despesas e Calendário, anexos e lembretes.
- `sw.js` (novo): necessário para notificações no Android. Publicar junto no GitHub Pages.

### Despesas e anexos
- "+ Gasto" com valor, data, categoria, descrição opcional, forma de pagamento e quem gastou.
- Parcelamento no Crédito, até 24x. O valor informado é o total da compra.
- Anexos JPG, PNG ou PDF, até 10 MB cada e 5 por despesa, pela câmera ou galeria.
- Imagens são comprimidas antes de salvar.
- Ver, ampliar, baixar e remover anexos.
- Editar e excluir despesas, com confirmação. Nas parcelas: só esta ou esta e as próximas.
- Lista com busca e filtros por período, categoria, forma de pagamento e anexo.

### Calendário
- Visão de mês e de lista, com total a pagar na semana e no mês.
- Status com ícone e texto: A vencer, Vence hoje, Atrasada, Paga.
- Contas Únicas, Semanais, Mensais ou Anuais, com valor ajustável por vencimento.
- "Marcar como paga" gera a despesa e permite anexar comprovante.
- Excluir o pagamento deixa a conta pendente de novo.
- Lembretes 3 dias antes e no dia.

### Início
- A rosca mostra o valor comprometido em tempo real.
- "Últimos gastos" não mostra parcelas futuras.

### Dados
- Os dados da Etapa 1 são convertidos sem perda. As contas antigas viram "Únicas".
- Anexos ficam no IndexedDB do aparelho; o restante, no `localStorage`.

### Testes
- Testado no navegador em tamanho de celular: parcelas, anexos, busca, pagamento de conta e conversão dos dados.
- Não testado: câmera e notificação em celular real.

### Limitações
- Lembretes só aparecem com o app aberto.
- No iPhone falta o `manifest` para instalar na Tela de Início; os lembretes não funcionam lá por enquanto.
- Dados e anexos não sincronizam entre aparelhos até a ligação com o Supabase.

## Etapa 3 (09/12/2026)

### Limites e otimização
- Limite total = renda fixa (atual ou média de 3 meses) menos a meta de economia, com a composição visível.
- Limites por categoria, aviso quando a soma passa do total e "Copiar limites do mês anterior".
- Barras com ícone, texto e cor; alertas em 80% e 100% com a lontra.
- Sugestões com "Aceitar" e "Ignorar": ritmo alto (3 ou mais gastos na categoria), sobra em 2 meses, estouro 2 meses seguidos.
- Simulador "E se", que não salva nada.
- Membros só leem.

### Estatísticas
- Filtros de período, indicadores, quatro gráficos, detalhe por categoria, exportação CSV e PDF.

### Configurações
- Início do mês financeiro (dias 1 a 28), base do limite, % de economia, notificações e tema.
- Exportar tudo em JSON (com anexos), limpar dados e restaurar exemplo (só administradores).

### Limitações
- O bloqueio de membro vale só na tela. A proteção de verdade vem com o Supabase (RLS).
- Gráficos e PDF dependem de internet (Chart.js e jsPDF por CDN).

## Etapa 4 (09/12/2026)

### Arquivos
- `leitor-codigo.js` (novo): leitor de código de barras e linha digitável. Publicar junto no GitHub Pages.
- `leitor-codigo.test.js` (novo): testes. Rodar com `node --test leitor-codigo.test.js`.
- `index.html`: botões no formulário de conta e "Valor estimado" no calendário.

### Código da conta
- "Colar código da conta" em Nova conta, Editar conta e Pagar conta. Aceita linha digitável (47 ou 48 números, com ou sem espaços, pontos e traços) ou código de barras (44).
- Conta de consumo: confere o DV de cada bloco e o geral (módulo 10 ou 11 pelo 3º dígito), lê o segmento e o valor (só quando o 3º dígito é 6 ou 8).
- Boleto: confere os DVs, lê valor e vencimento (fator de vencimento com o ciclo que reiniciou em 22/02/2025).
- Nova conta: preenche valor, nome pelo segmento ("Luz", "Água"…) e categoria Contas. Vencimento só quando vem no código.
- Conta recorrente: o valor lido vai para "valor só deste vencimento"; o previsto não muda.
- "Ler com a câmera" só aparece com BarcodeDetector que lê "itf" (Android/Chrome). No iPhone, colar.

### Calendário
- Vencimento recorrente sem valor do mês mostra "≈ Valor estimado" (também em Próximos vencimentos).

### Não testado
- Câmera em celular real. Ler a área de transferência num celular real (no teste, o campo abriu para colar à mão).

## Etapa 5 (09/12/2026): importar planilhas e extratos

### Antes de publicar
1. Rode de novo o `supabase-schema.sql` inteiro no SQL Editor (só acrescenta). Sem isso o app não carrega a casa na nuvem.
2. Publique junto `index.html`, `importar.js` e `importar-tela.js`.

### O que entrou
- "Importar Excel / CSV" em Despesas e em Configurações; planilha modelo (.xlsx) gerada pelo app.
- Leitura no navegador de .xlsx, .xls, .csv e .ofx (conta e cartão). O arquivo não é enviado.
- Revisão por estabelecimento, regras aprendidas, duplicados, contas a pagar, resumo e efeito nos limites.
- "Mais": histórico de importações com "Desfazer esta importação".

### Escolhas
- Receita fixa repetida (mesma descrição) vem desmarcada: ela já se repete todo mês.
- A planilha modelo não tem listas suspensas (o SheetJS gratuito não cria); as opções estão na aba "Listas".
- As colunas apontadas num extrato são lembradas só naquele aparelho.

### Testes
- `node --test importar.test.js`. Exemplos inventados em `exemplos/` (gerar de novo: `python exemplos/gerar.py`).

## Etapa 6: meta, conta, Google e ajustes

### Antes de publicar
1. Rode o `supabase-etapa6.sql` inteiro no SQL Editor (só acrescenta). Sem isso, a meta não salva na nuvem e "Excluir minha conta" não funciona.
2. Publique junto `index.html`, `manifest.json` e `icone.svg`.
3. Para "Entrar com Google": ligue o provedor em Supabase > Authentication > Providers > Google.

### O que entrou
- Receitas: editar (✎) e excluir, com confirmação.
- Meta de economia: nome e valor em Ajustes (só administradores). Início mostra quanto já foi guardado em bônus com destino "Meta", todos os meses.
- Membros: cada um troca o próprio nome na nuvem; no aparelho (demonstração), todos.
- Excluir minha conta: apaga o acesso. Os dados da casa continuam para os outros membros. No aparelho, apaga os dados locais.
- Instalação: `manifest.json` e `icone.svg`.
- Entrar com Google (só na nuvem).
- Parcelas em qualquer forma de pagamento (antes, só no Crédito).
- Ajuste de tamanho: navegação 12px e indicadores do calendário 14px.

### Limitações
- Excluir conta não apaga o usuário dos outros membros nem os dados da casa. Se for o último membro, os dados ficam órfãos no banco.
- O ícone é SVG. O iPhone pede PNG de 180×180 para o ícone da Tela de Início; ainda não há.
- A navegação com 12px diverge dos 14px do DESIGN.md: com 6 abas em celular, 14px não cabe sem quebrar os rótulos.
- Não testado no navegador nem em celular real.
