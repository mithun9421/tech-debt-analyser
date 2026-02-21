export type IssueSeverity = "low" | "medium" | "high" | "critical";
export type IssueType =
  | "duplication"
  | "code-smell"
  | "complexity"
  | "security"
  | "outdated-deps";
export type ScanStatus = "pending" | "scanning" | "completed" | "failed";
export type ScanDepth = "quick" | "full";
export type ModelChoice = "qwen2.5-coder" | "mistral" | "codellama";

// SonarQube-style rule identifiers
export type RuleId =
  | "S001" // God file (>500 LOC)
  | "S002" // God method (>50 LOC)
  | "S003" // Deep nesting (>3 levels)
  | "S004" // High cyclomatic complexity
  | "S005" // Magic number
  | "S006" // Magic string
  | "S007" // TODO/FIXME/HACK comment
  | "S008" // Empty catch block
  | "S009" // Console/debug logging
  | "S010" // Unused import
  | "S011" // Inconsistent naming
  | "S012" // Duplicated code block
  | "S013" // Hardcoded secret
  | "S014" // SQL injection risk
  | "S015" // Unsafe eval/exec
  | "S016" // Missing input validation
  | "S017" // Vulnerable dependency
  | "S018" // Pinned dependency version
  | "S019" // Missing error handling
  | "S020"; // Long parameter list

export interface ScanIssue {
  file: string;
  type: IssueType;
  severity: IssueSeverity;
  ruleId?: string;
  ruleName?: string;
  startLine?: number;
  endLine?: number;
  lines: number;
  codeSnippet?: string;
  fix: string;
  fixedSnippet?: string;
  confidence: number;
  description?: string;
  effort?: string; // e.g. "5min", "30min", "2h"
  tags?: string[];
}

export interface ScanMetrics {
  files: number;
  loc: number;
  dupePct: number;
  languages?: Record<string, number>;
  avgFileSize?: number;
  maxFileSize?: number;
  maxFileName?: string;
}

export interface ScanResult {
  debtScore: number;
  summary: string;
  issues: ScanIssue[];
  metrics: ScanMetrics;
}

// Structured scan phases for granular progress
export type ScanPhase =
  | "queued"
  | "cloning"
  | "discovering"
  | "analyzing-structure"
  | "analyzing-dependencies"
  | "analyzing-complexity"
  | "analyzing-security"
  | "analyzing-smells"
  | "analyzing-duplication"
  | "ai-analysis"
  | "parsing-results"
  | "complete"
  | "failed";

export interface ScanLogEntry {
  timestamp: number;
  phase: ScanPhase;
  message: string;
  detail?: string;
  progress?: number; // 0-100
  filesProcessed?: number;
  filesTotal?: number;
}

export interface Scan {
  id: string;
  userId: string;
  repoUrl: string | null;
  repoName: string;
  status: ScanStatus;
  debtScore: number | null;
  result: ScanResult | null;
  logs: ScanLogEntry[];
  scanDepth: ScanDepth;
  model: ModelChoice;
  createdAt: Date;
  updatedAt: Date;
}

export interface ScanConfig {
  depth: ScanDepth;
  model: ModelChoice;
  customRules?: Record<string, unknown>;
}

// Rule metadata
export const RULE_META: Record<RuleId, { name: string; description: string; effort: string; tags: string[] }> = {
  S001: { name: "God File", description: "File exceeds recommended size limit", effort: "2h", tags: ["complexity", "maintainability"] },
  S002: { name: "God Method", description: "Function/method is too long and should be decomposed", effort: "1h", tags: ["complexity", "readability"] },
  S003: { name: "Deep Nesting", description: "Code has deeply nested conditionals reducing readability", effort: "30min", tags: ["complexity", "readability"] },
  S004: { name: "High Cyclomatic Complexity", description: "Function has too many decision paths", effort: "1h", tags: ["complexity", "testability"] },
  S005: { name: "Magic Number", description: "Hardcoded numeric value should be a named constant", effort: "5min", tags: ["code-smell", "maintainability"] },
  S006: { name: "Magic String", description: "Hardcoded string value should be a named constant", effort: "5min", tags: ["code-smell", "maintainability"] },
  S007: { name: "TODO/FIXME Comment", description: "Unresolved technical debt marker in code", effort: "15min", tags: ["code-smell", "debt-marker"] },
  S008: { name: "Empty Catch Block", description: "Exception is silently swallowed without handling", effort: "10min", tags: ["code-smell", "reliability"] },
  S009: { name: "Debug Logging", description: "Console/debug statements left in production code", effort: "5min", tags: ["code-smell", "cleanup"] },
  S010: { name: "Unused Import", description: "Import is declared but never used", effort: "2min", tags: ["code-smell", "cleanup"] },
  S011: { name: "Inconsistent Naming", description: "Variable/function naming doesn't follow conventions", effort: "10min", tags: ["code-smell", "readability"] },
  S012: { name: "Duplicated Code", description: "Similar or identical code blocks should be refactored", effort: "30min", tags: ["duplication", "maintainability"] },
  S013: { name: "Hardcoded Secret", description: "Sensitive credential found in source code", effort: "15min", tags: ["security", "critical"] },
  S014: { name: "SQL Injection Risk", description: "String concatenation in SQL query is vulnerable", effort: "30min", tags: ["security", "vulnerability"] },
  S015: { name: "Unsafe Eval/Exec", description: "Dynamic code execution is a security risk", effort: "30min", tags: ["security", "vulnerability"] },
  S016: { name: "Missing Input Validation", description: "User input is not validated before use", effort: "20min", tags: ["security", "reliability"] },
  S017: { name: "Vulnerable Dependency", description: "Package has known security vulnerabilities", effort: "15min", tags: ["security", "outdated-deps"] },
  S018: { name: "Pinned Dependency", description: "Dependency version is pinned and may be outdated", effort: "10min", tags: ["outdated-deps", "maintenance"] },
  S019: { name: "Missing Error Handling", description: "Promise or async operation lacks error handling", effort: "10min", tags: ["code-smell", "reliability"] },
  S020: { name: "Long Parameter List", description: "Function has too many parameters", effort: "20min", tags: ["code-smell", "readability"] },
};
