# EmDia — Guia de Design

Guia oficial do app. Tema padrão: **"Oxford by Night"** (escuro). Opcional: **claro creme**.
Mobile primeiro. pt-BR, `R$ 1.234,56`, `dd/mm/aaaa`.

---

## 1. Paleta

| Hex | Escuro | Claro |
|---|---|---|
| `#061C2C` | fundo | texto |
| `#193347` | cartões | — |
| `#334B60` | bordas e divisórias | — |
| `#4F6478` | botão secundário | botão secundário, ícones, texto de apoio |
| `#6C7F91` | desativados, borda de campo | desativados, borda de campo |
| `#91A1B2` | texto de apoio, ícones, linhas e rótulos de gráfico | linhas de gráfico (só decorativas) |
| `#B7C7D6` | destaques, traço da lontra | bordas |
| `#F3EEE3` | texto | fundo e cartões |
| `#3A5BB5` | — | traço da lontra, links, destaque |
| `#5C1F2E` (bordô) | — | categoria mais cara nos gráficos |

### Ajustes para contraste AA
- `#6C7F91` sobre cartão escuro dá 3,2:1 e `#4F6478` dá 2,1:1. **Não use em texto pequeno nem em ícones no escuro**; use `#91A1B2` (5:1).
- `#91A1B2` sobre creme dá 2,3:1. No claro, rótulos usam `#4F6478`.
- `#3A5BB5` não funciona sobre o fundo escuro (2,8:1).

### Status dos limites (sempre cor + ícone + texto)

| Uso do limite | Estado | Ícone | Texto | Escuro | Claro |
|---|---|---|---|---|---|
| até 70% | verde-sálvia | ✓ | "Tudo em dia" | `#9CBF9A` | `#3F6B46` |
| acima de 70% até 100% | âmbar | ! | "Atenção" | `#E8B04B` | `#8A5A00` |
| acima de 100% | coral | ▲ | "Limite estourado" | `#F08574` | `#B03A2A` |

Todos passam de 4,5:1 sobre o fundo e os cartões do próprio tema.

**Limite do mês** = receita Fixa − 10% (meta de economia). Receita Bônus/Variável não aumenta o limite do mês seguinte. Só administradores mudam limites.

### Gráficos
- Categorias em tons de azul, da maior para a menor.
- A categoria mais cara usa `--chart-accent` (creme no escuro, bordô no claro) **e** o rótulo "Maior gasto".
- Verde, âmbar e coral são reservados para status; não use como cor de categoria.
- Alguns tons têm pouco contraste entre si: todo item leva rótulo com nome e valor, e separação de 2px.

---

## 2. Tipografia e forma

| Papel | Fonte | Estilo |
|---|---|---|
| Títulos | **Bowlby One** (alternativas: Rubik Mono One, Climate Crisis) | CAIXA ALTA, grandes |
| Texto e números | **Space Mono** 400 e 700 | `tabular-nums` |

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bowlby+One&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
```

- Corpo com 16px no mínimo (evita zoom em campos no iPhone). Apoio com 14px.
- Cartões: raio de 14px, sombra suave, borda de 1px.
- Clima de cafeteria desenhada à mão: títulos podem quebrar em linhas curtas e grandes.
- Adornos sutis (rabiscos em espiral, estrelinhas ✦, linhas onduladas): poucos, nunca sobre números, sempre `aria-hidden="true"`.
- Alvos de toque de **44×44px** no mínimo. Foco visível em tudo.
- Respeite `prefers-reduced-motion`.

---

## 3. Lontra (mascote)

Traço único grosso, imperfeito, desenhado à mão: em pé, de perfil, suéter de gola alta com barra canelada, caneca nas patas, bigodes e rabo comprido. Só contorno, sem preenchimento. A cor vem de `--otter` (`currentColor`).

```html
<svg class="otter" viewBox="0 0 240 300" fill="none" stroke="currentColor" stroke-width="6"
     stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Lontra de suéter segurando uma caneca">
  <!-- cabeça de perfil -->
  <path d="M76 84C74 76 66 72 62 64c-7-4-8-13-1-18 7-14 22-24 40-24 10 0 19 3 25 9 7-6 16-1 13 8-1 3-3 5-6 6 5 11 4 25 1 38"/>
  <path d="M62 47c6-5 13-3 12 3-2 6-10 5-12-3zM96 43v3M72 60c6 5 13 4 18-1"/>
  <path d="M66 55l-32-7M65 61l-33 3M68 66l-26 14M91 55l20-6M92 61l22 2" stroke-width="3"/>
  <!-- gola -->
  <path d="M74 84c18 8 41 8 62-1 5 7 6 17 3 25-21 10-47 10-68 1-3-9-2-18 3-25zM86 90l-1 19M101 92v20M116 91l2 20M129 88l3 18"/>
  <!-- suéter -->
  <path d="M73 111c-8 14-10 26-9 40M138 108c16 22 22 56 22 92l-2 24M68 183c-3 14-3 28 0 42"/>
  <path d="M66 222c27 7 65 7 94 0l2 19c-29 9-69 9-98 0zM80 228v17M97 230v18M115 230v18M132 229v17M148 227v16"/>
  <!-- caneca -->
  <path d="M26 128c12-5 33-5 45 0l-2 47c-9 7-32 7-41 0zM29 130c11 4 28 4 39 0M27 138c-17-3-17 28 1 27"/>
  <!-- braço e pata -->
  <path d="M124 128c6 25-6 48-34 50l-20-2M72 150c11-8 27-7 28 2 0 6-9 6-17 6 11 0 13 11 2 12l-14 1"/>
  <!-- pés e rabo -->
  <path d="M80 248c-2 12-8 19-20 22-8 3-6 10 3 10h27c8-1 7-9 1-10 8-4 12-11 14-21M126 249c0 12-3 21-12 26-6 5-2 10 6 9h24c10-2 12-9 14-18"/>
  <path d="M159 218c10 30 30 49 70 56-18 9-49 12-71-2"/>
