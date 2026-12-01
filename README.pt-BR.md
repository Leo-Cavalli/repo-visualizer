# 🗺️ Repo Visualizer & AI Code Auditor (`repo-visualizer` v1.5.0)

> [🇺🇸 Read in English](./README.md) | 🇧🇷 **Português (BR)**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Version: 1.5.0](https://img.shields.io/badge/Version-1.5.0-cyan.svg)](./package.json)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-emerald.svg)](#)
[![Bilíngue EN / PT-BR](https://img.shields.io/badge/i18n-EN_%7C_PT--BR-blue.svg)](#)
[![C4 Model + arc42](https://img.shields.io/badge/Architecture-C4_Model_%2B_arc42-amber.svg)](./references/c4-model-knowledge-base.md)

**Elimine o problema da "caixa-preta" ao programar com Inteligência Artificial.**  
O `repo-visualizer` é uma **Skill Open Source sem dependências externas** que transforma qualquer repositório em um **Centro de Comando Visual Interativo (`arch-dashboard.html`)** com **Diagramas C4 (C1 → C4)**, **DER**, **UML**, **Mapa de Reuso de UI**, **Editor arc42/PDF**, modo **Bilíngue (`EN` / `PT-BR`)** e **Gerador Standalone de Prompt de Refatoração para qualquer LLM**.

---

## 🆕 Novidades (`v1.4.0` – `v1.5.0`)

- **🌐 Modo Bilíngue Nativo (`EN` / `PT-BR`) — `v1.5.0`:**
  - Alterne instantaneamente entre **Inglês** e **Português** no seletor do topo (`🌐 EN | PT-BR`) ou via CLI (`--lang en` | `--lang pt-BR`).
  - Templates iniciais **arc42** (`01`, `05`, `12`), diagramas **C4 Mermaid**, cabeçalhos de **PDF Consolidado**, **Checklist** e o **Prompt LLM** se adaptam automaticamente ao idioma escolhido.
  - Arquivos `doc/architecture/*.md` já existentes no repositório são preservados no idioma original.
- **🤖 Manifesto de Refatoração & Gerador de Prompt LLM Standalone (Aba 6) — `v1.4.0`:**
  - **100% standalone (zero acoplamento com `repo-refactor`):** cada varredura gera `.arch-visualizer/refactor-manifest.json` classificando alertas em **Ondas de Risco (`W0`–`W3`)**, **Blast Radius (`inDegree` + `callers`)**, **Cobertura de Testes** e **Zona de Autonomia (`GREEN` / `YELLOW` / `RED`)**.
  - Na **Aba 6**, selecione os alertas desejados (ou use filtros rápidos `Erros`, `Avisos`, `W0`–`W3`) e clique em **`🤖 Gerar Prompt LLM (Selecionados)`** para copiar/baixar um prompt estruturado pronto para **ChatGPT, Claude, Gemini, Cursor ou Copilot** — ou baixe o `refactor-manifest.json` para uso direto com o **`repo-refactor`**.
- **⚖️ Auditoria de Eixo Duplo (`v1.3.0`) + Motor Incremental `@arch:status` (`v1.2.0`):**
  - Separa **Eixo 1 (Saúde Estrutural & Deep Modules)** de **Eixo 2 (Aderência Semântica `@arch`)** e reaproveita arquivos `@arch:status read` inalterados em `0ms` com validação SHA-256.

---

## ✨ 6 Abas Interativas

1. **🗺️ 1. Arquitetura C4 (C1 / C2 / C3) & Grafo Geral:** drill-down por duplo-clique (`C1 → C2 → C3 → C4`), camadas topológicas, fronteiras tracejadas redimensionáveis e botão **`Enviar C4 para arc42`**.
2. **🗄️ 2. Banco de Dados (Cartões + DER Interativo):** Prisma, SQL, Drizzle, TypeORM, JPA, Entity Framework e SQLAlchemy com notação *Crow's Foot* (`1:N`, `N:1`, `1:1`).
3. **🧬 3. Classes, Herança & Encapsulamento (Cartões + UML Interativo):** TypeScript, JavaScript, Java, C# e Python (`+ public`, `# protected`, `- private`).
4. **🧩 4. Mapa de Reuso de Componentes & Telas (UI):** rastreia em quais telas cada componente `<Widget />` é reutilizado.
5. **📐 5. Editor arc42 (`.md`) & Exportação Consolidada em PDF:** editor split-screen com Mermaid, seleção múltipla de capítulos e salvamento direto em disco.
6. **🛡️ 6. Validação Humana, Auditoria Dual-Axis & Gerador de Prompt LLM:** checklist humano + seleção de alertas + prompt Markdown pronto para qualquer IA.

---

## 🚀 Como Instalar e Usar

```bash
# Via npx skills (Recomendado)
npx skills add Leo-Cavalli/repo-visualizer

# Ou via git clone
git clone https://github.com/Leo-Cavalli/repo-visualizer.git ~/.agents/skills/repo-visualizer
```

```bash
# Executar em Português (PT-BR)
node ~/.agents/skills/repo-visualizer/scripts/analyze_repo.cjs /caminho/do/repositorio --lang pt-BR

# Ou em Inglês (EN)
node ~/.agents/skills/repo-visualizer/scripts/analyze_repo.cjs /caminho/do/repositorio --lang en
```

---

## 🤝 Ecossistema de 5 Skills

Funciona **100% standalone** ou integrado com:
1. **[`repo-architect`](https://github.com/Leo-Cavalli/repo-architect)** — Prevenção, Deep Modules, `.arch-fitness.json`, `i18n` & `Security by Design`
2. **[`repo-builder`](https://github.com/Leo-Cavalli/repo-builder)** — Tags `@arch:*` em tempo de escrita (até 90% menos tokens)
3. **`repo-visualizer`** — Dashboard Visual Bilíngue + Gerador Standalone de Prompt LLM
4. **[`repo-refactor`](https://github.com/Leo-Cavalli/repo-refactor)** — Refatoração cirúrgica segura sob demanda consumindo `refactor-manifest.json`
5. **[`repo-security`](https://github.com/Leo-Cavalli/repo-security)** — Auditor autônomo OWASP Web/LLM/Supply-Chain sob demanda & Threat Modeling STRIDE

---

## 📄 Licença

Distribuído sob a licença **MIT**. Veja [LICENSE](./LICENSE).
