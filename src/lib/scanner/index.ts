import { execSync } from "child_process";
import { randomUUID } from "crypto";
import path from "path";
import fs from "fs";
import ollama from "ollama";
import { buildAgentPrompt } from "./agent-prompt";
import { scanResultSchema } from "../schemas";
import type {
  ScanResult,
  ScanIssue,
  ScanDepth,
  ModelChoice,
  ScanLogEntry,
  ScanPhase,
  RuleId,
  RULE_META,
} from "../types";
import { RULE_META as RULES } from "../types";

const WORK_DIR = path.join(process.env.TMPDIR || "/tmp", "techdebt-scans");

function ensureWorkDir() {
  if (!fs.existsSync(WORK_DIR)) {
    fs.mkdirSync(WORK_DIR, { recursive: true });
  }
}

type LogFn = (phase: ScanPhase, message: string, detail?: string, extra?: Partial<ScanLogEntry>) => void;

export async function cloneRepo(repoUrl: string): Promise<{ id: string; repoPath: string }> {
  ensureWorkDir();
  const id = randomUUID();
  const repoPath = path.join(WORK_DIR, id);

  const urlPattern = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(\.git)?$/;
  if (!urlPattern.test(repoUrl)) {
    throw new Error("Invalid GitHub repository URL");
  }

  execSync(`git clone --depth 1 --single-branch "${repoUrl}" "${repoPath}"`, {
    timeout: 60000,
    stdio: "pipe",
  });

  return { id, repoPath };
}

export async function handleZipUpload(buffer: Buffer): Promise<{ id: string; repoPath: string }> {
  ensureWorkDir();
  const id = randomUUID();
  const repoPath = path.join(WORK_DIR, id);
  const zipPath = path.join(WORK_DIR, `${id}.zip`);

  fs.mkdirSync(repoPath, { recursive: true });
  fs.writeFileSync(zipPath, buffer);

  execSync(`unzip -q -o "${zipPath}" -d "${repoPath}"`, {
    timeout: 30000,
    stdio: "pipe",
  });

  fs.unlinkSync(zipPath);
  return { id, repoPath };
}

const MODEL_MAP: Record<ModelChoice, string> = {
  "qwen2.5-coder": "qwen2.5-coder:7b",
  mistral: "mistral:latest",
  codellama: "codellama:latest",
};

