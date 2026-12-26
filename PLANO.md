# PLANO.md — discipline-deck

Painel de gamificação pessoal: hábitos diários com XP, níveis, streaks e barras de progresso.
Este arquivo é o contrato do projeto. **Toda IA que mexer no código deve ler este arquivo primeiro e seguir o que está aqui.** Se precisar mudar algo, avise o dono do projeto em vez de mudar por conta própria.

## 1. Escopo da versão 1 (MVP)

- Tela única: painel no topo (nível, barra de XP, resumo do dia e streaks), lista de hábitos abaixo, botão "Novo hábito".
- Hábitos personalizáveis (começando por treino, mas qualquer objetivo).
- Cada hábito tem: nome, categoria, meta de dias, dias ativos da semana, streak e barra de progresso da meta.
- Check-in diário dá XP; o XP geral sobe o nível.
- Dados salvos no `localStorage`. Sem servidor, sem custo, sem bibliotecas externas.
- Fora do MVP (versão 2): recompensas, backend/banco (Supabase ou Firebase), novas abas.

## 2. Regras de negócio

**Datas:** sempre usar a data **local** do usuário no formato `YYYY-MM-DD`. Nunca usar `toISOString()` para isso (ele usa UTC e erra o dia à noite no Brasil).

**Check-in:** no máximo um por hábito por dia. Só pode ser feito em dia ativo do hábito. Pode ser desfeito (desmarcar).

**XP:**
- Cada check-in soma `xpPorCheckin` (padrão: 10) ao XP total.
- Desfazer o check-in subtrai o mesmo valor. O XP total nunca fica negativo.
- Apagar um hábito **não** remove o XP já ganho.

**Nível:**
- Começa no nível 1 com 0 XP.
- Para sair do nível `n` para o `n+1` são necessários `100 * n` XP (nível 1→2: 100, 2→3: 200, 3→4: 300...).
- A barra de XP mostra o progresso dentro do nível atual.

**Streak (sequência):**
- Conta dias ativos seguidos com check-in, olhando para trás a partir de hoje.
- Dias de descanso (fora de `diasAtivos`) são ignorados: não quebram nem somam.
- Se hoje é dia ativo e ainda não foi feito, a streak não quebra: conta a partir do último dia ativo anterior.
- Um dia ativo passado sem check-in quebra a streak.

**Meta de dias:** a barra do hábito mostra `checkins / metaDias` (ex.: 12/21). Ao chegar em 100%, mostrar o hábito como "meta concluída". O hábito continua funcionando.

## 3. Modelo de dados

Chave do localStorage: `disciplineDeck:v1`

```json
{
  "versao": 1,
  "xpTotal": 0,
  "habitos": [
    {
      "id": "string única",
      "nome": "Treino",
      "categoria": "Treino",
      "metaDias": 21,
      "diasAtivos": [1, 2, 3, 4, 5],
      "xpPorCheckin": 10,
      "criadoEm": "2026-12-18",
      "checkins": ["2026-12-18"]
    }
  ]
}
```

- `diasAtivos`: 0 = domingo ... 6 = sábado.
- O campo `versao` existe para facilitar a migração futura para um banco na nuvem.
- Nomes de campos em português, sem acentos, em camelCase.

## 4. Estrutura de arquivos

```
discipline-deck/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── storage.js   // ler/salvar no localStorage (único arquivo que toca nele)
│   ├── logic.js     // funções puras: streak, nível, XP, datas (sem acessar o HTML)
│   ├── ui.js        // desenha a tela e liga os botões
│   └── app.js       // inicia tudo
├── PLANO.md
└── README.md
```

Regra de modularidade: `logic.js` não mexe no HTML nem no localStorage; `storage.js` não tem regra de negócio; `ui.js` não calcula streak nem nível, apenas chama o `logic.js`.

## 5. Funções combinadas (nomes fixos)

**logic.js**
- `hojeLocal()` → `"YYYY-MM-DD"`
- `ehDiaAtivo(habito, dataStr)` → boolean
- `calcularStreak(habito, hojeStr)` → número
- `progressoMeta(habito)` → `{ feitos, meta, porcentagem }`
- `nivelPorXp(xpTotal)` → `{ nivel, xpNoNivel, xpParaProximo, porcentagem }`
- `alternarCheckin(estado, habitoId, dataStr)` → novo estado (faz ou desfaz o check-in e ajusta o XP)
- `criarHabito(dados)` → hábito novo no formato da seção 3

**storage.js**
- `carregarEstado()` → estado (ou estado inicial vazio se não houver nada salvo ou se o dado estiver corrompido)
- `salvarEstado(estado)`

**ui.js**
- `renderizarTudo(estado)`

## 6. Contrato entre HTML/CSS e JavaScript

O HTML precisa ter estes elementos, com estes `id`. O JavaScript os usa para desenhar a tela.

- `#nivel-atual` — número do nível
- `#barra-xp` — elemento de preenchimento da barra de XP (a largura muda com `style.width`)
- `#texto-xp` — texto tipo "40 / 100 XP"
- `#resumo-dia` — resumo do dia (ex.: "2 de 3 hábitos feitos hoje")
- `#lista-habitos` — contêiner onde os cartões dos hábitos são inseridos
- `#btn-novo-habito` — botão que abre o formulário
- `#form-habito` — formulário de novo hábito, com campos `name="nome"`, `name="categoria"`, `name="metaDias"` e sete checkboxes `name="diasAtivos"` com valores 0 a 6
- `<template id="tpl-habito">` — modelo de cartão de hábito, com estas classes: `.habito-nome`, `.habito-categoria`, `.habito-streak`, `.habito-barra-preenchimento`, `.habito-meta-texto`, `.habito-btn-checkin`, `.habito-btn-apagar`

Visual: paleta roxo e dourado (inspirada nos Lakers), modo escuro, destaque dourado para XP e nível, layout que funciona em celular e em desktop.

## 6b. Contrato adicional (HTML e JS)
- Classes usadas pelo ui.js além da seção 6: .habito-card (raiz do template), .modal-backdrop (ancestral de #form-habito; recebe a classe .aberto e o aria-hidden), .btn-fechar e .btn-cancelar (dentro do form) e .lista-vazia (parágrafo exibido quando não há hábitos).
- O pai de #barra-xp tem role="progressbar" e o JS atualiza o aria-valuenow dele.
- .habito-btn-checkin tem os estados disabled (dia de descanso) e aria-pressed.
- .habito-streak recebe data-vazia="true" quando a streak é 0.
- Fontes locais na pasta fonts/ (JetBrains Mono e Bebas Neue).

## 7. Etapas e responsáveis

| Etapa | O que | Quem |
|---|---|---|
| 1 | Planejar (este arquivo) | Claude |
| 2 | `index.html` e `css/style.css`, seguindo a seção 6 | Gemini |
| 3 | `logic.js` e `ui.js`, seguindo as seções 2, 4 e 5 | DeepSeek (OpenCode) |
| 4 | `storage.js` e `app.js`, integração e testes no navegador | DeepSeek (OpenCode) |
| 5 | Revisão, README em português e inglês, publicação no GitHub Pages | Claude |

## 8. Regras de trabalho

- Um commit no Git antes e depois de cada IA mexer no código.
- Testar no navegador ao fim de cada etapa.
- Nenhuma IA muda nomes de funções, `id`s, classes ou campos de dados sem avisar.
- Sem bibliotecas externas nem CDN na versão 1.
- Comentários curtos no código, em português, explicando o porquê das partes não óbvias.
- Cada IA deve explicar em poucas linhas o que fez, para o dono do projeto entender o código.
