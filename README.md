# ⚔️ Dota X5 Hub (Projeto Limpo — Sem Lovable)

Plataforma interativa de campeonatos X5 de Dota 2 entre amigos, construída do zero com **React 19 + Vite + Tailwind CSS v4 + shadcn/ui + 21st.dev + OpenDota API + Supabase**.

---

## 🚀 Como rodar localmente

```bash
cd dota-x5-hub
npm install
npm run dev
```

Para rodar os testes automatizados e validar o build de produção:

```bash
npm test
npm run build
```

---

## 🔌 MCPs Configurados neste Projeto

Este projeto já vem preparado com **3 integrações MCP** para usar no **Antigravity** (via `.agents/plugins/`) ou em outros editores compatíveis (`.mcp.json`):

### 1. MCP Oficial `shadcn/ui` + Registry `@21st` (Ativo automaticamente)
- Configurado em `.agents/plugins/x5-mcp-suite/mcp_config.json` (`npx -y shadcn@latest mcp`).
- O arquivo `components.json` já registra:
  - `@21st` → `https://21st.dev/r/{name}.json`
  - `@magicui` → `https://magicui.design/r/{name}.json`
  - `@aceternity` → `https://ui.aceternity.com/registry/{name}.json`
- **Como baixar componentes manualmente pelo terminal (opcional):**
  ```bash
  npx shadcn@latest add dialog sheet select
  npx shadcn@latest add @21st/spotlight-card
  ```

### 2. MCP `21st.dev Magic` (Geração de UI por IA)
1. Acesse [https://21st.dev/mcp](https://21st.dev/mcp) (ou `https://21st.dev/settings/api-keys`) e copie sua **API Key**.
2. Cole sua chave em `.agents/plugins/21st-magic-mcp/mcp_config.json` no campo `"API_KEY"`.
3. Mude `"disabled": false` em `.agents/plugins/21st-magic-mcp/plugin.json` (ou ative em **Settings > Plugins** no Antigravity).

### 3. MCP Customizado `x5-opendota` (Ativo automaticamente)
- Localizado em `./mcp/x5-opendota-mcp.mjs`.
- Expõe ferramentas padronizadas para o agente:
  - `opendota_player_analysis` (medalha, winrate, top heróis e médias das últimas 20 partidas)
  - `opendota_match_summary` (placar completo, duração, GPM/XPM, dano e MVP)
  - `balance_x5_lobby` (equilíbrio matemático de times 5x5)

---

## 🗄️ Banco de Dados (Supabase Próprio)

1. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Aplique o SQL consolidado em `supabase/migrations/20261202000001_init_x5_opendota.sql` (ou peça ao agente para criar e aplicar via **Supabase MCP**).
