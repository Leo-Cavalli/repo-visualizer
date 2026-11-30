/**
 * Repo Visualizer — Lightweight Bilingual i18n Module (EN / PT-BR)
 * UMD module (zero dependencies, works identically in Node.js CLI and Browser Dashboard).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RepoVisualizerI18n = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const STORAGE_KEY = 'repo_visualizer_lang';

  const DICT = {
    en: {
      pageTitle: 'Repo Visualizer & AI Code Auditor — C4 Architecture & arc42 Dashboard',
      searchPlaceholder: '🔍 Filter element, table, class...',
      btnRescan: '🔄 Rescan Code',
      btnOpenFolder: '📂 Open Folder',
      btnArc42Pdf: '📐 arc42 Editor & PDF',
      tabGraph: '🗺️ 1. C4 Architecture & Dependency Graph',
      tabDb: '🗄️ 2. Database (ERD / C4-L4)',
      tabOop: '🧬 3. Classes & Encapsulation (UML / C4-L4)',
      tabUi: '🧩 4. UI Component Reuse & Screens',
      tabDocs: '📐 5. arc42 Documentation (.md) & PDF',
      tabAudit: '🛡️ 6. Human Validation & AI Audit',
      c4LevelLabel: 'C4 Level / View:',
      c4Opt1: '🗺️ C1: System Context',
      c4Opt2: '📦 C2: Containers',
      c4Opt3: '🧩 C3: Internal Components',
      c4OptGraph: '🕸️ Full Dependency Graph (All Layers)',
      c3All: 'Container: All Components',
      c3Webapp: 'Container: Web Application (Frontend UI)',
      c3Backend: 'Container: Domain & Application Services',
      btnCenter: '🎯 Center',
      btnLayout: '🔀 Reset Layout',
      btnSendC4: '📐 Send C4 to arc42 (Tab 5)',
      legendTip: '⚡ Tip: Double-click any C4 block to Drill-Down to the next level!',
      inspectorTitle: 'C4 & Dependency Inspector',
      dbHeader: '🗄️ Data Model & Relationships (Database / C4 Level 4)',
      dbSub: 'Tables extracted from Prisma, SQL, Drizzle, TypeORM, JPA and SQLAlchemy with PK/FK and cardinality.',
      oopHeader: '🧬 Classes, Interfaces, Inheritance & Encapsulation (UML / C4 Level 4)',
      oopSub: 'Object-oriented tracking (extends, implements, composition) and member visibility (+ public, # protected, - private).',
      uiHeader: '🧩 UI Component & Screen Reuse Map',
      uiSub: 'See where each component is defined and exactly which screens reuse it.',
      viewModeLabel: 'View Mode:',
      viewCards: '📋 Cards View (Detailed)',
      viewDer: '📐 Interactive ER Diagram (ERD)',
      viewUml: '📐 Interactive UML Class Diagram',
      btnLocate: '🎯 Locate',
      btnResetZoom: '🔄 Reset Zoom',
      docsSidebarTitle: '.MD / arc42 Files',
      btnNewMd: '+ New .md',
      selectAll: 'Select all',
      btnPdfConsolidated: '📚 Export Consolidated PDF (Selected)',
      btnMdConsolidated: '📦 Download Consolidated .md (Selected)',
      btnSaveMd: '💾 Save this .md',
      btnPdfCurrent: '🖨️ PDF (Current Only)',
      auditHeader: '🛡️ Governance, Dual-Axis Audit & LLM Prompt Builder',
      auditSub: 'Select findings below to generate a structured safe-refactoring prompt for any LLM (or download refactor-manifest.json for repo-refactor).',
      btnGenPrompt: '🤖 Generate LLM Prompt (Selected)',
      btnDownloadManifest: '📦 Download refactor-manifest.json',
      quickSelectLabel: 'Quick select:',
      qsErrors: '❌ Errors',
      qsWarnings: '⚠️ Warnings',
      qsW0: 'W0 Hygiene',
      qsW1: 'W1 Containment',
      qsW2: 'W2 Decomposition',
      qsW3: 'W3 OOP Design',
      qsAll: 'Select All',
      qsClear: 'Clear',
      promptPanelTitle: '🤖 Structured LLM Refactoring Prompt (Ready to Paste)',
      promptPanelSub: 'Includes risk waves, blast radius (callers), test coverage, and safe autonomy boundaries.',
      btnCopyPrompt: '📋 Copy Prompt',
      btnCopied: '✅ Prompt Copied!',
      btnDownloadPrompt: '⬇️ Download Prompt (.md)',
      btnClose: '✕ Close',
      selectedSuffix: 'selected',
      kpiTables: 'DB Tables',
      kpiClasses: 'Classes/Interfaces',
      kpiScreens: 'Screens',
      kpiComponents: 'UI Components',
      kpiFunctions: 'Functions',
      kpiEdges: 'Edges',
      kpiFindings: 'Findings',
      kpiCache: 'Cache',
      kpiRead: 'cached',
      kpiAnalyzed: 'parsed',
      checklistTitle: '✅ Human Validation Checklist over AI Code (Dual-Axis + Deep Modules)',
      checklistBadge: 'Governance',
      checklistItems: [
        'Do the Context (C1) and Container (C2) boundaries reflect the intended architecture?',
        'Do all new tables declare explicit foreign keys in the ERD (Tab 2)?',
        'Are sensitive class fields encapsulated as private/protected in the UML (Tab 3)?',
        'Do new classes pass Ousterhout\'s Deletion Test (Deep Modules) without shallow pass-through wrappers?',
        'Were hard-to-reverse decisions with real trade-offs recorded as ADRs in arc42 (Ch. 09)?',
        'Were existing UI components reused instead of duplicated by the AI?'
      ],
      axis1Title: '🏛️ AXIS 1 — Structural Health',
      axis1Sub: 'Clean Architecture, C3 Layers, OOP Encapsulation, Deep Modules & UI Reuse (Isolated Score)',
      axis2Title: '🏷️ AXIS 2 — Semantic Compliance (@arch)',
      axis2Sub: 'Alignment between @arch:* tags (repo-builder) and actual source code (Role Drift & Coverage)',
      statusHealthy: '✅ 100% Healthy',
      axisEmpty: '🎉 No findings detected on this axis!',
      blastRadiusLabel: 'Blast Radius',
      consumersLabel: 'consumer(s)',
      hasTestLabel: '🧪 Covered by tests',
      noTestLabel: '⚠️ No tests detected',
      pdfBannerTitle: 'Consolidated Architecture Notebook (arc42 + C4)',
      pdfChaptersLabel: 'Consolidated chapters',
      alertSelectOneDoc: 'Select at least 1 .md file in the sidebar.',
      c4SentToast: 'C4 diagrams (C1 & C2) injected into arc42 Chapters 03 and 05!'
    },
    'pt-BR': {
      pageTitle: 'Repo Visualizer & AI Code Auditor — Dashboard Arquitetural C4 & arc42',
      searchPlaceholder: '🔍 Filtrar elemento, tabela, classe...',
      btnRescan: '🔄 Reanalisar Código',
      btnOpenFolder: '📂 Abrir Pasta',
      btnArc42Pdf: '📐 Editor arc42 & PDF',
      tabGraph: '🗺️ 1. Arquitetura C4 & Grafo Geral',
      tabDb: '🗄️ 2. Banco de Dados (DER / C4-L4)',
      tabOop: '🧬 3. Classes & Encapsulamento (UML / C4-L4)',
      tabUi: '🧩 4. Reuso de Componentes & Telas',
      tabDocs: '📐 5. Documentação arc42 (.md) & PDF',
      tabAudit: '🛡️ 6. Validação Humana & Alertas IA',
      c4LevelLabel: 'Nível C4 / Visão:',
      c4Opt1: '🗺️ C1: Contexto do Sistema (System Context)',
      c4Opt2: '📦 C2: Contêineres (Containers)',
      c4Opt3: '🧩 C3: Componentes Internos (Components)',
      c4OptGraph: '🕸️ Grafo Geral Completo (Todas as Camadas)',
      c3All: 'Contêiner: Todos os Componentes',
      c3Webapp: 'Contêiner: Web Application (Frontend UI)',
      c3Backend: 'Contêiner: Domain & Application Services',
      btnCenter: '🎯 Centralizar',
      btnLayout: '🔀 Reorganizar Nós',
      btnSendC4: '📐 Enviar C4 para arc42 (Aba 5)',
      legendTip: '⚡ Dica: Duplo-clique em um bloco C4 faz Drill-Down para o próximo nível!',
      inspectorTitle: 'Inspetor C4 & Dependências',
      dbHeader: '🗄️ Modelo de Dados & Relacionamentos (Banco de Dados / C4 Nível 4)',
      dbSub: 'Tabelas extraídas de Prisma, SQL, Drizzle, TypeORM, JPA e SQLAlchemy com chaves primárias, estrangeiras e cardinalidade.',
      oopHeader: '🧬 Classes, Interfaces, Herança & Encapsulamento (UML / C4 Nível 4)',
      oopSub: 'Rastreamento de orientação a objetos (extends, implements, composição) e visibilidade (+ public, # protected, - private).',
      uiHeader: '🧩 Mapa de Reuso de Componentes & Telas',
      uiSub: 'Visualize onde cada componente foi criado e exatamente em quais telas ele está sendo reutilizado.',
      viewModeLabel: 'Modo de Visão:',
      viewCards: '📋 Visão em Cartões (Detalhada)',
      viewDer: '📐 Diagrama Entidade-Relacionamento / DER (Interativo)',
      viewUml: '📐 Diagrama de Classes UML (Interativo)',
      btnLocate: '🎯 Localizar',
      btnResetZoom: '🔄 Resetar Zoom',
      docsSidebarTitle: 'Arquivos .MD / arc42',
      btnNewMd: '+ Novo .md',
      selectAll: 'Selecionar todos',
      btnPdfConsolidated: '📚 Gerar PDF Consolidado (Selecionados)',
      btnMdConsolidated: '📦 Baixar .md Consolidado (Selecionados)',
      btnSaveMd: '💾 Salvar este .md',
      btnPdfCurrent: '🖨️ PDF (Apenas Atual)',
      auditHeader: '🛡️ Governança, Auditoria & Gerador de Prompt LLM',
      auditSub: 'Selecione os alertas abaixo para gerar um prompt estruturado de refatoração segura para qualquer IA (ou baixe o refactor-manifest.json para uso com repo-refactor).',
      btnGenPrompt: '🤖 Gerar Prompt LLM (Selecionados)',
      btnDownloadManifest: '📦 Baixar refactor-manifest.json',
      quickSelectLabel: 'Seleção rápida:',
      qsErrors: '❌ Erros',
      qsWarnings: '⚠️ Avisos',
      qsW0: 'W0 Higiene',
      qsW1: 'W1 Contenção',
      qsW2: 'W2 Decomposição',
      qsW3: 'W3 Design OOP',
      qsAll: 'Selecionar Todos',
      qsClear: 'Limpar',
      promptPanelTitle: '🤖 Prompt Estruturado para LLM (Pronto para Colar)',
      promptPanelSub: 'Inclui ondas de risco, raio de explosão (callers), cobertura de testes e regras de autonomia segura.',
      btnCopyPrompt: '📋 Copiar Prompt',
      btnCopied: '✅ Prompt Copiado!',
      btnDownloadPrompt: '⬇️ Baixar Prompt (.md)',
      btnClose: '✕ Fechar',
      selectedSuffix: 'selecionado(s)',
      kpiTables: 'Tabelas DB',
      kpiClasses: 'Classes/Interfaces',
      kpiScreens: 'Telas',
      kpiComponents: 'Componentes UI',
      kpiFunctions: 'Funções',
      kpiEdges: 'Conexões',
      kpiFindings: 'Alertas',
      kpiCache: 'Cache',
      kpiRead: 'lidos',
      kpiAnalyzed: 'atua.',
      checklistTitle: '✅ Checklist de Validação Humana sobre IA (Dual-Axis + Deep Modules)',
      checklistBadge: 'Governança',
      checklistItems: [
        'Os limites de Contexto (C1) e Contêineres (C2) refletem a arquitetura desejada?',
        'Todas as tabelas novas possuem chaves estrangeiras no DER (Aba 2)?',
        'Atributos sensíveis das classes estão encapsulados como private/protected no UML (Aba 3)?',
        'As classes novas passam no Teste de Deleção (Deep Modules) sem criar wrappers rasos desnecessários?',
        'Decisões difíceis de reverter com trade-offs reais foram registradas como ADR no arc42 (Cap. 09)?',
        'Componentes de UI existentes foram reutilizados em vez de duplicados pela IA?'
      ],
      axis1Title: '🏛️ EIXO 1 — Saúde Estrutural',
      axis1Sub: 'Clean Architecture, Camadas C3, Encapsulamento OOP, Deep Modules & Reuso UI (Placar Isolado)',
      axis2Title: '🏷️ EIXO 2 — Aderência Semântica (@arch)',
      axis2Sub: 'Fidelidade entre as tags @arch:* (repo-builder) e o código real (Role Drift & Cobertura)',
      statusHealthy: '✅ 100% Saudável',
      axisEmpty: '🎉 Nenhum apontamento detectado neste eixo!',
      blastRadiusLabel: 'Blast Radius',
      consumersLabel: 'consumidor(es)',
      hasTestLabel: '🧪 Com teste',
      noTestLabel: '⚠️ Sem teste',
      pdfBannerTitle: 'Caderno Consolidado de Arquitetura (arc42 + C4)',
      pdfChaptersLabel: 'Capítulos consolidados',
      alertSelectOneDoc: 'Selecione pelo menos 1 arquivo .md na barra lateral.',
      c4SentToast: 'Diagramas C4 (C1 e C2) inseridos nos Capítulos 03 e 05 do arc42!'
    }
  };

  function normalizeLang(raw) {
    const v = String(raw || '').trim().toLowerCase();
    if (v === 'pt' || v === 'pt-br' || v === 'pt_br') return 'pt-BR';
    return 'en';
  }

  function getLang() {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored) return normalizeLang(stored);
      } catch (e) {}
      if (window.__ARCH_DATA__ && window.__ARCH_DATA__.summary && window.__ARCH_DATA__.summary.lang) {
        return normalizeLang(window.__ARCH_DATA__.summary.lang);
      }
    }
    return 'en';
  }

  function setLang(rawLang) {
    const lang = normalizeLang(rawLang);
    if (typeof window !== 'undefined') {
      try { window.localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
      if (typeof document !== 'undefined') {
        document.documentElement.lang = lang;
        document.title = t('pageTitle', lang);
      }
    }
    return lang;
  }

  function t(key, langOverride) {
    const lang = langOverride ? normalizeLang(langOverride) : getLang();
    const table = DICT[lang] || DICT.en;
    if (Object.prototype.hasOwnProperty.call(table, key)) return table[key];
    return DICT.en[key] || key;
  }

  function applyDomTranslations(langOverride) {
    if (typeof document === 'undefined') return;
    const lang = langOverride ? normalizeLang(langOverride) : getLang();
    document.documentElement.lang = lang;
    document.title = t('pageTitle', lang);

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const val = t(key, lang);
      if (typeof val === 'string') el.textContent = val;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      const val = t(key, lang);
      if (typeof val === 'string') el.setAttribute('placeholder', val);
    });
    const sel = document.getElementById('dashboard-lang-select');
    if (sel && sel.value !== lang) sel.value = lang;
  }

  return {
    DICT,
    normalizeLang,
    getLang,
    setLang,
    t,
    applyDomTranslations
  };
}));