</svg>
```

| Onde | Largura | Acompanha |
|---|---|---|
| Login | 160px | título e boas-vindas |
| Estado vazio | 140px | convite para a primeira ação |
| Meta batida | 140px | estrelinhas |
| Alerta de limite | 64px | ícone + texto do status |

Quando houver texto ao lado dizendo o mesmo, troque `role="img" aria-label` por `aria-hidden="true"`. Não use a lontra em listas, botões ou gráficos.

---

## 4. Tokens e CSS base

Use `<html lang="pt-BR" data-theme="dark">`. O escuro também vale sem o atributo.

```css
:root,
[data-theme="dark"] {
  color-scheme: dark;
  --bg: #061C2C;
  --surface: #193347;
  --border: #334B60;
  --border-input: #6C7F91;
  --text: #F3EEE3;
  --text-muted: #91A1B2;
  --disabled: #6C7F91;
  --icon: #91A1B2;
  --highlight: #B7C7D6;
  --otter: #B7C7D6;
  --focus: #B7C7D6;

  --btn-bg: #F3EEE3;
  --btn-text: #061C2C;
  --btn2-bg: #4F6478;
  --btn2-text: #F3EEE3;

  --ok: #9CBF9A;
  --warn: #E8B04B;
  --over: #F08574;

  --chart-1: #B7C7D6;
  --chart-2: #91A1B2;
  --chart-3: #6C7F91;
  --chart-4: #4F6478;
  --chart-accent: #F3EEE3;
  --chart-line: #91A1B2;
  --chart-label: #91A1B2;

  --shadow: 0 4px 14px rgb(0 0 0 / .35);
}

[data-theme="light"] {
  color-scheme: light;
  --bg: #F3EEE3;
  --surface: #F3EEE3;
  --border: #B7C7D6;
  --border-input: #6C7F91;
  --text: #061C2C;
  --text-muted: #4F6478;
  --disabled: #6C7F91;
  --icon: #4F6478;
  --highlight: #3A5BB5;
  --otter: #3A5BB5;
  --focus: #3A5BB5;

  --btn-bg: #061C2C;
  --btn-text: #F3EEE3;
  --btn2-bg: #4F6478;
  --btn2-text: #F3EEE3;

  --ok: #3F6B46;
  --warn: #8A5A00;
  --over: #B03A2A;

  --chart-1: #061C2C;
  --chart-2: #334B60;
  --chart-3: #4F6478;
  --chart-4: #6C7F91;
  --chart-accent: #5C1F2E;
  --chart-line: #91A1B2;
  --chart-label: #4F6478;

  --shadow: 0 4px 14px rgb(6 28 44 / .12);
}

