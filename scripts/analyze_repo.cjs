#!/usr/bin/env node
/**
 * Repo Visualizer & AI Code Auditor - Static Analyzer & Graph Builder
 * Supports:
 * - TypeScript / JavaScript (React, Next.js, Node.js)
 * - Databases & ORMs (Prisma, SQL, TypeORM, Drizzle, JPA/Hibernate, Entity Framework, SQLAlchemy)
 * - OOP Languages (TypeScript, JavaScript, Java, C#, Python) -> Classes, Interfaces, Inheritance, Encapsulation
 * - UI Component Reuse across Screens/Pages
 * - arc42 Architecture Documentation (.md) loading & bootstrapping
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const RefactorPromptBuilder = require('../resources/refactor-prompt-builder.js');
const I18n = require('../resources/i18n.js');

const IGNORE_DIRS = new Set([
  'node_modules', '.git', '.next', 'dist', 'build', 'out', 'coverage',
  '.arch-visualizer', '.venv', 'venv', '__pycache__', 'target', 'bin', 'obj',
  '.idea', '.vscode', '.gradle', '.agents', '.gemini', 'skills'
]);

const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.java', '.cs', '.py', '.prisma', '.sql', '.md'
]);

function walkDir(dir, baseDir = dir, fileList = []) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return fileList;
  }
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      walkDir(fullPath, baseDir, fileList);
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if (CODE_EXTENSIONS.has(ext)) {
        fileList.push({ fullPath, relPath, ext, name: entry.name });
      }
    }
  }
  return fileList;
}

function getLineNumber(content, index) {
  return content.slice(0, index).split('\n').length;
}

/**
 * Parses @arch:* tags written by the repo-builder skill immediately above a declaration.
 */
function parseArchTag(content, matchIndex) {
  const windowStr = content.slice(Math.max(0, matchIndex - 520), matchIndex);
  const lastBoundary = Math.max(windowStr.lastIndexOf('}'), windowStr.lastIndexOf(';'));
  const commentBlock = lastBoundary >= 0 ? windowStr.slice(lastBoundary + 1) : windowStr;
  if (!/@arch\b/i.test(commentBlock)) return null;

  const arch = {};

  const compactMatch = /@arch\s*\[([^\]]+)\]\s*([^\n*]*)/i.exec(commentBlock);
  if (compactMatch) {
    const kvPairs = compactMatch[1].split(',');
    for (const pair of kvPairs) {
      const [k, v] = pair.split('=').map(s => s && s.trim());
      if (k && v) arch[k.toLowerCase()] = v;
    }
    if (compactMatch[2] && compactMatch[2].trim()) {
      arch.desc = compactMatch[2].trim();
    }
  }

  const tagRegex = /@arch:(\w+)\s+([^\n\r*]+)/gi;
  let m;
  while ((m = tagRegex.exec(commentBlock)) !== null) {
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === 'container') {
      const brk = /^(.+?)(?:\s*\[([^\]]+)\])?$/.exec(val);
      arch.container = brk ? brk[1].trim() : val;
      if (brk && brk[2]) arch.containerTech = brk[2].trim();
    } else if (key === 'external') {
      const brk = /^(.+?)(?:\s*\[([^\]]+)\])?$/.exec(val);
      arch.external = {
        name: brk ? brk[1].trim() : val,
        tech: (brk && brk[2]) ? brk[2].trim() : 'External API'
      };
    } else if (key === 'tier') {
      arch.tier = parseInt(val, 10) || undefined;
    } else if (key === 'role') {
      arch.role = val.split(/[\s(]/)[0].trim().toLowerCase();
    } else {
      arch[key] = val;
    }
  }

  return Object.keys(arch).length > 0 ? arch : null;
}

function sha256(content) {
  return crypto.createHash('sha256').update(String(content || ''), 'utf8').digest('hex').slice(0, 16);
}

function hasPendingOrModifiedArchStatus(content) {
  return /@arch:status\s+(pending|modified)\b/i.test(content) ||
    /@arch\s*\[[^\]]*\bstatus\s*=\s*(pending|modified)\b/i.test(content);
}

function markArchStatusAsRead(content) {
  let count = 0;
  let updated = content.replace(/(@arch:status\s+)(pending|modified)\b/gi, (_, prefix) => {
    count++;
    return `${prefix}read`;
  });
  updated = updated.replace(/(@arch\s*\[[^\]]*\bstatus\s*=\s*)(pending|modified)\b/gi, (_, prefix) => {
    count++;
    return `${prefix}read`;
  });
  return { updatedContent: updated, count };
}

function loadPreviousFileIndex(absRoot) {
  try {
    const prevPath = path.join(absRoot, '.arch-visualizer', 'arch-data.json');
    if (!fs.existsSync(prevPath)) return {};
    const parsed = JSON.parse(fs.readFileSync(prevPath, 'utf8'));
    return (parsed && parsed.fileIndex) || {};
  } catch (e) {
    return {};
  }
}