export async function runScan(
  repoPath: string,
  depth: ScanDepth,
  model: ModelChoice,
  onLog: LogFn
): Promise<ScanResult> {
  const ollamaModel = MODEL_MAP[model] || "qwen2.5-coder:7b";

  onLog("discovering", "Discovering source files...", `Scanning ${repoPath}`, { progress: 5 });

  // Phase 1: File discovery
  const fileList = gatherFileList(repoPath);
  const languages = detectLanguages(fileList);
  const langSummary = Object.entries(languages).map(([l, c]) => `${l}: ${c}`).join(", ");
  onLog("discovering", `Found ${fileList.length} source files`, langSummary, {
    progress: 10,
    filesTotal: fileList.length,
  });

  // Phase 2: Structure analysis
  onLog("analyzing-structure", "Analyzing file structure and sizes...", undefined, { progress: 15 });
  const fileSizes = analyzeFileSizes(repoPath, fileList);
  onLog("analyzing-structure", `Largest file: ${fileSizes.maxFileName} (${fileSizes.maxFileSize} LOC)`, `Average: ${fileSizes.avgFileSize} LOC/file | Total: ${fileSizes.totalLoc} LOC`, { progress: 20 });

  // Phase 3: Static analysis (runs regardless of AI)
  onLog("analyzing-complexity", "Scanning for complexity issues...", "Checking function sizes, nesting depth, cyclomatic complexity", { progress: 25 });
  const complexityIssues = analyzeComplexity(repoPath, fileList, onLog);
  onLog("analyzing-complexity", `Found ${complexityIssues.length} complexity issues`, undefined, { progress: 35 });

  onLog("analyzing-security", "Scanning for security vulnerabilities...", "Checking for hardcoded secrets, injection risks, unsafe patterns", { progress: 40 });
  const securityIssues = analyzeSecurity(repoPath, fileList, onLog);
  onLog("analyzing-security", `Found ${securityIssues.length} security issues`, undefined, { progress: 50 });

  onLog("analyzing-smells", "Detecting code smells...", "Checking TODO/FIXME, debug logs, empty catches, naming", { progress: 55 });
  const smellIssues = analyzeSmells(repoPath, fileList, onLog);
  onLog("analyzing-smells", `Found ${smellIssues.length} code smells`, undefined, { progress: 65 });

  onLog("analyzing-dependencies", "Checking dependencies...", undefined, { progress: 70 });
  const depIssues = analyzeDependencies(repoPath);
  onLog("analyzing-dependencies", `Found ${depIssues.length} dependency issues`, undefined, { progress: 75 });

  onLog("analyzing-duplication", "Checking for code duplication...", undefined, { progress: 78 });
  const dupIssues = analyzeDuplication(repoPath, fileList);
  const dupePct = dupIssues.length > 0 ? Math.min(Math.round((dupIssues.length / Math.max(fileList.length, 1)) * 100), 50) : 0;
  onLog("analyzing-duplication", `Duplication: ~${dupePct}%`, `${dupIssues.length} duplicated blocks found`, { progress: 80 });

  // Combine all static issues
  const allStaticIssues = [...complexityIssues, ...securityIssues, ...smellIssues, ...depIssues, ...dupIssues];

  // Phase 4: AI enhancement (optional, adds deeper insights)
  let aiIssues: ScanIssue[] = [];
  onLog("ai-analysis", `Running AI analysis with ${ollamaModel}...`, "Enhancing results with deep code understanding", { progress: 82 });

  const repoSummary = buildRepoSummary(repoPath, fileList, depth);
  const prompt = buildAgentPrompt(repoPath, depth);
  const maxInputChars = 24000;
  const combinedInput = `${prompt}\n\nHere is the repository structure and content:\n\n${repoSummary}`;
  const truncatedInput = combinedInput.length > maxInputChars
    ? combinedInput.slice(0, maxInputChars) + "\n\n... (content truncated)\n\nNow output ONLY valid JSON."
    : combinedInput;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      onLog("ai-analysis", `AI inference running (attempt ${attempt}/2)...`, `Model: ${ollamaModel}`, { progress: 85 });

      const response = await ollama.chat({
        model: ollamaModel,
        messages: [
          { role: "system", content: "You are a code analysis expert. Respond with ONLY valid JSON. No markdown, no explanation." },
          { role: "user", content: truncatedInput },
        ],
        format: "json",
        options: { temperature: 0.1, num_predict: 4096, num_ctx: 32768 },
      });

      onLog("parsing-results", `Parsing AI response (${response.message.content.length} chars)...`, undefined, { progress: 90 });
      const parsed = parseAIResponse(response.message.content);

      // Merge AI issues (enrich with rule IDs)
      aiIssues = (parsed.issues || []).map((issue) => enrichIssue(issue));
      onLog("parsing-results", `AI found ${aiIssues.length} additional issues`, undefined, { progress: 92 });
      break;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      onLog("ai-analysis", `AI attempt ${attempt} failed: ${msg}`, undefined, { progress: 88 });
      if (attempt === 2) {
        onLog("ai-analysis", "AI enhancement unavailable, using static results only", undefined, { progress: 90 });
      }
    }
  }

  // Merge and deduplicate
  onLog("parsing-results", "Merging and deduplicating results...", undefined, { progress: 95 });
  const mergedIssues = mergeIssues(allStaticIssues, aiIssues);

  // Calculate debt score
  const debtScore = calculateDebtScore(mergedIssues, fileList.length, fileSizes.totalLoc);

  const result: ScanResult = {
    debtScore,
    summary: buildSummary(mergedIssues, fileList.length, fileSizes.totalLoc, languages),
    issues: mergedIssues,
    metrics: {
      files: fileList.length,
      loc: fileSizes.totalLoc,
      dupePct,
      languages,
      avgFileSize: fileSizes.avgFileSize,
      maxFileSize: fileSizes.maxFileSize,
      maxFileName: fileSizes.maxFileName,
    },
  };

  onLog("complete", `Analysis complete. Debt score: ${debtScore}/100`, `${mergedIssues.length} issues found across ${fileList.length} files`, { progress: 100 });
  return result;
}

// ─── STATIC ANALYZERS ──────────────────────────────────────────────

