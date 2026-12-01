# 🗺️ Repo Visualizer & AI Code Auditor (`repo-visualizer` v1.5.0)

> 🇺🇸 **English** | [🇧🇷 Leia em Português](./README.pt-BR.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Version: 1.5.0](https://img.shields.io/badge/Version-1.5.0-cyan.svg)](./package.json)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-emerald.svg)](#)
[![Bilingual EN / PT-BR](https://img.shields.io/badge/i18n-EN_%7C_PT--BR-blue.svg)](#)
[![C4 Model + arc42](https://img.shields.io/badge/Architecture-C4_Model_%2B_arc42-amber.svg)](./references/c4-model-knowledge-base.md)

**Eliminate the "black box" problem when coding with AI Agents.**  
`repo-visualizer` is a **zero-dependency Open Source Skill & Interactive Web Dashboard (`arch-dashboard.html`)** for AI Agents (Google Antigravity, Gemini CLI, Claude Code, Cursor, Windsurf, Cline). It turns any repository into a **Visual Command Center** featuring **C4 Model Diagrams (C1 → C4)**, **Database ERDs**, **UML Class Diagrams**, **UI Reuse Maps**, a split-screen **arc42 Markdown & PDF Editor**, **Bilingual `EN` / `PT-BR` support**, and a **Standalone LLM Refactoring Prompt Builder**.

---

## 🆕 What's New (`v1.4.0` – `v1.5.0`)

- **🌐 Native Bilingual Mode (`EN` / `PT-BR`) — `v1.5.0`:**
  - Switch between **English** and **Portuguese** instantaneously in the Dashboard topbar (`🌐 EN | PT-BR`) or via CLI flag (`--lang en` | `--lang pt-BR`).
  - Starter **arc42** chapters (`01`, `05`, `12`), **C4 Mermaid exports**, **Consolidated PDF headers**, **Checklist**, and generated **LLM Refactoring Prompts** automatically follow your chosen language.
  - Existing `doc/architecture/*.md` files written in English (or any language) are preserved and rendered as-is.
- **🤖 Standalone Refactor Manifest & LLM Prompt Builder (Tab 6) — `v1.4.0`:**
  - **100% standalone (zero coupling with `repo-refactor`):** every run automatically generates `.arch-visualizer/refactor-manifest.json` grouping findings into **Risk Waves (`W0`–`W3`)**, exact **Blast Radius (`inDegree` + `callers`)**, **Test Coverage**, and **Autonomy Zones (`GREEN` / `YELLOW` / `RED`)**.
  - In **Tab 6**, check any subset of findings (or use quick presets `Errors`, `Warnings`, `W0`–`W3`) and click **`🤖 Generate LLM Prompt (Selected)`** to copy/download a clean Markdown refactoring prompt ready for **ChatGPT, Claude, Gemini, Cursor, or Copilot** — or download `refactor-manifest.json` directly for **`repo-refactor`**.
- **⚖️ Dual-Axis Audit (`v1.3.0`) + Incremental `@arch:status` Engine (`v1.2.0`):**
  - Isolates **Axis 1 (Structural Health & Deep Modules)** from **Axis 2 (Semantic `@arch` Compliance)** and skips unchanged `@arch:status read` files in `0ms` via SHA-256 verification.

---

## ✨ 6 Interactive Dashboard Tabs

1. **🗺️ 1. C4 Architecture (C1 / C2 / C3) & Dependency Graph:** Simon Brown C4 notation, drill-down on double-click (`C1 → C2 → C3 → C4 UML/ERD`), layered topological tiers, resizable dashed boundaries, and 1-click **`Send C4 to arc42`**.
2. **🗄️ 2. Database (Cards + Interactive ERD / C4-L4):** Prisma, SQL, Drizzle, TypeORM, JPA, Entity Framework & SQLAlchemy with Crow's Foot cardinality (`1:N`, `N:1`, `1:1`) and `PK`/`FK`/`UQ` badges.
3. **🧬 3. Classes, Inheritance & Encapsulation (Cards + Interactive UML / C4-L4):** TypeScript, JavaScript, Java, C# & Python (`extends`, `implements`, composition, `+ public`, `# protected`, `- private`).
4. **🧩 4. UI Component & Screen Reuse Map:** Shows where each UI component is defined and every screen rendering `<Component />`.
5. **📐 5. arc42 Documentation Editor (`.md`) & Consolidated PDF Export:** Split-screen Markdown + Mermaid preview, multi-chapter checkboxes, direct disk save, and consolidated PDF / `.md` export.
6. **🛡️ 6. Human Validation, Dual-Axis Audit & Standalone LLM Prompt Builder:** Human review checklist + interactive finding selection + ready-to-paste LLM prompt & `refactor-manifest.json` download.

---

## 📂 Modular Skill Structure

```text
repo-visualizer/
├── SKILL.md                             # AI Agent instructions
├── README.md / README.pt-BR.md          # Bilingual Open Source docs
├── LICENSE                              # MIT License
├── package.json                         # Metadata & CLI scripts (v1.5.0)
├── scripts/
│   ├── analyze_repo.cjs                 # Incremental static parser (--lang en|pt-BR, --no-mark-read, --force)
│   └── serve_dashboard.cjs              # Optional local HTTP server for direct .md disk save
├── resources/
│   ├── dashboard-template.html          # Lightweight modular HTML shell
│   ├── styles.css                       # Styles, C4 palette & PDF print rules
│   ├── i18n.js                          # Zero-dependency EN / PT-BR UMD module
│   ├── svg-engine.js                    # Unified SVG Pan, Zoom, Drag, Bézier & Resizable Boundaries
│   ├── c4-engine.js                     # C4 Generator (C1-C4) & bilingual Mermaid arc42 exporter
│   ├── browser-scanner.js               # In-browser File System Access API scanner
│   ├── refactor-prompt-builder.js       # Standalone Refactor Manifest & LLM Prompt Builder (UMD)
│   └── app.js                           # 6-tab Dashboard controller
└── references/
    ├── architecture-audit-guide.md      # AI code visual audit guide
    └── c4-model-knowledge-base.md       # C4 Model + arc42 reference
```

---

## 🚀 Installation & Usage

```bash
# Install via npx skills (Recommended)
npx skills add Leo-Cavalli/repo-visualizer

# Or via git clone
git clone https://github.com/Leo-Cavalli/repo-visualizer.git ~/.agents/skills/repo-visualizer
```

### Run via CLI (Zero Dependencies — Node.js only)
```bash
# Default (English arc42 starters, Mermaid diagrams & manifest)
node ~/.agents/skills/repo-visualizer/scripts/analyze_repo.cjs /path/to/repo --lang en

# Portuguese (PT-BR)
node ~/.agents/skills/repo-visualizer/scripts/analyze_repo.cjs /path/to/repo --lang pt-BR
```

---

## 🤝 The 5-Skill Ecosystem

Works **100% standalone** on any codebase, or combined with:
1. **[`repo-architect`](https://github.com/Leo-Cavalli/repo-architect)** — Preventive Clean Architecture, Deep Modules, `.arch-fitness.json`, `i18n` & `Security by Design`
2. **[`repo-builder`](https://github.com/Leo-Cavalli/repo-builder)** — Write-time `@arch:*` annotations for up to 90% token savings
3. **`repo-visualizer`** — Bilingual Visual Dashboard + Standalone LLM Prompt Builder
4. **[`repo-refactor`](https://github.com/Leo-Cavalli/repo-refactor)** — On-demand surgical safe refactoring consuming `refactor-manifest.json`
5. **[`repo-security`](https://github.com/Leo-Cavalli/repo-security)** — On-demand autonomous OWASP Web/LLM/Supply-Chain auditor & STRIDE Threat Modeling

---

## 📄 License

Distributed under the **MIT License**. See [LICENSE](./LICENSE).