function analyzeRepository(repoRoot, options = {}) {
  const absRoot = path.resolve(repoRoot);
  const markRead = options.markRead !== false;
  const forceFullScan = Boolean(options.forceFullScan);
  const lang = I18n.normalizeLang(options.lang || 'en');
  const files = walkDir(absRoot);

  const prevFileIndex = forceFullScan ? {} : loadPreviousFileIndex(absRoot);
  const newFileIndex = {};
  const cachedFileEdges = new Map();
  const dirtyFiles = new Set();
  const fileContentsMap = new Map();

  const incrementalStats = {
    cachedFiles: 0,
    analyzedFiles: 0,
    tagsMarkedRead: 0,
    updatedNodeIds: []
  };

  const nodesMap = new Map();
  const edges = [];
  const markdownDocs = [];
  const findings = [];

  function addNode(node) {
    if (!nodesMap.has(node.id)) {
      nodesMap.set(node.id, {
        ...node,
        metrics: { inDegree: 0, outDegree: 0, reuseCount: 0, ...(node.metrics || {}) }
      });
    } else {
      const existing = nodesMap.get(node.id);
      nodesMap.set(node.id, {
        ...existing,
        ...node,
        details: { ...(existing.details || {}), ...(node.details || {}) }
      });
    }
    return nodesMap.get(node.id);
  }

  function addEdge(source, target, type, label = '', meta = {}) {
    if (!source || !target || source === target) return;
    const key = `${source}-->${target}[${type}:${label}]`;
    if (!edges.some(e => e.key === key)) {
      edges.push({ key, source, target, type, label, meta });
    }
  }

  // Lookup maps for cross-file resolution
  const symbolToNodeId = new Map(); // SymbolName -> nodeId
  const fileToModuleNodeId = new Map(); // relPath -> nodeId

  function hydrateFromCache(file, prevEntry) {
    incrementalStats.cachedFiles++;
    for (const cachedNode of (prevEntry.nodes || [])) {
      const cloned = JSON.parse(JSON.stringify(cachedNode));
      cloned.metrics = { inDegree: 0, outDegree: 0, reuseCount: 0 };
      cloned.syncState = 'cached';
      addNode(cloned);
    }
    for (const [sym, nId] of Object.entries(prevEntry.symbols || {})) {
      if (!symbolToNodeId.has(sym)) symbolToNodeId.set(sym, nId);
    }
    cachedFileEdges.set(file.relPath, prevEntry.outgoingEdges || []);
    newFileIndex[file.relPath] = {
      hash: prevEntry.hash,
      nodes: prevEntry.nodes || [],
      outgoingEdges: prevEntry.outgoingEdges || [],
      symbols: prevEntry.symbols || {}
    };
  }

  function finalizeDirtyFileTags(file, rawContent) {
    let finalContent = rawContent;
    let markedCount = 0;
    if (markRead && hasPendingOrModifiedArchStatus(rawContent)) {
      const flipped = markArchStatusAsRead(rawContent);
      if (flipped.count > 0) {
        try {
          fs.writeFileSync(file.fullPath, flipped.updatedContent, 'utf8');
          finalContent = flipped.updatedContent;
          markedCount = flipped.count;
          incrementalStats.tagsMarkedRead += markedCount;
        } catch (e) {}
      }
    }
    return { finalContent, finalHash: sha256(finalContent), markedCount };
  }

  // 1. First pass: parse Database schemas (.prisma, .sql) and Markdown files (.md)
  for (const file of files) {
    let content = '';
    try {
      content = fs.readFileSync(file.fullPath, 'utf8');
    } catch (e) {
      continue;
    }

    if (file.ext === '.md') {
      const isArc42 = file.relPath.includes('doc/architecture') || file.relPath.includes('arc42');
      markdownDocs.push({
        id: `doc:${file.relPath}`,
        title: file.name.replace(/\.md$/i, ''),
        path: file.relPath,
        category: isArc42 ? 'arc42' : 'project-doc',
        content
      });
      continue;
    }

    if (file.ext === '.prisma' || file.ext === '.sql') {
      const rawHash = sha256(content);
      const prevEntry = prevFileIndex[file.relPath];
      const hasDirtyTag = hasPendingOrModifiedArchStatus(content);
      const isCacheHit = Boolean(prevEntry && prevEntry.hash === rawHash && !hasDirtyTag && !forceFullScan);

      if (isCacheHit) {
        hydrateFromCache(file, prevEntry);
        for (const cachedEdge of (prevEntry.outgoingEdges || [])) {
          addEdge(cachedEdge.source, cachedEdge.target, cachedEdge.type, cachedEdge.label, cachedEdge.meta);
        }
        continue;
      }

      incrementalStats.analyzedFiles++;
      dirtyFiles.add(file.relPath);
      if (file.ext === '.prisma') {
        parsePrismaSchema(content, file, addNode, addEdge, symbolToNodeId);
      } else {
        parseSqlSchema(content, file, addNode, addEdge, symbolToNodeId);
      }

      const { finalHash, markedCount } = finalizeDirtyFileTags(file, content);
      fileContentsMap.set(file.relPath, { content, hash: finalHash, markedCount, hadPrev: Boolean(prevEntry) });
      continue;
    }
  }

  // 2. Second pass: parse code files (.ts, .tsx, .js, .jsx, .java, .cs, .py)
  const codeFiles = files.filter(f => !['.md', '.prisma', '.sql'].includes(f.ext));

  for (const file of codeFiles) {
    let content = '';
    try {
      content = fs.readFileSync(file.fullPath, 'utf8');
    } catch (e) {
      continue;
    }

    const moduleNodeId = `mod:${file.relPath}`;
    fileToModuleNodeId.set(file.relPath, moduleNodeId);

    const rawHash = sha256(content);
    const prevEntry = prevFileIndex[file.relPath];
    const hasDirtyTag = hasPendingOrModifiedArchStatus(content);
    const isCacheHit = Boolean(prevEntry && prevEntry.hash === rawHash && !hasDirtyTag && !forceFullScan);

    if (isCacheHit) {
      hydrateFromCache(file, prevEntry);
      continue;
    }

    incrementalStats.analyzedFiles++;
    dirtyFiles.add(file.relPath);

    const isScreen = /(^|\/)(pages|app|screens|views)\//i.test(file.relPath) ||
      /(Page|Screen|View)\.(tsx|jsx|ts|js)$/i.test(file.name);
    const isComponentDir = /(^|\/)(components|ui|widgets|shared)\//i.test(file.relPath);

    // Parse Drizzle / TypeORM / SQLAlchemy / Entity Framework tables in code
    parseCodeORMs(content, file, addNode, addEdge, symbolToNodeId);

    // Parse Classes, Interfaces, Enums & Encapsulation
    parseClassesAndOOP(content, file, addNode, addEdge, symbolToNodeId);

    // Parse Exported Functions & React Components / Screens
    parseFunctionsAndUI(content, file, isScreen, isComponentDir, addNode, addEdge, symbolToNodeId, moduleNodeId);

    const { finalHash, markedCount } = finalizeDirtyFileTags(file, content);
    fileContentsMap.set(file.relPath, { content, hash: finalHash, markedCount, hadPrev: Boolean(prevEntry) });
  }

  // 3. Third pass: resolve relationships (skip re-parsing cached files; reuse their cached outgoing edges!)
  for (const file of codeFiles) {
    if (!dirtyFiles.has(file.relPath)) {
      const cachedEdges = cachedFileEdges.get(file.relPath) || [];
      for (const ce of cachedEdges) {
        if (nodesMap.has(ce.source) && nodesMap.has(ce.target)) {
          addEdge(ce.source, ce.target, ce.type, ce.label, ce.meta);
        }
      }
      continue;
    }
    const entry = fileContentsMap.get(file.relPath);
    if (!entry) continue;
    resolveRelationships(entry.content, file, codeFiles, nodesMap, addNode, addEdge, symbolToNodeId, fileToModuleNodeId);
  }

  for (const relPath of dirtyFiles) {
    const fInfo = fileContentsMap.get(relPath);
    if (!fInfo) continue;
    const fileNodes = Array.from(nodesMap.values()).filter(n => n.file === relPath);
    const fileNodeIds = new Set(fileNodes.map(n => n.id));

    for (const n of fileNodes) {
      n.syncState = fInfo.hadPrev ? 'modified' : 'new';
      if (n.details && n.details.archTag && fInfo.markedCount > 0) {
        if (['pending', 'modified'].includes((n.details.archTag.status || '').toLowerCase())) {
          n.details.archTag.previousStatus = n.details.archTag.status;
          n.details.archTag.status = 'read';
        }
      }
      incrementalStats.updatedNodeIds.push(n.id);
    }

    const fileOutgoingEdges = edges.filter(e => fileNodeIds.has(e.source));
    const fileSymbols = {};
    for (const [sym, nId] of symbolToNodeId.entries()) {
      if (fileNodeIds.has(nId)) fileSymbols[sym] = nId;
    }

    newFileIndex[relPath] = {
      hash: fInfo.hash,
      nodes: fileNodes,
      outgoingEdges: fileOutgoingEdges,
      symbols: fileSymbols
    };
  }

  // 4. Calculate node degrees, component reuse metrics & audit findings
  for (const edge of edges) {
    const src = nodesMap.get(edge.source);
    const tgt = nodesMap.get(edge.target);
    if (src) src.metrics.outDegree = (src.metrics.outDegree || 0) + 1;
    if (tgt) {
      tgt.metrics.inDegree = (tgt.metrics.inDegree || 0) + 1;
      if (edge.type === 'renders' || edge.type === 'imports' || edge.type === 'calls') {
        tgt.metrics.reuseCount = (tgt.metrics.reuseCount || 0) + 1;
      }
    }
  }

  // Generate Dual-Axis AI Code Audit findings (Axis 1: Structural | Axis 2: Semantic @arch)
  for (const node of nodesMap.values()) {
    const arch = node.details && node.details.archTag;

    // ── AXIS 1: STRUCTURAL HEALTH (Clean Architecture, Deep Modules & SOLID) ──
    if (node.category === 'class') {
      const members = (node.details && node.details.members) || [];
      const publicFields = members.filter(m => m.kind === 'field' && m.visibility === 'public');
      const encapsulatedFields = members.filter(m => m.kind === 'field' && (m.visibility === 'private' || m.visibility === 'protected'));
      const methods = members.filter(m => m.kind === 'method');
      const isAbstract = node.subType && node.subType.includes('abstract');
      const hasImplements = (node.details && node.details.implements && node.details.implements.length > 0);

      if (publicFields.length >= 3) {
        findings.push({
          axis: 'structural',
          severity: 'warning',
          category: 'Encapsulamento OOP',
          target: node.label,
          file: node.file,
          line: node.line,
          message: `A classe '${node.label}' expõe ${publicFields.length} atributos públicos diretamente. Considere encapsular com private/protected e métodos de domínio.`
        });
      }
      if (node.metrics.outDegree > 8) {
        findings.push({
          axis: 'structural',
          severity: 'warning',
          category: 'Alto Acoplamento',
          target: node.label,
          file: node.file,
          line: node.line,
          message: `A classe '${node.label}' depende de ${node.metrics.outDegree} outros elementos. Avalie aplicar Inversão de Dependência (SOLID) ou dividir responsabilidades.`
        });
      }
      if (!isAbstract && !hasImplements && encapsulatedFields.length === 0 && methods.length <= 1) {
        findings.push({
          axis: 'structural',
          severity: 'info',
          category: 'Deep Modules (Teste de Deleção)',
          target: node.label,
          file: node.file,
          line: node.line,
          message: `A classe '${node.label}' não possui estado encapsulado e tem <= 1 método. Avalie pelo Teste de Deleção (Ousterhout) se é um Módulo Raso desnecessário.`
        });
      }
    }

    if (node.category === 'screen') {
      const directDbQuery = edges.find(e => e.source === node.id && e.type === 'queries');
      if (directDbQuery) {
        findings.push({
          axis: 'structural',
          severity: 'error',
          category: 'Violação de Camada C3',
          target: node.label,
          file: node.file,
          line: node.line,
          message: `A Tela '${node.label}' (Tier 1) consulta o Banco de Dados diretamente (${directDbQuery.label}). Encapsule em um Domain Service (Tier 3).`
        });
      }
    }

    if (node.category === 'component' && node.metrics.reuseCount === 0) {
      findings.push({
        axis: 'structural',
        severity: 'info',
        category: 'Componente UI Sem Uso Detectado',
        target: node.label,
        file: node.file,
        line: node.line,
        message: `O componente '<${node.label} />' foi criado em ${node.file}, mas não está sendo renderizado em nenhuma tela ou componente.`
      });
    }

    // ── AXIS 2: SEMANTIC COMPLIANCE (@arch vs. Actual Code) ──
    if (['class', 'interface', 'screen', 'database'].includes(node.category)) {
      if (!arch) {
        findings.push({
          axis: 'semantic',
          severity: 'info',
          category: 'Cobertura @arch Ausente',
          target: node.label,
          file: node.file,
          line: node.line,
          message: `'${node.label}' (${node.category}) não possui anotação '@arch:*' do repo-builder, exigindo inferência por regex.`
        });
      } else {
        if (node.category === 'interface' && arch.role && !['interface', 'contract'].includes(arch.role)) {
          findings.push({
            axis: 'semantic',
            severity: 'warning',
            category: 'Drift @arch:role vs Código',
            target: node.label,
            file: node.file,
            line: node.line,
            message: `Interface '${node.label}' foi anotada como '@arch:role ${arch.role}', mas o código declara uma interface.`
          });
        }
        if (node.category === 'class' && arch.role === 'interface') {
          findings.push({
            axis: 'semantic',
            severity: 'warning',
            category: 'Drift @arch:role vs Código',
            target: node.label,
            file: node.file,
            line: node.line,
            message: `Classe concreta '${node.label}' foi anotada como '@arch:role interface'. Corrija para 'service' ou 'adapter'.`
          });
        }
        if (node.category === 'database' && arch.role && !['table', 'entity'].includes(arch.role)) {
          findings.push({
            axis: 'semantic',
            severity: 'warning',
            category: 'Drift @arch:role vs Código',
            target: node.label,
            file: node.file,
            line: node.line,
            message: `Tabela '${node.label}' foi anotada como '@arch:role ${arch.role}', mas deveria ser 'table'.`
          });
        }
        if (node.category === 'class' && (arch.role === 'adapter' || /(stripe|sendgrid|openai|aws|gateway)/i.test(node.label)) && !arch.external) {
          findings.push({
            axis: 'semantic',
            severity: 'warning',
            category: 'Sistema Externo Oculto (@arch:external)',
            target: node.label,
            file: node.file,
            line: node.line,
            message: `O adaptador '${node.label}' integra serviço externo, mas não declara '@arch:external' para aparecer automaticamente nos diagramas C1/C2.`
          });
        }
      }
    }
  }

  // Ensure default arc42 chapters are available in the editor if doc/architecture doesn't exist yet
  ensureArc42StarterDocs(markdownDocs, absRoot, nodesMap, edges, lang);

  const nodes = Array.from(nodesMap.values());
  const summary = {
    repoName: path.basename(absRoot),
    repoPath: absRoot,
    lang,
    generatedAt: new Date().toISOString(),
    incremental: {
      cachedFiles: incrementalStats.cachedFiles,
      analyzedFiles: incrementalStats.analyzedFiles,
      tagsMarkedRead: incrementalStats.tagsMarkedRead,
      updatedNodeIds: incrementalStats.updatedNodeIds,
      mode: incrementalStats.cachedFiles > 0 && incrementalStats.analyzedFiles === 0
        ? 'full-cache-hit'
        : incrementalStats.cachedFiles > 0
          ? 'incremental'
          : 'full-scan'
    },
    counts: {
      totalFiles: files.length,
      tables: nodes.filter(n => n.category === 'database').length,
      classes: nodes.filter(n => n.category === 'class' || n.category === 'interface' || n.category === 'enum').length,
      components: nodes.filter(n => n.category === 'component').length,
      screens: nodes.filter(n => n.category === 'screen').length,
      functions: nodes.filter(n => n.category === 'function').length,
      modules: nodes.filter(n => n.category === 'module').length,
      edges: edges.length,
      docs: markdownDocs.length,
      findings: findings.length,
      structuralFindings: findings.filter(f => f.axis === 'structural').length,
      semanticFindings: findings.filter(f => f.axis === 'semantic').length
    }
  };

  return { summary, nodes, edges, markdownDocs, findings, fileIndex: newFileIndex };
}