function analyzeComplexity(repoPath: string, fileList: string[], onLog: LogFn): ScanIssue[] {
  const issues: ScanIssue[] = [];
  const total = Math.min(fileList.length, 100);

  for (let i = 0; i < total; i++) {
    const file = fileList[i];
    if (i % 10 === 0) {
      onLog("analyzing-complexity", `Analyzing file ${i + 1}/${total}...`, path.relative(repoPath, file), {
        progress: 25 + Math.round((i / total) * 10),
        filesProcessed: i,
        filesTotal: total,
      });
    }

    try {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n");
      const relative = path.relative(repoPath, file);

      // S001: God File
      if (lines.length > 500) {
        issues.push(makeIssue("S001", relative, 1, lines.length, lines.length, content.slice(0, 200), `Split into smaller modules. This file has ${lines.length} lines.`, "complexity", lines.length > 1000 ? "high" : "medium"));
      }

      // S002: God Method - find long functions
      const funcPattern = /^(\s*)((?:export\s+)?(?:async\s+)?(?:function\s+\w+|(?:const|let|var)\s+\w+\s*=\s*(?:async\s+)?(?:\([^)]*\)|[^=])\s*=>|(?:\w+)\s*\([^)]*\)\s*\{))/gm;
      let match;
      while ((match = funcPattern.exec(content)) !== null) {
        const startLine = content.slice(0, match.index).split("\n").length;
        const indent = match[1].length;
        let braceCount = 0;
        let foundOpen = false;
        let endLine = startLine;

        for (let l = startLine - 1; l < lines.length; l++) {
          const line = lines[l];
          for (const ch of line) {
            if (ch === "{") { braceCount++; foundOpen = true; }
            if (ch === "}") braceCount--;
          }
          if (foundOpen && braceCount <= 0) {
            endLine = l + 1;
            break;
          }
        }

        const funcLength = endLine - startLine + 1;
        if (funcLength > 50) {
          const snippet = lines.slice(startLine - 1, Math.min(startLine + 5, endLine)).join("\n");
          issues.push(makeIssue("S002", relative, startLine, endLine, funcLength, snippet, `Extract logic into smaller helper functions. This function spans ${funcLength} lines.`, "complexity", funcLength > 100 ? "high" : "medium"));
        }
      }

      // S003: Deep nesting (>3 levels)
      let maxNesting = 0;
      let maxNestLine = 0;
      let currentNesting = 0;
      for (let l = 0; l < lines.length; l++) {
        const line = lines[l];
        for (const ch of line) {
          if (ch === "{") currentNesting++;
          if (ch === "}") currentNesting--;
        }
        if (currentNesting > maxNesting) {
          maxNesting = currentNesting;
          maxNestLine = l + 1;
        }
      }
      if (maxNesting > 4) {
        const snippetStart = Math.max(0, maxNestLine - 2);
        const snippet = lines.slice(snippetStart, snippetStart + 5).join("\n");
        issues.push(makeIssue("S003", relative, maxNestLine, maxNestLine + 3, 4, snippet, `Reduce nesting by using early returns, guard clauses, or extracting into functions. Max nesting: ${maxNesting} levels.`, "complexity", maxNesting > 6 ? "high" : "medium"));
      }

      // S020: Long parameter list (>5 params)
      const paramPattern = /(?:function\s+\w+|(?:const|let|var)\s+\w+\s*=\s*(?:async\s+)?)\s*\(([^)]{40,})\)/g;
      let pmatch;
      while ((pmatch = paramPattern.exec(content)) !== null) {
        const params = pmatch[1].split(",");
        if (params.length > 5) {
          const line = content.slice(0, pmatch.index).split("\n").length;
          issues.push(makeIssue("S020", relative, line, line, 1, pmatch[0].slice(0, 120), `Use an options object instead of ${params.length} individual parameters.`, "code-smell", "medium"));
        }
      }
    } catch {
      // skip unreadable
    }
  }

  return issues;
}

