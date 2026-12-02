---
name: ui-21st-shadcn-dota
description: Guia de componentes UI (shadcn/ui + 21st.dev + MagicUI) e integração OpenDota para o projeto Dota X5 Hub. Use ao criar telas, animações, cards de jogadores, placares pós-jogo ou consultas OpenDota.
---

# Workflow UI (shadcn/ui + 21st.dev) & OpenDota

## 1. Instalação de Componentes via shadcn MCP e Registry `@21st`
O arquivo `components.json` deste projeto já possui os registries configurados:
- **Oficial shadcn/ui**: `npx shadcn@latest add button card dialog tabs select badge tooltip`
- **21st.dev Registry (`@21st`)**: `npx shadcn@latest add @21st/<component-slug>`
- **MagicUI (`@magicui`)**: `npx shadcn@latest add @magicui/<component-slug>`
- **Aceternity (`@aceternity`)**: `npx shadcn@latest add @aceternity/<component-slug>`

Use as tools do servidor MCP `shadcn` para pesquisar, inspecionar exemplos e instalar componentes diretamente na pasta `src/components/ui`.

## 2. Geração via 21st.dev Magic MCP (`21st-magic`)
Quando o usuário inserir sua `API_KEY` em `.agents/plugins/21st-magic-mcp/mcp_config.json` e habilitar o plugin `21st-magic-mcp`, utilize as tools do `21st-magic` para buscar e gerar blocos interativos avançados (hero sections, spotlights, animated cards, bento grids).

## 3. Ferramentas Padronizadas do Dota (`x5-opendota`)
Use o servidor MCP `x5-opendota` para:
- `opendota_player_analysis`: buscar medalha (`rank_tier`), winrate, top 5 heróis e médias recentes pelo `account_id` (Steam32).
- `opendota_match_summary`: buscar placar, duração, heróis, GPM/XPM, dano e sugestão de MVP pelo `match_id`.
- `balance_x5_lobby`: equilibrar 10 amigos em Radiant vs Dire.