function parsePrismaSchema(content, file, addNode, addEdge, symbolToNodeId) {
  const modelRegex = /model\s+(\w+)\s*\{([\s\S]*?)\}/g;
  let match;
  const pendingRelations = [];

  while ((match = modelRegex.exec(content)) !== null) {
    const modelName = match[1];
    const body = match[2];
    const line = getLineNumber(content, match.index);
    const nodeId = `db:${modelName}`;

    const columns = [];
    const lines = body.split('\n');
    for (const rawLine of lines) {
      const l = rawLine.trim();
      if (!l || l.startsWith('//') || l.startsWith('@@')) continue;
      const colMatch = /^(\w+)\s+([\w\[\]\?]+)(.*)$/.exec(l);
      if (colMatch) {
        const [, colName, colType, rest] = colMatch;
        const isPk = rest.includes('@id');
        const isFk = rest.includes('@relation') || /Id$/i.test(colName);
        const isUnique = rest.includes('@unique');
        columns.push({
          name: colName,
          type: colType,
          isPk,
          isFk,
          isUnique
        });

        const cleanTargetType = colType.replace(/[\[\]\?]/g, '');
        if (rest.includes('@relation') || /^[A-Z]/.test(cleanTargetType)) {
          const isMany = colType.includes('[]');
          pendingRelations.push({
            fromModel: modelName,
            toModel: cleanTargetType,
            fieldName: colName,
            cardinality: isMany ? '1:N' : 'N:1'
          });
        }
      }
    }

    addNode({
      id: nodeId,
      label: modelName,
      category: 'database',
      subType: 'Prisma Model',
      file: file.relPath,
      line,
      details: { columns, orm: 'Prisma', archTag: parseArchTag(content, match.index) }
    });
    symbolToNodeId.set(modelName, nodeId);
  }

  for (const rel of pendingRelations) {
    const srcId = `db:${rel.fromModel}`;
    const tgtId = `db:${rel.toModel}`;
    if (symbolToNodeId.has(rel.toModel)) {
      addEdge(srcId, tgtId, 'db-relation', `${rel.fieldName} (${rel.cardinality})`);
    }
  }
}

