import {
  pgTable,
  text,
  timestamp,
  integer,
  jsonb,
  varchar,
} from "drizzle-orm/pg-core";
import type { ScanLogEntry } from "@/lib/types";

export const scans = pgTable("scans", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: text("user_id").notNull(),
  repoUrl: text("repo_url"),
  repoName: text("repo_name").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  debtScore: integer("debt_score"),
  result: jsonb("result"),
  logs: jsonb("logs").$type<ScanLogEntry[]>().default([]),
  scanDepth: varchar("scan_depth", { length: 10 }).notNull().default("quick"),
  model: varchar("model", { length: 30 }).notNull().default("qwen2.5-coder"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type ScanRow = typeof scans.$inferSelect;
export type NewScan = typeof scans.$inferInsert;