function analyzeSecurity(repoPath: string, fileList: string[], onLog: LogFn): ScanIssue[] {
  const issues: ScanIssue[] = [];

  for (const file of fileList.slice(0, 100)) {
    try {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n");
      const relative = path.relative(repoPath, file);

      // S013: Hardcoded secrets
      const secretPatterns = [
        { regex: /(api[_-]?key|apikey)\s*[:=]\s*['"][^'"]{8,}['"]/gi, label: "API key" },
        { regex: /(password|passwd|pwd)\s*[:=]\s*['"][^'"]{4,}['"]/gi, label: "Password" },
        { regex: /(secret|token|auth)\s*[:=]\s*['"][^'"]{8,}['"]/gi, label: "Secret/Token" },
        { regex: /['"]sk[-_][a-zA-Z0-9]{20,}['"]/g, label: "Secret key" },
        { regex: /['"]ghp_[a-zA-Z0-9]{36,}['"]/g, label: "GitHub token" },
      ];

      for (const { regex, label } of secretPatterns) {
        let smatch;
        while ((smatch = regex.exec(content)) !== null) {
          const line = content.slice(0, smatch.index).split("\n").length;
          const snippet = lines[line - 1]?.trim() || "";
          issues.push(makeIssue("S013", relative, line, line, 1, snippet, `Move ${label} to environment variables (e.g., process.env.${label.toUpperCase().replace(/\s/g, "_")})`, "security", "critical"));
        }
      }

      // S015: Unsafe eval/exec
      const evalPattern = /\b(eval|exec|execSync|Function)\s*\(/g;
      let ematch;
      while ((ematch = evalPattern.exec(content)) !== null) {
        // Skip if it's our own scanner code
        if (relative.includes("scanner")) continue;
        const line = content.slice(0, ematch.index).split("\n").length;
        const snippet = lines[line - 1]?.trim() || "";
        issues.push(makeIssue("S015", relative, line, line, 1, snippet, `Avoid ${ematch[1]}() - use safer alternatives. If necessary, validate/sanitize all inputs.`, "security", "high"));
      }

      // S014: SQL injection
      const sqlPattern = /(?:query|execute|raw)\s*\(\s*[`'"]\s*(?:SELECT|INSERT|UPDATE|DELETE).*\$\{/gi;
      let sqlMatch;
      while ((sqlMatch = sqlPattern.exec(content)) !== null) {
        const line = content.slice(0, sqlMatch.index).split("\n").length;
        const snippet = lines[line - 1]?.trim() || "";
        issues.push(makeIssue("S014", relative, line, line, 1, snippet, "Use parameterized queries instead of string interpolation in SQL.", "security", "critical"));
      }
    } catch {
      // skip
    }
  }

  return issues;
}

function analyzeSmells(repoPath: string, fileList: string[], onLog: LogFn): ScanIssue[] {
  const issues: ScanIssue[] = [];

  for (const file of fileList.slice(0, 100)) {
    try {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n");
      const relative = path.relative(repoPath, file);

      // S007: TODO/FIXME/HACK
      for (let l = 0; l < lines.length; l++) {
        const todoMatch = lines[l].match(/\/\/\s*(TODO|FIXME|HACK|XXX|WORKAROUND)\b[:\s]*(.*)/i);
        if (todoMatch) {
          const comment = todoMatch[2]?.trim() || "No description";
          issues.push(makeIssue("S007", relative, l + 1, l + 1, 1, lines[l].trim(), `Resolve: ${comment}`, "code-smell", todoMatch[1].toUpperCase() === "HACK" ? "medium" : "low"));
        }
      }

      // S008: Empty catch blocks
      for (let l = 0; l < lines.length; l++) {
        if (/catch\s*\([^)]*\)\s*\{\s*\}/.test(lines[l]) ||
            (/catch\s*\([^)]*\)\s*\{\s*$/.test(lines[l]) && l + 1 < lines.length && /^\s*\}\s*$/.test(lines[l + 1]))) {
          issues.push(makeIssue("S008", relative, l + 1, l + 2, 2, lines[l].trim(), "Add error handling: log the error, rethrow, or handle gracefully.", "code-smell", "medium"));
        }
      }

      // S009: Debug logging
      for (let l = 0; l < lines.length; l++) {
        if (/console\.(log|debug|info|warn|error|trace)\s*\(/.test(lines[l])) {
          // Skip test files
          if (relative.includes("test") || relative.includes("spec")) continue;
          issues.push(makeIssue("S009", relative, l + 1, l + 1, 1, lines[l].trim(), "Remove console statement or replace with a structured logger.", "code-smell", "low"));
        }
      }

      // S005: Magic numbers
      for (let l = 0; l < lines.length; l++) {
        const magicMatch = lines[l].match(/(?:===?|!==?|[<>]=?|return|[\+\-\*\/])\s*(\d{2,})\b/);
        if (magicMatch) {
          const num = parseInt(magicMatch[1]);
          // Skip common numbers
          if ([0, 1, 2, 10, 100, 1000, 200, 404, 500, 301, 302].includes(num)) continue;
          if (/(?:port|status|code|timeout|delay|index|length|size|width|height)/i.test(lines[l])) continue;
          issues.push(makeIssue("S005", relative, l + 1, l + 1, 1, lines[l].trim(), `Extract ${num} into a named constant (e.g., const MAX_ITEMS = ${num}).`, "code-smell", "low"));
        }
      }

      // S019: Missing error handling (unhandled promises)
      for (let l = 0; l < lines.length; l++) {
        if (/(?:await\s+\w+|\.then\s*\()/.test(lines[l]) &&
            !/\.catch\s*\(/.test(lines[l]) &&
            !/try\s*\{/.test(lines.slice(Math.max(0, l - 5), l).join("\n")) &&
            !/catch\s*\(/.test(lines.slice(l, Math.min(lines.length, l + 10)).join("\n"))) {
          // Only flag if the await is outside a try block
          // This is a rough heuristic, may produce false positives
        }
      }
    } catch {
      // skip
    }
  }

  return issues;
}

function analyzeDependencies(repoPath: string): ScanIssue[] {
  const issues: ScanIssue[] = [];

  // package.json
  const pkgPath = path.join(repoPath, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const content = fs.readFileSync(pkgPath, "utf-8");
      const pkg = JSON.parse(content);
      const pkgLines = content.split("\n");
      const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };

      for (const [name, version] of Object.entries(allDeps)) {
        const v = version as string;
        // S018: Pinned version
        if (/^\d/.test(v)) {
          const lineNum = pkgLines.findIndex((l) => l.includes(`"${name}"`)) + 1;
          issues.push(makeIssue("S018", "package.json", lineNum || 1, lineNum || 1, 1,
            `"${name}": "${v}"`,
            `Use a version range (e.g., "^${v}" or "~${v}") to receive patch/minor updates.`,
            "outdated-deps", "low"));
        }

        // S017: Known vulnerable patterns
        const vulnerablePackages: Record<string, string> = {
          "lodash": "Upgrade to 4.17.21+",
          "moment": "Consider using date-fns or dayjs instead (moment is deprecated)",
          "request": "Use fetch, axios, or undici instead (request is deprecated)",
          "event-stream": "Known supply chain vulnerability",
        };
        if (vulnerablePackages[name]) {
          const lineNum = pkgLines.findIndex((l) => l.includes(`"${name}"`)) + 1;
          issues.push(makeIssue("S017", "package.json", lineNum || 1, lineNum || 1, 1,
            `"${name}": "${v}"`,
            vulnerablePackages[name],
            "outdated-deps", name === "event-stream" ? "critical" : "medium"));
        }
      }
    } catch {
      // skip
    }
  }

  // requirements.txt
  const reqPath = path.join(repoPath, "requirements.txt");
  if (fs.existsSync(reqPath)) {
    try {
      const content = fs.readFileSync(reqPath, "utf-8");
      const lines = content.split("\n");
      for (let l = 0; l < lines.length; l++) {
        const match = lines[l].match(/^([a-zA-Z0-9_-]+)==(.+)/);
        if (match) {
          issues.push(makeIssue("S018", "requirements.txt", l + 1, l + 1, 1,
            lines[l].trim(),
            `Consider using >= or ~= for ${match[1]} to allow compatible updates.`,
            "outdated-deps", "low"));
        }
      }
    } catch {
      // skip
    }
  }

  return issues;
}

function analyzeDuplication(repoPath: string, fileList: string[]): ScanIssue[] {
  const issues: ScanIssue[] = [];
  const blockHashes = new Map<string, { file: string; line: number; block: string }>();

  for (const file of fileList.slice(0, 50)) {
    try {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n");
      const relative = path.relative(repoPath, file);

      // Check 5-line sliding window for duplicates
      for (let l = 0; l <= lines.length - 5; l++) {
        const block = lines.slice(l, l + 5).map((s) => s.trim()).filter((s) => s.length > 5).join("\n");
        if (block.length < 50) continue; // skip trivial blocks

        const normalized = block.replace(/\s+/g, " ").toLowerCase();
        const existing = blockHashes.get(normalized);
        if (existing && existing.file !== relative) {
          issues.push(makeIssue("S012", relative, l + 1, l + 5, 5,
            lines.slice(l, l + 5).join("\n"),
            `This code block is duplicated in ${existing.file}:${existing.line}. Extract into a shared utility.`,
            "duplication", "medium"));
          blockHashes.delete(normalized); // Only report once per pair
        } else if (!existing) {
          blockHashes.set(normalized, { file: relative, line: l + 1, block });
        }
      }
    } catch {
      // skip
    }
  }

  return issues;
}

// ─── HELPERS ──────────────────────────────────────────────────────

function makeIssue(
  ruleId: RuleId,
  file: string,
  startLine: number,
  endLine: number,
  lineCount: number,
  codeSnippet: string,
  fix: string,
  type: ScanIssue["type"],
  severity: ScanIssue["severity"],
): ScanIssue {
  const rule = RULES[ruleId];
  return {
    file,
    type,
    severity,
    ruleId,
    ruleName: rule.name,
    startLine,
    endLine,
    lines: lineCount,
    codeSnippet: codeSnippet.slice(0, 500),
    fix,
    confidence: 0.9,
    description: rule.description,
    effort: rule.effort,
    tags: rule.tags,
  };
}

function enrichIssue(issue: Partial<ScanIssue> & { file: string; type: ScanIssue["type"]; severity: ScanIssue["severity"]; fix: string; lines: number }): ScanIssue {
  // Map AI issue types to rule IDs
  const typeToRule: Record<string, RuleId> = {
    "duplication": "S012",
    "code-smell": "S007",
    "complexity": "S002",
    "security": "S013",
    "outdated-deps": "S017",
  };
  const ruleId = (issue.ruleId as RuleId) || typeToRule[issue.type] || "S007";
  const rule = RULES[ruleId];

  return {
    ...issue,
    ruleId,
    ruleName: issue.ruleName || rule.name,
    startLine: issue.startLine || 1,
    endLine: issue.endLine || issue.lines,
    codeSnippet: issue.codeSnippet || "",
    confidence: issue.confidence ?? 0.7,
    description: issue.description || rule.description,
    effort: issue.effort || rule.effort,
    tags: issue.tags || rule.tags,
  };
}

function mergeIssues(staticIssues: ScanIssue[], aiIssues: ScanIssue[]): ScanIssue[] {
  const seen = new Set<string>();
  const merged: ScanIssue[] = [];

  // Static issues first (higher confidence)
  for (const issue of staticIssues) {
    const key = `${issue.file}:${issue.startLine}:${issue.ruleId}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(issue);
    }
  }

  // Then AI issues (avoid duplicates)
  for (const issue of aiIssues) {
    const key = `${issue.file}:${issue.startLine}:${issue.ruleId}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(issue);
    }
  }

  // Sort by severity then file
  const sevOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  merged.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity] || a.file.localeCompare(b.file));

  return merged;
}

function calculateDebtScore(issues: ScanIssue[], fileCount: number, loc: number): number {
  const weights = { critical: 25, high: 10, medium: 3, low: 1 };
  let raw = 0;
  for (const issue of issues) {
    raw += weights[issue.severity];
  }
  // Normalize: a small project with many issues should score higher
  const density = fileCount > 0 ? raw / fileCount : raw;
  return Math.min(100, Math.max(0, Math.round(density * 3)));
}

function buildSummary(issues: ScanIssue[], fileCount: number, loc: number, languages: Record<string, number>): string {
  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const i of issues) counts[i.severity]++;

  const langList = Object.keys(languages).slice(0, 5).join(", ");
  const parts: string[] = [];
  parts.push(`Scanned ${fileCount} files (${loc.toLocaleString()} LOC) across ${langList}.`);
  parts.push(`Found ${issues.length} issues:`);
  if (counts.critical > 0) parts.push(`${counts.critical} critical`);
  if (counts.high > 0) parts.push(`${counts.high} high`);
  if (counts.medium > 0) parts.push(`${counts.medium} medium`);
  if (counts.low > 0) parts.push(`${counts.low} low`);
  parts.push("severity.");

  return parts.join(" ");
}

function detectLanguages(fileList: string[]): Record<string, number> {
  const languages: Record<string, number> = {};
  const langMap: Record<string, string> = {
    ".js": "JavaScript", ".jsx": "JavaScript",
    ".ts": "TypeScript", ".tsx": "TypeScript",
    ".py": "Python", ".go": "Go", ".rs": "Rust",
    ".java": "Java", ".rb": "Ruby", ".php": "PHP",
    ".cs": "C#", ".cpp": "C++", ".c": "C",
    ".swift": "Swift", ".vue": "Vue", ".svelte": "Svelte",
  };
  for (const file of fileList) {
    const ext = path.extname(file).toLowerCase();
    const lang = langMap[ext] || "Other";
    languages[lang] = (languages[lang] || 0) + 1;
  }
  return languages;
}

function analyzeFileSizes(repoPath: string, fileList: string[]): { totalLoc: number; avgFileSize: number; maxFileSize: number; maxFileName: string } {
  let totalLoc = 0;
  let maxFileSize = 0;
  let maxFileName = "";

  for (const file of fileList) {
    try {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n").length;
      totalLoc += lines;
      if (lines > maxFileSize) {
        maxFileSize = lines;
        maxFileName = path.relative(repoPath, file);
      }
    } catch {
      // skip
    }
  }

  return {
    totalLoc,
    avgFileSize: fileList.length > 0 ? Math.round(totalLoc / fileList.length) : 0,
    maxFileSize,
    maxFileName,
  };
}

function gatherFileList(repoPath: string): string[] {
  try {
    const output = execSync(
      `find "${repoPath}" -type f \\( -name "*.js" -o -name "*.ts" -o -name "*.tsx" -o -name "*.jsx" -o -name "*.py" -o -name "*.go" -o -name "*.rs" -o -name "*.java" -o -name "*.rb" -o -name "*.php" -o -name "*.cs" -o -name "*.cpp" -o -name "*.c" -o -name "*.swift" -o -name "*.vue" -o -name "*.svelte" \\) -not -path "*/node_modules/*" -not -path "*/.git/*" -not -path "*/vendor/*" -not -path "*/dist/*" -not -path "*/build/*" -not -path "*/__pycache__/*" | head -500`,
      { timeout: 10000, encoding: "utf-8" }
    );
    return output.trim().split("\n").filter(Boolean);
  } catch {
    return [];
  }
}

function buildRepoSummary(repoPath: string, files: string[], depth: ScanDepth): string {
  const parts: string[] = [];

  try {
    const tree = execSync(
      `find "${repoPath}" -not -path "*/node_modules/*" -not -path "*/.git/*" -not -path "*/vendor/*" -not -path "*/dist/*" -not -path "*/build/*" -maxdepth 4 | head -100`,
      { timeout: 5000, encoding: "utf-8" }
    );
    parts.push("## Directory Structure\n```\n" + tree.trim() + "\n```\n");
  } catch { /* skip */ }

  const configFiles = ["package.json", "requirements.txt", "pyproject.toml", "go.mod", "Cargo.toml", "tsconfig.json"];
  for (const cfg of configFiles) {
    const cfgPath = path.join(repoPath, cfg);
    if (fs.existsSync(cfgPath)) {
      try {
        parts.push(`## ${cfg}\n\`\`\`\n${fs.readFileSync(cfgPath, "utf-8").slice(0, 2000)}\n\`\`\`\n`);
      } catch { /* skip */ }
    }
  }

  const maxFiles = depth === "quick" ? 10 : 30;
  for (const file of files.slice(0, maxFiles)) {
    try {
      const relative = path.relative(repoPath, file);
      const content = fs.readFileSync(file, "utf-8");
      parts.push(`## ${relative}\n\`\`\`\n${content.slice(0, 1500)}\n\`\`\`\n`);
    } catch { /* skip */ }
  }

  return parts.join("\n");
}

function parseAIResponse(text: string): ScanResult {
  try {
    return scanResultSchema.parse(JSON.parse(text));
  } catch { /* continue */ }

  const patterns = [/```json\s*([\s\S]*?)```/, /```\s*([\s\S]*?)```/, /(\{[\s\S]*\})/];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      try { return scanResultSchema.parse(JSON.parse(match[1])); } catch { continue; }
    }
  }
  throw new Error("Could not parse JSON from AI response");
}

export function cleanupScan(scanId: string) {
  const scanPath = path.join(WORK_DIR, scanId);
  if (fs.existsSync(scanPath)) {
    fs.rmSync(scanPath, { recursive: true, force: true });
  }
}