function parseSqlSchema(content, file, addNode, addEdge, symbolToNodeId) {
  const createTableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"'\[]?(\w+)[`"'\]]?\s*\(([\s\S]*?)\);/gi;
  let match;
  const fkRelations = [];

  while ((match = createTableRegex.exec(content)) !== null) {
    const tableName = match[1];
    const body = match[2];
    const line = getLineNumber(content, match.index);
    const nodeId = `db:${tableName}`;
    const columns = [];

    const colLines = body.split(/,\r?\n/);
    for (const raw of colLines) {
      const l = raw.trim();
      if (!l || l.startsWith('--')) continue;

      const fkInline = /FOREIGN\s+KEY\s*\([`"']?(\w+)[`"']?\)\s*REFERENCES\s+[`"']?(\w+)[`"']?\s*\([`"']?(\w+)[`"']?\)/i.exec(l);
      if (fkInline) {
        fkRelations.push({
          fromTable: tableName,
          fromCol: fkInline[1],
          toTable: fkInline[2],
          toCol: fkInline[3]
        });
        continue;
      }

      if (/^(PRIMARY|CONSTRAINT|UNIQUE|INDEX|KEY|CHECK)\b/i.test(l)) continue;

      const colMatch = /^[`"']?(\w+)[`"']?\s+([A-Za-z0-9_()]+)(.*)$/.exec(l);
      if (colMatch) {
        const [, colName, colType, rest] = colMatch;
        const isPk = /PRIMARY\s+KEY/i.test(rest);
        const refMatch = /REFERENCES\s+[`"']?(\w+)[`"']?(?:\s*\([`"']?(\w+)[`"']?\))?/i.exec(rest);
        const isFk = Boolean(refMatch) || /_id$/i.test(colName);
        if (refMatch) {
          fkRelations.push({
            fromTable: tableName,
            fromCol: colName,
            toTable: refMatch[1],
            toCol: refMatch[2] || 'id'
          });
        }
        columns.push({ name: colName, type: colType, isPk, isFk });
      }
    }

    addNode({
      id: nodeId,
      label: tableName,
      category: 'database',
      subType: 'SQL Table',
      file: file.relPath,
      line,
      details: { columns, orm: 'SQL', archTag: parseArchTag(content, match.index) }
    });
    symbolToNodeId.set(tableName, nodeId);
  }

  for (const fk of fkRelations) {
    addEdge(`db:${fk.fromTable}`, `db:${fk.toTable}`, 'db-relation', `FK: ${fk.fromCol} → ${fk.toCol} (N:1)`);
  }
}

function parseCodeORMs(content, file, addNode, addEdge, symbolToNodeId) {
  const drizzleRegex = /(?:export\s+const\s+(\w+)\s*=\s*)?(?:pgTable|mysqlTable|sqliteTable)\s*\(\s*['"`](\w+)['"`]\s*,\s*\{([\s\S]*?)\}\s*\)/g;
  let match;
  while ((match = drizzleRegex.exec(content)) !== null) {
    const varName = match[1] || match[2];
    const tableName = match[2];
    const body = match[3];
    const line = getLineNumber(content, match.index);
    const nodeId = `db:${tableName}`;
    const columns = [];

    const fieldRegex = /(\w+)\s*:\s*(\w+)\s*\([^)]*\)([^\n,]*)/g;
    let fMatch;
    while ((fMatch = fieldRegex.exec(body)) !== null) {
      const [, colName, colType, chain] = fMatch;
      const isPk = chain.includes('primaryKey');
      const refMatch = /\.references\(\s*\(\)\s*=>\s*(\w+)\.(\w+)/.exec(chain);
      const isFk = Boolean(refMatch);
      columns.push({ name: colName, type: colType, isPk, isFk });
      if (refMatch) {
        addEdge(nodeId, `db:${refMatch[1]}`, 'db-relation', `${colName} → ${refMatch[1]}.${refMatch[2]} (N:1)`);
      }
    }

    addNode({
      id: nodeId,
      label: tableName,
      category: 'database',
      subType: 'Drizzle Table',
      file: file.relPath,
      line,
      details: { columns, orm: 'Drizzle', symbol: varName }
    });
    symbolToNodeId.set(varName, nodeId);
    symbolToNodeId.set(tableName, nodeId);
  }

  if (/@Entity\b/.test(content) || /@Table\b/.test(content)) {
    const entityRegex = /@(?:Entity|Table)\s*(?:\(\s*(?:['"`](\w+)['"`]|\{[^}]*name\s*:\s*['"`](\w+)['"`][^}]*\})?\s*\))?[\s\S]{0,120}?class\s+(\w+)/g;
    while ((match = entityRegex.exec(content)) !== null) {
      const tableName = match[1] || match[2] || match[3];
      const className = match[3];
      const line = getLineNumber(content, match.index);
      const nodeId = `db:${className}`;
      addNode({
        id: nodeId,
        label: `${className} (${tableName})`,
        category: 'database',
        subType: 'ORM Entity',
        file: file.relPath,
        line,
        details: { orm: 'TypeORM/JPA', columns: [] }
      });
      symbolToNodeId.set(className, nodeId);
    }
  }
}

function parseClassesAndOOP(content, file, addNode, addEdge, symbolToNodeId) {
  if (file.ext === '.py') {
    const pyClassRegex = /^class\s+(\w+)\s*(?:\(([^)]*)\))?\s*:/gm;
    let match;
    while ((match = pyClassRegex.exec(content)) !== null) {
      const className = match[1];
      const bases = (match[2] || '').split(',').map(s => s.trim()).filter(Boolean);
      const line = getLineNumber(content, match.index);
      const nodeId = `cls:${file.relPath}:${className}`;

      const afterClass = content.slice(match.index, match.index + 3500);
      const members = [];
      const defRegex = /^\s{2,4}def\s+(\w+)\s*\(([^)]*)\)/gm;
      let dMatch;
      while ((dMatch = defRegex.exec(afterClass)) !== null) {
        const mName = dMatch[1];
        const visibility = mName.startsWith('__') && !mName.endsWith('__')
          ? 'private'
          : mName.startsWith('_')
            ? 'protected'
            : 'public';
        members.push({ name: `${mName}()`, kind: 'method', visibility });
      }

      addNode({
        id: nodeId,
        label: className,
        category: 'class',
        subType: 'Python Class',
        file: file.relPath,
        line,
        details: { bases, members, language: 'Python' }
      });
      symbolToNodeId.set(className, nodeId);
    }
    return;
  }

  const classRegex = /(?:export\s+)?(?:default\s+)?(?:public\s+|private\s+|protected\s+|internal\s+)?(abstract\s+class|class|interface|enum)\s+(\w+)(?:<[^>]+>)?(?:\s+extends\s+([\w.,\s<>]+?))?(?:\s+implements\s+([\w.,\s<>]+?))?(?:\s*:\s*([\w.,\s<>]+?))?\s*\{/g;
  let match;
  while ((match = classRegex.exec(content)) !== null) {
    const rawKind = match[1].replace(/\s+/g, ' ');
    const name = match[2];
    const extendsClause = match[3] || '';
    const implementsClause = match[4] || '';
    const csharpColonClause = match[5] || '';
    const line = getLineNumber(content, match.index);

    const category = rawKind.includes('interface')
      ? 'interface'
      : rawKind.includes('enum')
        ? 'enum'
        : 'class';

    const bodySnippet = extractBalancedBraces(content, match.index + match[0].length - 1);
    const members = extractOOPMembers(bodySnippet, file.ext);

    const nodeId = `cls:${file.relPath}:${name}`;
    addNode({
      id: nodeId,
      label: name,
      category,
      subType: rawKind,
      file: file.relPath,
      line,
      details: {
        extends: parseTypeList(extendsClause),
        implements: parseTypeList(implementsClause),
        csharpBases: parseTypeList(csharpColonClause),
        members,
        archTag: parseArchTag(content, match.index),
        encapsulationSummary: {
          public: members.filter(m => m.visibility === 'public').length,
          protected: members.filter(m => m.visibility === 'protected').length,
          private: members.filter(m => m.visibility === 'private').length
        }
      }
    });
    if (!symbolToNodeId.has(name)) {
      symbolToNodeId.set(name, nodeId);
    }
  }
}

function extractBalancedBraces(content, openBraceIdx) {
  let depth = 0;
  const maxLen = Math.min(content.length, openBraceIdx + 6000);
  for (let i = openBraceIdx; i < maxLen; i++) {
    if (content[i] === '{') depth++;
    else if (content[i] === '}') {
      depth--;
      if (depth === 0) return content.slice(openBraceIdx + 1, i);
    }
  }
  return content.slice(openBraceIdx + 1, maxLen);
}

function parseTypeList(clause) {
  if (!clause) return [];
  return clause
    .replace(/<[^>]+>/g, '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
}

function extractOOPMembers(body, ext) {
  const members = [];
  const lines = body.split('\n');
  for (const raw of lines) {
    const l = raw.trim();
    if (!l || l.startsWith('//') || l.startsWith('/*') || l.startsWith('*')) continue;

    const methodMatch = /^(?:(public|private|protected|internal|readonly|static|async)\s+)*(?:(public|private|protected)\s+)?(?:async\s+|static\s+|readonly\s+|override\s+|virtual\s+)*(\w+)\s*\(([^)]*)\)\s*(?::\s*([\w<>[\]|?]+))?/.exec(l);
    if (methodMatch && !['if', 'for', 'while', 'switch', 'catch', 'return', 'super'].includes(methodMatch[3])) {
      const vis = methodMatch[2] || (['public', 'private', 'protected'].includes(methodMatch[1]) ? methodMatch[1] : 'public');
      const name = methodMatch[3];
      const returnType = methodMatch[5] || '';
      members.push({
        name: `${name}()${returnType ? ': ' + returnType : ''}`,
        rawName: name,
        kind: 'method',
        visibility: vis,
        type: returnType
      });
      continue;
    }

    const fieldMatch = /^(public|private|protected|readonly)\s+(?:readonly\s+)?(#?\w+)\s*[?:]?\s*:\s*([\w<>[\]|?]+)/.exec(l) ||
      /^(public|private|protected)\s+(?:static\s+|final\s+|readonly\s+)*([\w<>[\]]+)\s+(\w+)\s*[;=]/.exec(l);
    if (fieldMatch) {
      const isJavaCSharp = !l.includes(':') || l.indexOf(' ') < l.indexOf(':');
      const vis = fieldMatch[1] === 'readonly' ? 'public' : fieldMatch[1];
      const name = isJavaCSharp ? fieldMatch[3] : fieldMatch[2];
      const type = isJavaCSharp ? fieldMatch[2] : fieldMatch[3];
      members.push({
        name: `${name}: ${type}`,
        rawName: name,
        kind: 'field',
        visibility: name.startsWith('#') ? 'private' : vis,
        type
      });
    }
  }
  return members.slice(0, 30);
}

function parseFunctionsAndUI(content, file, isScreen, isComponentDir, addNode, addEdge, symbolToNodeId, moduleNodeId) {
  const isJSXFile = file.ext === '.tsx' || file.ext === '.jsx' || /<[A-Z]\w+/.test(content);

  const fnRegex = /(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)|(?:export\s+)?const\s+(\w+)\s*(?::\s*[\w.<>[\]]+\s*)?=\s*(?:React\.memo\(|forwardRef\()?\s*(?:async\s*)?\(([^)]*)\)\s*(?::\s*[\w.<>[\]]+\s*)?=>/g;
  let match;
  let foundAnyInFile = false;

  while ((match = fnRegex.exec(content)) !== null) {
    const fnName = match[1] || match[3];
    if (!fnName) continue;
    const isPascalCase = /^[A-Z]/.test(fnName);
    const line = getLineNumber(content, match.index);

    const archTag = parseArchTag(content, match.index);
    const taggedScreen = archTag && archTag.role === 'screen';
    const taggedComp = archTag && (archTag.role === 'component' || archTag.role === 'ui-widget');

    if (taggedScreen || taggedComp || (isPascalCase && (isJSXFile || isScreen || isComponentDir))) {
      const category = taggedScreen ? 'screen' : taggedComp ? 'component' : (isScreen ? 'screen' : 'component');
      const nodeId = `${category}:${file.relPath}:${fnName}`;
      addNode({
        id: nodeId,
        label: fnName,
        category,
        subType: category === 'screen' ? 'Tela / Página UI' : 'Componente Reutilizável UI',
        file: file.relPath,
        line,
        details: { propsRaw: (match[2] || match[4] || '').trim(), archTag }
      });
      symbolToNodeId.set(fnName, nodeId);
      foundAnyInFile = true;
    } else if (match[0].startsWith('export') || !isJSXFile || archTag) {
      const nodeId = `fn:${file.relPath}:${fnName}`;
      addNode({
        id: nodeId,
        label: `${fnName}()`,
        category: 'function',
        subType: 'Função Exportada',
        file: file.relPath,
        line,
        details: { params: (match[2] || match[4] || '').trim(), archTag }
      });
      symbolToNodeId.set(fnName, nodeId);
      foundAnyInFile = true;
    }
  }

  if (!foundAnyInFile) {
    addNode({
      id: moduleNodeId,
      label: file.name,
      category: isScreen ? 'screen' : isComponentDir ? 'component' : 'module',
      subType: 'Módulo / Arquivo',
      file: file.relPath,
      line: 1,
      details: {}
    });
  }
}

function resolveRelationships(content, file, codeFiles, nodesMap, addNode, addEdge, symbolToNodeId, fileToModuleNodeId) {
  const fileNodes = Array.from(nodesMap.values()).filter(n => n.file === file.relPath);
  const primaryNode = fileNodes.find(n => ['screen', 'component', 'class'].includes(n.category)) ||
    fileNodes[0] ||
    addNode({
      id: `mod:${file.relPath}`,
      label: file.name,
      category: 'module',
      subType: 'Módulo',
      file: file.relPath,
      line: 1,
      details: {}
    });

  for (const node of fileNodes) {
    if (node.category === 'class' || node.category === 'interface') {
      const extList = [
        ...(node.details.extends || []),
        ...(node.details.bases || []),
        ...(node.details.csharpBases || [])
      ];
      for (const baseName of extList) {
        const targetId = symbolToNodeId.get(baseName);
        if (targetId) {
          addEdge(node.id, targetId, 'extends', 'extends / herda');
        }
      }
      for (const ifaceName of (node.details.implements || [])) {
        const targetId = symbolToNodeId.get(ifaceName);
        if (targetId) {
          addEdge(node.id, targetId, 'implements', 'implements');
        }
      }
      for (const member of (node.details.members || [])) {
        if (member.type) {
          const cleanType = member.type.replace(/[\[\]<>?]/g, '');
          const targetId = symbolToNodeId.get(cleanType);
          if (targetId && targetId !== node.id) {
            addEdge(node.id, targetId, 'composes', `compõe (${member.rawName || member.name})`);
          }
        }
      }
    }
  }

  const importRegex = /import\s+([\s\S]*?)\s+from\s+['"`]([^'"`]+)['"`]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    const specifiers = match[1];

    const names = specifiers
      .replace(/[{}]/g, ' ')
      .replace(/\*\s+as\s+/g, '')
      .split(',')
      .map(s => s.trim().split(/\s+as\s+/)[0].trim())
      .filter(Boolean);

    for (const sym of names) {
      const targetId = symbolToNodeId.get(sym);
      if (targetId) {
        const targetNode = nodesMap.get(targetId);
        if (targetNode && targetNode.category === 'function') {
          addEdge(primaryNode.id, targetId, 'imports', `importa ${sym}()`);
        } else if (targetNode && targetNode.category !== 'component') {
          addEdge(primaryNode.id, targetId, 'imports', `importa ${sym}`);
        }
      }
    }
  }

  if (file.ext === '.tsx' || file.ext === '.jsx' || /<[A-Z]\w+/.test(content)) {
    const jsxRegex = /<([A-Z]\w+)\b/g;
    const renderCounts = new Map();
    while ((match = jsxRegex.exec(content)) !== null) {
      const compName = match[1];
      renderCounts.set(compName, (renderCounts.get(compName) || 0) + 1);
    }
    for (const [compName, count] of renderCounts.entries()) {
      const targetId = symbolToNodeId.get(compName);
      if (targetId && targetId !== primaryNode.id) {
        const targetNode = nodesMap.get(targetId);
        if (targetNode && (targetNode.category === 'component' || targetNode.category === 'screen')) {
          addEdge(primaryNode.id, targetId, 'renders', `usa <${compName}/> (${count}x)`, { count });
        }
      }
    }
  }

  const prismaCallRegex = /\bprisma\.(\w+)\.(findMany|findUnique|findFirst|create|update|delete|upsert|count)/g;
  while ((match = prismaCallRegex.exec(content)) !== null) {
    const modelLower = match[1].toLowerCase();
    const op = match[2];
    for (const [sym, id] of symbolToNodeId.entries()) {
      if (id.startsWith('db:') && sym.toLowerCase() === modelLower) {
        addEdge(primaryNode.id, id, 'queries', `prisma.${match[1]}.${op}()`);
      }
    }
  }
}

function ensureArc42StarterDocs(markdownDocs, absRoot, nodesMap, edges, lang = 'en') {
  const hasArc42 = markdownDocs.some(d => d.category === 'arc42');
  if (hasArc42) return;

  const isPt = I18n.normalizeLang(lang) === 'pt-BR';
  const repoName = path.basename(absRoot);
  const nodes = Array.from(nodesMap.values());
  const dbNodes = nodes.filter(n => n.category === 'database');
  const classNodes = nodes.filter(n => n.category === 'class' || n.category === 'interface');
  const screenNodes = nodes.filter(n => n.category === 'screen');
  const compNodes = nodes.filter(n => n.category === 'component');

  const mermaidLines = [
    'flowchart TB',
    '  classDef blue fill:#1e40af,stroke:#93c5fd,color:#ffffff;',
    '  classDef green fill:#065f46,stroke:#6ee7b7,color:#ffffff;',
    '  classDef white fill:#f8fafc,stroke:#64748b,color:#0f172a;'
  ];

  screenNodes.slice(0, 6).forEach((s, i) => {
    mermaidLines.push(`  S${i}["${isPt ? 'Tela' : 'Screen'}: ${s.label}"]:::blue`);
  });
  compNodes.slice(0, 8).forEach((c, i) => {
    mermaidLines.push(`  C${i}["UI: ${c.label}"]:::blue`);
  });
  classNodes.slice(0, 8).forEach((c, i) => {
    mermaidLines.push(`  CLS${i}["${isPt ? 'Classe' : 'Class'}: ${c.label}"]:::green`);
  });
  dbNodes.slice(0, 6).forEach((d, i) => {
    mermaidLines.push(`  DB${i}[("${isPt ? 'Tabela' : 'Table'}: ${d.label}")]:::white`);
  });

  const starterChapters = isPt
    ? [
        {
          id: 'doc:doc/architecture/01_introduction_and_goals.md',
          title: '01 - Introdução e Objetivos (arc42)',
          path: 'doc/architecture/01_introduction_and_goals.md',
          category: 'arc42',
          content: `<!-- arc42:generated -->
# 1. Introdução e Objetivos — ${repoName}

## 1.1 Visão Geral de Requisitos
Este documento descreve a arquitetura do repositório **${repoName}**, extraída e auditada via \`repo-visualizer\` em conjunto com o padrão **arc42**.

- **Tabelas / Entidades de Dados mapeadas:** ${dbNodes.length}
- **Classes / Interfaces OOP mapeadas:** ${classNodes.length}
- **Telas / Páginas mapeadas:** ${screenNodes.length}
- **Componentes UI reutilizáveis:** ${compNodes.length}

## 1.2 Metas de Qualidade
| Prioridade | Meta de Qualidade | Cenário / Motivação |
| :--- | :--- | :--- |
| 1 | **Auditabilidade do Código IA** | Rastreamento visual de classes, banco e componentes |
| 2 | **Reuso e Modularidade** | Evitar duplicação de componentes UI e serviços |
| 3 | **Encapsulamento e Coesão** | Controle explícito de visibilidade (\`public\` / \`private\` / \`protected\`) |

## 1.3 Stakeholders
- \`TODO:\` Preencher responsáveis técnicos e de negócio do projeto.
<!-- /arc42:generated -->`
        },
        {
          id: 'doc:doc/architecture/05_building_block_view.md',
          title: '05 - Visão de Blocos de Construção (arc42)',
          path: 'doc/architecture/05_building_block_view.md',
          category: 'arc42',
          content: `<!-- arc42:generated -->
# 5. Visão de Blocos de Construção (Building Block View)

## 5.1 Diagrama Geral de Componentes Extraídos

\`\`\`mermaid
${mermaidLines.join('\n')}
\`\`\`

## 5.2 Inventário de Módulos e Classes
${classNodes.map(c => `- **${c.label}** (\`${c.file}:${c.line}\`) — Tipo: \`${c.subType}\``).join('\n') || '- Nenhuma classe detectada ainda.'}

## 5.3 Inventário de Tabelas do Banco de Dados
${dbNodes.map(d => `- **${d.label}** (\`${d.file}:${d.line}\`) — ORM/Fonte: \`${d.subType}\``).join('\n') || '- Nenhuma tabela detectada ainda.'}
<!-- /arc42:generated -->`
        },
        {
          id: 'doc:doc/architecture/12_glossary.md',
          title: '12 - Glossário de Domínio (arc42)',
          path: 'doc/architecture/12_glossary.md',
          category: 'arc42',
          content: `<!-- arc42:generated -->
# 12. Glossário

| Termo / Entidade | Tipo | Origem no Código | Descrição |
| :--- | :--- | :--- | :--- |
${[...dbNodes, ...classNodes, ...compNodes].slice(0, 20).map(n => `| **${n.label}** | ${n.category} | \`${n.file}\` | \`TODO:\` Descrever papel no domínio |`).join('\n')}
<!-- /arc42:generated -->`
        }
      ]
    : [
        {
          id: 'doc:doc/architecture/01_introduction_and_goals.md',
          title: '01 - Introduction and Goals (arc42)',
          path: 'doc/architecture/01_introduction_and_goals.md',
          category: 'arc42',
          content: `<!-- arc42:generated -->
# 1. Introduction and Goals — ${repoName}

## 1.1 Requirements Overview
This document describes the architecture of **${repoName}**, extracted and audited via \`repo-visualizer\` following the **arc42** standard.

- **Database Tables / Entities mapped:** ${dbNodes.length}
- **OOP Classes / Interfaces mapped:** ${classNodes.length}
- **Screens / Pages mapped:** ${screenNodes.length}
- **Reusable UI Components:** ${compNodes.length}

## 1.2 Quality Goals
| Priority | Quality Goal | Scenario / Motivation |
| :--- | :--- | :--- |
| 1 | **AI Code Auditability** | Visual traceability across classes, database, and UI components |
| 2 | **Reuse & Modularity** | Prevent duplicate UI components and domain logic |
| 3 | **Encapsulation & Cohesion** | Explicit visibility control (\`public\` / \`private\` / \`protected\`) |

## 1.3 Stakeholders
- \`TODO:\` List technical and business stakeholders for this system.
<!-- /arc42:generated -->`
        },
        {
          id: 'doc:doc/architecture/05_building_block_view.md',
          title: '05 - Building Block View (arc42)',
          path: 'doc/architecture/05_building_block_view.md',
          category: 'arc42',
          content: `<!-- arc42:generated -->
# 5. Building Block View

## 5.1 Extracted Component Overview Diagram

\`\`\`mermaid
${mermaidLines.join('\n')}
\`\`\`

## 5.2 Modules and Classes Inventory
${classNodes.map(c => `- **${c.label}** (\`${c.file}:${c.line}\`) — Type: \`${c.subType}\``).join('\n') || '- No classes detected yet.'}

## 5.3 Database Tables Inventory
${dbNodes.map(d => `- **${d.label}** (\`${d.file}:${d.line}\`) — ORM/Source: \`${d.subType}\``).join('\n') || '- No database tables detected yet.'}
<!-- /arc42:generated -->`
        },
        {
          id: 'doc:doc/architecture/12_glossary.md',
          title: '12 - Domain Glossary (arc42)',
          path: 'doc/architecture/12_glossary.md',
          category: 'arc42',
          content: `<!-- arc42:generated -->
# 12. Glossary

| Term / Entity | Type | Source File | Description |
| :--- | :--- | :--- | :--- |
${[...dbNodes, ...classNodes, ...compNodes].slice(0, 20).map(n => `| **${n.label}** | ${n.category} | \`${n.file}\` | \`TODO:\` Describe domain responsibility |`).join('\n')}
<!-- /arc42:generated -->`
        }
      ];

  markdownDocs.unshift(...starterChapters);
}

function writeVisualizerOutput(absRepo, data) {
  const outDir = path.join(absRepo, '.arch-visualizer');
  fs.mkdirSync(outDir, { recursive: true });

  const refactorManifest = RefactorPromptBuilder.buildRefactorManifest(data);
  refactorManifest.lang = (data.summary && data.summary.lang) || 'en';

  const jsonPath = path.join(outDir, 'arch-data.json');
  fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2), 'utf8');

  const manifestPath = path.join(outDir, 'refactor-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(refactorManifest, null, 2), 'utf8');

  const browserPayload = {
    summary: data.summary,
    nodes: data.nodes,
    edges: data.edges,
    markdownDocs: data.markdownDocs,
    findings: data.findings,
    refactorManifest
  };
  const jsDataPath = path.join(outDir, 'arch-data.js');
  fs.writeFileSync(jsDataPath, `window.__ARCH_DATA__ = ${JSON.stringify(browserPayload, null, 2)};\n`, 'utf8');

  const resDir = path.join(__dirname, '..', 'resources');
  const assetFiles = [
    { src: 'dashboard-template.html', dest: 'arch-dashboard.html' },
    { src: 'styles.css', dest: 'styles.css' },
    { src: 'i18n.js', dest: 'i18n.js' },
    { src: 'svg-engine.js', dest: 'svg-engine.js' },
    { src: 'c4-engine.js', dest: 'c4-engine.js' },
    { src: 'browser-scanner.js', dest: 'browser-scanner.js' },
    { src: 'refactor-prompt-builder.js', dest: 'refactor-prompt-builder.js' },
    { src: 'app.js', dest: 'app.js' }
  ];

  for (const asset of assetFiles) {
    const srcPath = path.join(resDir, asset.src);
    const destPath = path.join(outDir, asset.dest);
    if (fs.existsSync(srcPath)) {
      fs.copyFileSync(srcPath, destPath);
    }
  }

  console.log(`[repo-visualizer] Dashboard modular gerado em: ${path.join(outDir, 'arch-dashboard.html')}`);
  console.log(`[repo-visualizer] Manifesto de Refatoração (standalone) gerado em: ${manifestPath}`);
}

function main() {
  const args = process.argv.slice(2);
  const flags = new Set(args.filter(a => a.startsWith('--')));
  let lang = 'en';
  let targetRepo = process.cwd();
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--lang' && args[i + 1]) {
      lang = I18n.normalizeLang(args[++i]);
    } else if (a.startsWith('--lang=')) {
      lang = I18n.normalizeLang(a.slice('--lang='.length));
    } else if (!a.startsWith('--')) {
      targetRepo = a;
    }
  }
  const absRepo = path.resolve(targetRepo);

  if (!fs.existsSync(absRepo)) {
    console.error(`[repo-visualizer] Directory not found: ${absRepo}`);
    process.exit(1);
  }

  const options = {
    markRead: !flags.has('--no-mark-read'),
    forceFullScan: flags.has('--force'),
    lang
  };

  console.log(`[repo-visualizer] Analyzing repository (${lang}): ${absRepo} ...`);
  const data = analyzeRepository(absRepo, options);
  writeVisualizerOutput(absRepo, data);

  const inc = data.summary.incremental;
  if (inc) {
    console.log(`⚡ [Incremental] Modo: ${inc.mode} | Cache Hit (read): ${inc.cachedFiles} arq(s) | Analisados: ${inc.analyzedFiles} arq(s) | Tags marcadas como read: ${inc.tagsMarkedRead}`);
  }
  console.log(`[repo-visualizer] Resumo da extração:`, JSON.stringify(data.summary.counts, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { analyzeRepository, writeVisualizerOutput };
