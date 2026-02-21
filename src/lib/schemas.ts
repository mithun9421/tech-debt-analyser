import { z } from "zod/v4";

export const scanRequestSchema = z.object({
  repoUrl: z
    .string()
    .url()
    .regex(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(\.git)?$/, "Must be a valid GitHub repository URL")
    .optional(),
  zipUpload: z.boolean().optional(),
  scanDepth: z.enum(["quick", "full"]).default("quick"),
  model: z.enum(["qwen2.5-coder", "mistral", "codellama"]).default("qwen2.5-coder"),
  customRules: z.record(z.string(), z.unknown()).optional(),
});

export const scanResultSchema = z.object({
  debtScore: z.number().min(0).max(100),
  summary: z.string(),
  issues: z.array(
    z.object({
      file: z.string(),
      type: z.enum(["duplication", "code-smell", "complexity", "security", "outdated-deps"]),
      severity: z.enum(["low", "medium", "high", "critical"]),
      ruleId: z.string().optional(),
      ruleName: z.string().optional(),
      startLine: z.number().optional(),
      endLine: z.number().optional(),
      lines: z.number(),
      codeSnippet: z.string().optional(),
      fix: z.string(),
      fixedSnippet: z.string().optional(),
      confidence: z.number().min(0).max(1),
      description: z.string().optional(),
      effort: z.string().optional(),
      tags: z.array(z.string()).optional(),
    })
  ),
  metrics: z.object({
    files: z.number(),
    loc: z.number(),
    dupePct: z.number(),
    languages: z.record(z.string(), z.number()).optional(),
    avgFileSize: z.number().optional(),
    maxFileSize: z.number().optional(),
    maxFileName: z.string().optional(),
  }),
});

export type ScanRequest = z.infer<typeof scanRequestSchema>;
