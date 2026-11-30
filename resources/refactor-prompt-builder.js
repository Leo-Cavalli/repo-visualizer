/**
 * Repo Visualizer — Standalone Refactor Manifest & LLM Prompt Builder
 * UMD module (works identically in Node.js CLI and Browser Dashboard, zero external deps).
 * Converts Dual-Axis findings + dependency graph edges into:
 *   1. Structured `refactor-manifest.json` (waves, blast radius, test coverage, autonomy zones)
 *   2. Copy-pasteable Markdown prompt ready for ANY LLM (ChatGPT, Claude, Gemini, Cursor, etc.)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RefactorPromptBuilder = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const WAVE_META = {
    0: { id: 'W0', name: 'Onda 0 — Higiene & Semântica (@arch / .env)', risk: 'Mínimo' },
    1: { id: 'W1', name: 'Onda 1 — Contenção, Camadas & Fitness Functions', risk: 'Baixo/Médio' },
    2: { id: 'W2', name: 'Onda 2 — Decomposição Estrutural (God Files & Reuso)', risk: 'Médio' },
    3: { id: 'W3', name: 'Onda 3 — Design Profundo (OOP, Encapsulamento & Acoplamento)', risk: 'Alto' }
  };

  function normalizePath(p) {
    return String(p || '').replace(/\\/g, '/').replace(/^\.\//, '');
  }

  function normalizeSeverity(sev) {
    const s = String(sev || 'info').toLowerCase();
    if (s === 'error' || s === 'high') return 'error';
    if (s === 'warning' || s === 'warn' || s === 'medium') return 'warning';
    return 'info';
  }

  function classifyWave(finding) {
    const axis = String(finding.axis || 'structural').toLowerCase();
    const text = `${finding.category || ''} ${finding.pillar || ''} ${finding.message || ''}`.toLowerCase();
    const sev = normalizeSeverity(finding.severity);

    if (axis === 'semantic' || /@arch|cobertura @arch|drift|externo oculto|\.env\.example/.test(text)) {
      return 0;
    }
    if (sev === 'error' || /camada|fitness|single source of truth|process\.env|integridade relacional|@relation|foreign key/.test(text)) {
      return 1;
    }
    if (/god file|300 linhas|duplica|sem uso|órfão|reuso/.test(text)) {
      return 2;
    }
    if (/encapsulamento|acoplamento|deep module|teste de deleção|módulo raso|solid/.test(text)) {
      return 3;
    }
    return sev === 'warning' ? 2 : 0;
  }

  function computeBlastRadius(filePath, nodes, edges) {
    const normFile = normalizePath(filePath);
    if (!normFile) return { inDegree: 0, callers: [], hasTestCoverage: false };

    const nodeById = new Map();
    const targetNodeIds = new Set();
    for (const n of (nodes || [])) {
      nodeById.set(n.id, n);
      if (normalizePath(n.file) === normFile) {
        targetNodeIds.add(n.id);
      }
    }
    targetNodeIds.add(`mod:${normFile}`);

    const callerFiles = new Set();
    const testFiles = new Set();
    const isTestFile = (f) => /(^|\/)__tests__\/|\.(test|spec)\.[jt]sx?$/i.test(f);

    for (const e of (edges || [])) {
      if (!targetNodeIds.has(e.target)) continue;
      const srcNode = nodeById.get(e.source);
      const srcFile = normalizePath(
        (srcNode && srcNode.file) || (String(e.source || '').startsWith('mod:') ? String(e.source).slice(4) : '')
      );
      if (!srcFile || srcFile === normFile) continue;
      if (isTestFile(srcFile)) {
        testFiles.add(srcFile);
      } else {
        callerFiles.add(srcFile);
      }
    }

    // Heuristic test file detection by matching stem in known nodes
    const baseStem = normFile.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase();
    if (baseStem && testFiles.size === 0) {
      for (const n of (nodes || [])) {
        const nf = normalizePath(n.file);
        if (isTestFile(nf) && nf.toLowerCase().includes(baseStem)) {
          testFiles.add(nf);
        }
      }
    }

    const callers = Array.from(callerFiles).sort();
    return {
      inDegree: callers.length,
      callers,
      hasTestCoverage: testFiles.size > 0,
      testFiles: Array.from(testFiles).sort()
    };
  }

  function classifyAutonomyZone(finding, wave, blast) {
    const file = normalizePath(finding.file);
    const text = `${finding.category || ''} ${finding.pillar || ''} ${finding.message || ''}`.toLowerCase();

    // RED: Structural changes to Schema/migrations, dead-code deletion, or external API contract surface
    if (wave >= 1 && /\.(prisma|sql)$|\/db\/schema\/|\/migrations\//i.test(file)) {
      return {
        zone: 'RED',
        label: 'Vermelha (Aprovação Obrigatória)',
        reason: 'Envolve alteração estrutural em schema de banco ou migration — nunca alterar sem aprovação explícita.'
      };
    }
    if (/sem uso|órfão|unused/.test(text)) {
      return {
        zone: 'RED',
        label: 'Vermelha (Aprovação Obrigatória)',
        reason: 'Exclusão de código aparentemente sem uso pode afetar rotas dinâmicas, webhooks ou telas futuras.'
      };
    }
    if (wave === 0) {
      return {
        zone: 'GREEN',
        label: 'Verde (Autônoma)',
        reason: 'Ajuste puramente semântico/metadados sem impacto em comportamento de runtime.'
      };
    }
    if (blast.inDegree >= 8 || wave === 3) {
      return {
        zone: 'YELLOW',
        label: 'Amarela (Propor Plano Antes)',
        reason: blast.inDegree >= 8
          ? `Alto raio de explosão (${blast.inDegree} consumidores diretos). Validar plano antes de editar.`
          : 'Refatoração de design OOP/acoplamento; confirmar abstração proposta.'
      };
    }
    if (!blast.hasTestCoverage && wave >= 1) {
      return {
        zone: 'YELLOW',
        label: 'Amarela (Teste de Caracterização Primeiro)',
        reason: 'Arquivo sem cobertura de teste detectada — criar Teste de Caracterização antes de refatorar.'
      };
    }
    return {
      zone: 'GREEN',
      label: 'Verde (Autônoma)',
      reason: 'Refatoração estrutural segura preservando 100% da assinatura pública e testes verdes.'
    };
  }

  function enrichFindings(findings, nodes, edges) {
    return (findings || []).map((f, idx) => {
      const file = normalizePath(f.file);
      const wave = classifyWave(f);
      const blast = computeBlastRadius(file, nodes, edges);
      const autonomy = classifyAutonomyZone(f, wave, blast);
      const severity = normalizeSeverity(f.severity);
      return {
        id: f.id || `F-${String(idx + 1).padStart(3, '0')}`,
        axis: f.axis || 'structural',
        severity,
        category: f.category || f.pillar || 'Arquitetura',
        target: f.target || file.split('/').pop() || 'unknown',
        file,
        line: Number(f.line) || 1,
        message: f.message || '',
        sourceTool: f.sourceTool || 'repo-visualizer',
        wave,
        waveId: WAVE_META[wave].id,
        waveName: WAVE_META[wave].name,
        blastRadius: blast,
        autonomy
      };
    });
  }

  function buildRefactorManifest(repoData, extraFindings) {
    const summary = (repoData && repoData.summary) || {};
    const nodes = (repoData && repoData.nodes) || [];
    const edges = (repoData && repoData.edges) || [];
    const baseFindings = (repoData && repoData.findings) || [];

    // Deduplicate merged findings across repo-visualizer + repo-architect by file + line + concept
    const seen = new Set();
    const mergedRaw = [];
    for (const item of [...baseFindings, ...(extraFindings || [])]) {
      const text = `${item.category || ''} ${item.pillar || ''} ${item.message || ''}`.toLowerCase();
      let concept = String(item.message || '').slice(0, 50).toLowerCase();
      if (/cobertura @arch|não possui.*@arch/.test(text)) concept = 'missing-arch-tag';
      else if (/teste de deleção|módulo raso|deep module/.test(text)) concept = 'shallow-module';
      else if (/encapsulamento|atributos públicos/.test(text)) concept = 'oop-encapsulation';
      else if (/camada|acessa o banco|consulta o banco/.test(text)) concept = 'layer-violation';
      const key = `${normalizePath(item.file)}:${Number(item.line) || 1}:${concept}`;
      if (seen.has(key)) continue;
      seen.add(key);
      mergedRaw.push(item);
    }

    const enriched = enrichFindings(mergedRaw, nodes, edges);

    // Group into micro-batches by (wave + file)
    const batchMap = new Map();
    for (const f of enriched) {
      const bKey = `${f.wave}::${f.file}`;
      if (!batchMap.has(bKey)) {
        batchMap.set(bKey, {
          wave: f.wave,
          waveId: f.waveId,
          waveName: f.waveName,
          targetFile: f.file,
          blastRadius: f.blastRadius,
          hasTestCoverage: f.blastRadius.hasTestCoverage,
          autonomy: f.autonomy,
          findings: []
        });
      }
      const batch = batchMap.get(bKey);
      batch.findings.push(f);
      // Escalate batch autonomy zone to strictest finding (RED > YELLOW > GREEN)
      const rank = { GREEN: 1, YELLOW: 2, RED: 3 };
      if (rank[f.autonomy.zone] > rank[batch.autonomy.zone]) {
        batch.autonomy = f.autonomy;
      }
    }

    const waveCounters = { 0: 0, 1: 0, 2: 0, 3: 0 };
    const batches = Array.from(batchMap.values())
      .sort((a, b) => a.wave - b.wave || b.findings.length - a.findings.length || a.targetFile.localeCompare(b.targetFile))
      .map((b) => {
        waveCounters[b.wave]++;
        const batchId = `${b.waveId}-${String(waveCounters[b.wave]).padStart(2, '0')}`;
        const invariants = [
          'Manter 100% das assinaturas públicas/exports atuais (ou preservar re-export temporário via Strangler Fig).',
          'Não alterar comportamento observável para o usuário final durante a refatoração.'
        ];
        if (!b.hasTestCoverage && b.wave >= 1) {
          invariants.push('OBRIGATÓRIO: Escrever Teste de Caracterização cobrindo o comportamento atual ANTES de alterar a estrutura interna.');
        }
        return {
          batchId,
          ...b,
          invariants,
          verificationGate: ['typecheck', 'test', 'check_arch_rules']
        };
      });

    const waveSummary = [0, 1, 2, 3].map((w) => ({
      wave: w,
      id: WAVE_META[w].id,
      name: WAVE_META[w].name,
      risk: WAVE_META[w].risk,
      batchCount: batches.filter((b) => b.wave === w).length,
      findingCount: enriched.filter((f) => f.wave === w).length
    }));

    return {
      schemaVersion: '1.0.0',
      generatedAt: new Date().toISOString(),
      generator: 'repo-visualizer (standalone)',
      repoName: summary.repoName || 'Repository',
      repoPath: summary.repoPath || '.',
      totals: {
        findings: enriched.length,
        batches: batches.length,
        errors: enriched.filter((f) => f.severity === 'error').length,
        warnings: enriched.filter((f) => f.severity === 'warning').length,
        infos: enriched.filter((f) => f.severity === 'info').length,
        greenBatches: batches.filter((b) => b.autonomy.zone === 'GREEN').length,
        yellowBatches: batches.filter((b) => b.autonomy.zone === 'YELLOW').length,
        redBatches: batches.filter((b) => b.autonomy.zone === 'RED').length
      },
      waves: waveSummary,
      batches,
      findings: enriched
    };
  }

  function buildLlmPrompt(manifest, selectedFindingIds, langOverride) {
    const rawLang = langOverride || (manifest && manifest.lang) || (typeof window !== 'undefined' && window.RepoVisualizerI18n ? window.RepoVisualizerI18n.getLang() : 'en');
    const isPt = String(rawLang || '').toLowerCase().startsWith('pt');

    const idSet = selectedFindingIds && selectedFindingIds.length > 0 ? new Set(selectedFindingIds) : null;
    const selectedFindings = idSet
      ? (manifest.findings || []).filter((f) => idSet.has(f.id))
      : (manifest.findings || []);

    if (selectedFindings.length === 0) {
      return isPt
        ? '# Nenhum apontamento selecionado\n\nSelecione ao menos 1 alerta na aba de auditoria para gerar o prompt de refatoração.'
        : '# No findings selected\n\nSelect at least 1 finding in the audit tab to generate a safe refactoring prompt.';
    }

    const grouped = new Map();
    for (const f of selectedFindings) {
      const key = `${f.wave}::${f.file}`;
      if (!grouped.has(key)) {
        grouped.set(key, { wave: f.wave, waveName: f.waveName, file: f.file, blastRadius: f.blastRadius, autonomy: f.autonomy, items: [] });
      }
      const g = grouped.get(key);
      g.items.push(f);
      const rank = { GREEN: 1, YELLOW: 2, RED: 3 };
      if (rank[f.autonomy.zone] > rank[g.autonomy.zone]) g.autonomy = f.autonomy;
    }

    const groups = Array.from(grouped.values()).sort((a, b) => a.wave - b.wave || a.file.localeCompare(b.file));
    const waveNamesEn = {
      0: 'Wave 0 — Hygiene & Semantics (@arch / .env)',
      1: 'Wave 1 — Containment, Layers & Fitness Functions',
      2: 'Wave 2 — Structural Decomposition (God Files & Reuse)',
      3: 'Wave 3 — Deep Design (OOP, Encapsulation & Coupling)'
    };
    const zoneNamesEn = {
      GREEN: 'GREEN (Autonomous)',
      YELLOW: 'YELLOW (Propose Plan First)',
      RED: 'RED (Human Approval Required)'
    };

    const lines = isPt
      ? [
          `# Prompt de Refatoração Cirúrgica — ${manifest.repoName}`,
          '',
          `> Gerado automaticamente pelo **repo-visualizer** (${selectedFindings.length} apontamento(s) em ${groups.length} arquivo(s)).`,
          '> Compatível com qualquer LLM (Claude, ChatGPT, Gemini, Cursor, Copilot) ou com a skill `repo-refactor`.',
          '',
          '## 1. Regras Inegociáveis de Segurança (Leia ANTES de editar)',
          '1. **Baseline Primeiro:** Confirme que o git está limpo e rode `typecheck` + `test` antes de alterar qualquer linha.',
          '2. **Testes de Caracterização:** Se um arquivo estiver marcado como `Sem cobertura de teste`, escreva primeiro um teste automatizado que congela o comportamento atual antes de refatorar.',
          '3. **Micro-Lotes & Strangler Fig:** Refatore **1 arquivo/lote por vez**, preservando 100% das assinaturas públicas/exports (use re-export temporário se necessário) e validando os testes a cada passo.',
          '4. **Fronteira de Autonomia (Quando PARAR e perguntar):**',
          '   - **NUNCA** altere schemas de banco, migrations, URLs ou contratos públicos de API sem aprovação explícita.',
          '   - **NUNCA** "conserte silenciosamente" um possível bug encontrado durante o refactor — pare e pergunte se devo preservar o comportamento atual ou corrigir a regra.',
          '   - **NUNCA** delete código marcado como "sem uso" sem confirmar se existe uso dinâmico, webhook ou tela futura.',
          '',
          '## 2. Alvos Selecionados (Ordenados por Onda de Risco)',
          ''
        ]
      : [
          `# Surgical Safe Refactoring Prompt — ${manifest.repoName}`,
          '',
          `> Auto-generated by **repo-visualizer** (${selectedFindings.length} finding(s) across ${groups.length} file(s)).`,
          '> Compatible with any LLM (Claude, ChatGPT, Gemini, Cursor, Copilot) or the `repo-refactor` skill.',
          '',
          '## 1. Non-Negotiable Safety Rules (Read BEFORE Editing)',
          '1. **Baseline First:** Confirm a clean git working tree and run `typecheck` + `test` before editing any line.',
          '2. **Characterization Tests First:** If a target file is marked `No test coverage detected`, write a characterization test locking its current observable behavior BEFORE refactoring internal structure.',
          '3. **Micro-Batches & Strangler Fig:** Refactor **1 file/batch at a time**, preserving 100% of public exports/signatures (use temporary re-exports when needed) and re-running tests after each step.',
          '4. **Autonomy Boundaries (When to STOP & Ask):**',
          '   - **NEVER** modify DB schemas, migrations, routes, or public API contracts without explicit approval.',
          '   - **NEVER** silently "fix" a suspected bug discovered mid-refactor — pause and ask whether to preserve current behavior or change the business rule.',
          '   - **NEVER** delete code flagged as "unused" without confirming there are no dynamic imports, webhooks, or upcoming screens using it.',
          '',
          '## 2. Selected Targets (Ordered by Risk Wave)',
          ''
        ];

    groups.forEach((g, idx) => {
      const callersText = g.blastRadius.callers.length > 0
        ? g.blastRadius.callers.map((c) => `\`${c}\``).join(', ')
        : (isPt ? '_Nenhum consumidor direto mapeado no grafo estático_' : '_No direct callers mapped in static graph_');
      const covBadge = g.blastRadius.hasTestCoverage
        ? (isPt ? `Sim (${g.blastRadius.testFiles.map((t) => `\`${t}\``).join(', ')})` : `Yes (${g.blastRadius.testFiles.map((t) => `\`${t}\``).join(', ')})`)
        : (isPt ? 'Não detectada (escrever Teste de Caracterização antes de editar!)' : 'No test coverage detected (write a Characterization Test before editing!)');

      if (isPt) {
        lines.push(`### Lote ${idx + 1}: \`${g.file}\``);
        lines.push(`- **Onda:** ${g.waveName}`);
        lines.push(`- **Zona de Autonomia:** ${g.autonomy.label} — _${g.autonomy.reason}_`);
        lines.push(`- **Raio de Explosão (Blast Radius):** ${g.blastRadius.inDegree} consumidor(es) -> ${callersText}`);
        lines.push(`- **Cobertura de Testes:** ${covBadge}`);
        lines.push('- **Apontamentos:**');
      } else {
        lines.push(`### Batch ${idx + 1}: \`${g.file}\``);
        lines.push(`- **Wave:** ${waveNamesEn[g.wave] || g.waveName}`);
        lines.push(`- **Autonomy Zone:** ${zoneNamesEn[g.autonomy.zone] || g.autonomy.zone}`);
        lines.push(`- **Blast Radius:** ${g.blastRadius.inDegree} caller(s) -> ${callersText}`);
        lines.push(`- **Test Coverage:** ${covBadge}`);
        lines.push('- **Findings:**');
      }
      for (const item of g.items) {
        lines.push(`  - \`[${item.severity.toUpperCase()}]\` **${item.category}** (\`${item.file}:${item.line}\`): ${item.message}`);
      }
      lines.push('');
    });

    if (isPt) {
      lines.push('## 3. Formato Esperado da Sua Resposta');
      lines.push('1. Se algum lote estiver em **Zona Amarela ou Vermelha**, apresente primeiro o plano resumido e aguarde meu **OK** antes de editar aquele arquivo.');
      lines.push('2. Para lotes em **Zona Verde**, execute um lote por vez, rode os testes/typecheck após cada lote e informe o resumo do diff + resultado dos testes.');
    } else {
      lines.push('## 3. Expected Response Format');
      lines.push('1. For any **YELLOW or RED** batch, present a concise plan first and wait for my **OK** before editing that file.');
      lines.push('2. For **GREEN** batches, execute one batch at a time, run typecheck + tests after each batch, and report the diff summary + verification result.');
    }

    return lines.join('\n');
  }

  return {
    WAVE_META,
    classifyWave,
    computeBlastRadius,
    classifyAutonomyZone,
    enrichFindings,
    buildRefactorManifest,
    buildLlmPrompt
  };
}));