:root {
  --font-title: "Bowlby One", "Rubik Mono One", "Climate Crisis", system-ui, sans-serif;
  --font-body: "Space Mono", ui-monospace, monospace;
  --radius: 14px;
  --tap: 44px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 16px;
  --space-4: 24px;
  --space-5: 40px;
}

*, *::before, *::after { box-sizing: border-box; }

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font: 400 1rem/1.5 var(--font-body);
  font-variant-numeric: tabular-nums;
}

h1, h2, h3 {
  margin: 0 0 var(--space-3);
  font-family: var(--font-title);
  font-weight: 400; /* Bowlby One só tem 400, já é pesada */
  line-height: 1.15;
  text-transform: uppercase;
  text-wrap: balance;
  overflow-wrap: anywhere;
}
h1 { font-size: clamp(1.75rem, 8vw, 2.75rem); }
h2 { font-size: 1.375rem; }
h3 { font-size: 1.125rem; }

.muted { color: var(--text-muted); font-size: .875rem; }
.money { font-weight: 700; white-space: nowrap; }

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-width: var(--tap);
  min-height: var(--tap);
  padding: var(--space-2) var(--space-3);
  border: 0;
  border-radius: var(--radius);
  background: var(--btn-bg);
  color: var(--btn-text);
  font: 700 1rem var(--font-body);
  cursor: pointer;
}
.btn--secondary { background: var(--btn2-bg); color: var(--btn2-text); }
.btn:disabled {
  background: transparent;
  color: var(--disabled);
  border: 1px dashed var(--disabled);
  cursor: not-allowed;
}

input, select, textarea {
  width: 100%;
  min-height: var(--tap);
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--border-input);
  border-radius: var(--radius);
  background: var(--bg);
  color: var(--text);
  font: 400 1rem var(--font-body);
}

:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: var(--space-3);
}

.status { display: inline-flex; align-items: center; gap: var(--space-2); font-weight: 700; }
.status--ok { color: var(--ok); }
.status--warn { color: var(--warn); }
.status--over { color: var(--over); }

.otter { display: block; width: 140px; height: auto; margin-inline: auto; color: var(--otter); }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
```

Exemplo de status:

```html
<span class="status status--warn"><span aria-hidden="true">!</span> Atenção: 82% do limite</span>
```

---

## 5. Tom de voz

Acolhedor e leve, como alguém da casa. Fale "você" e "a gente". Frases curtas.
Nunca culpe ou envergonhe quem gastou. Em erro, diga o que houve e o que fazer.
Brincadeira só em momentos bons; em erro e exclusão, seja direto.

| Estado | Microtexto |
|---|---|
| Login | "Oi! Que bom te ver em casa." · Botão: "Entrar" |
| Login recusado | "E-mail ou senha não conferem. Tente de novo." |
| Carregando | "Passando o café…" |
| Vazio (mês) | "Mês novinho em folha. Que tal anotar o primeiro gasto?" |
| Vazio (busca) | "Nada por aqui com esse filtro. Tente outro período." |
| Salvando | "Anotando…" |
| Gasto salvo | "Anotado! R$ 54,90 em Mercado." |
| Receita fixa | "Receita fixa registrada. O limite do mês já foi atualizado." |
| Bônus/Variável | "Bônus registrado! Ele não aumenta o limite do mês que vem." |
| Até 70% | "Tudo em dia. Ainda restam R$ 1.234,56." |
| 70% a 100% | "Atenção: 85% do limite usado. Restam R$ 320,00." |
| Acima de 100% | "Limite estourado em R$ 150,00. Vamos olhar juntos?" |
| Meta batida | "Meta batida! A casa economizou R$ 480,00. ✦" |
| Campo obrigatório | "Falta preencher o valor." |
| Data inválida | "Use o formato dd/mm/aaaa." |
| Sem conexão | "Sem internet por aqui. Ainda não salvamos: tente quando voltar." |
| Erro geral | "Algo deu errado do nosso lado. Tente novamente." |
| Anexo enviando | "Guardando o comprovante…" |
| Anexo com erro | "Não deu para enviar o arquivo. Tente de novo." |
| Excluir | "Excluir este gasto de R$ 54,90? Não dá para desfazer." · "Excluir" / "Cancelar" |
| Sem permissão | "Só administradores mudam limites. Fale com um deles." |
| Sessão expirada | "Sua sessão acabou. Entre novamente para continuar." |
