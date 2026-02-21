"use client";

import { useEffect, useRef } from "react";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  GitBranch,
  Search,
  Shield,
  Bug,
  Copy,
  Brain,
  FileCode,
  Clock,
  FolderTree,
  Package,
} from "lucide-react";
import type { ScanStatus, ScanLogEntry, ScanPhase } from "@/lib/types";

interface ScanProgressProps {
  status: ScanStatus;
  logs: ScanLogEntry[];
}

const phaseConfig: Record<ScanPhase, { label: string; icon: React.ElementType; color: string }> = {
  queued: { label: "Queued", icon: Clock, color: "text-muted-foreground" },
  cloning: { label: "Cloning Repository", icon: GitBranch, color: "text-blue-500" },
  discovering: { label: "Discovering Files", icon: Search, color: "text-cyan-500" },
  "analyzing-structure": { label: "Analyzing Structure", icon: FolderTree, color: "text-purple-500" },
  "analyzing-dependencies": { label: "Checking Dependencies", icon: Package, color: "text-orange-500" },
  "analyzing-complexity": { label: "Analyzing Complexity", icon: FileCode, color: "text-violet-500" },
  "analyzing-security": { label: "Security Scan", icon: Shield, color: "text-red-500" },
  "analyzing-smells": { label: "Detecting Code Smells", icon: Bug, color: "text-yellow-500" },
  "analyzing-duplication": { label: "Finding Duplication", icon: Copy, color: "text-amber-500" },
  "ai-analysis": { label: "AI Deep Analysis", icon: Brain, color: "text-indigo-500" },
  "parsing-results": { label: "Processing Results", icon: Loader2, color: "text-emerald-500" },
  complete: { label: "Complete", icon: CheckCircle2, color: "text-green-500" },
  failed: { label: "Failed", icon: XCircle, color: "text-red-500" },
};

const statusBadge: Record<ScanStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Queued", variant: "secondary" },
  scanning: { label: "Scanning", variant: "default" },
  completed: { label: "Completed", variant: "outline" },
  failed: { label: "Failed", variant: "destructive" },
};

export function ScanProgress({ status, logs: rawLogs }: ScanProgressProps) {
  const logsEndRef = useRef<HTMLDivElement>(null);
  const badge = statusBadge[status];

  // Normalize legacy string logs into ScanLogEntry objects
  const logs: ScanLogEntry[] = (rawLogs || []).map((entry) =>
    typeof entry === "string"
      ? { timestamp: Date.now(), phase: "queued" as ScanPhase, message: entry }
      : entry
  );

  // Get current phase from latest log
  const latestLog = logs[logs.length - 1];
  const currentPhase = latestLog?.phase || "queued";
  const currentProgress = latestLog?.progress ?? 0;
  const currentPhaseConfig = phaseConfig[currentPhase] || phaseConfig.queued;
  const PhaseIcon = currentPhaseConfig.icon;

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [rawLogs]);

  // Build phase timeline
  const phases: ScanPhase[] = [
    "cloning", "discovering", "analyzing-structure", "analyzing-complexity",
    "analyzing-security", "analyzing-smells", "analyzing-dependencies",
    "analyzing-duplication", "ai-analysis", "parsing-results",
  ];
  const completedPhases = new Set(logs.map((l) => l.phase));

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <PhaseIcon
              className={`h-5 w-5 ${currentPhaseConfig.color} ${
                status === "scanning" || status === "pending" ? "animate-spin" : ""
              }`}
            />
            <div>
              <CardTitle className="text-base">{currentPhaseConfig.label}</CardTitle>
              {latestLog?.detail && (
                <p className="text-xs text-muted-foreground mt-0.5">{latestLog.detail}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-mono text-muted-foreground">{currentProgress}%</span>
            <Badge variant={badge.variant}>{badge.label}</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress bar */}
        <Progress value={currentProgress} className="h-2.5" />

        {/* Phase timeline */}
        <div className="flex flex-wrap gap-1.5">
          {phases.map((phase) => {
            const cfg = phaseConfig[phase];
            const isDone = completedPhases.has(phase) && currentPhase !== phase;
            const isActive = currentPhase === phase;
            return (
              <div
                key={phase}
                className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition-all ${
                  isActive
                    ? `${cfg.color} bg-current/10 ring-1 ring-current/20`
                    : isDone
                      ? "text-green-500 bg-green-500/10"
                      : "text-muted-foreground/40 bg-muted/30"
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-2.5 w-2.5" />
                ) : isActive ? (
                  <cfg.icon className={`h-2.5 w-2.5 ${status === "scanning" ? "animate-spin" : ""}`} />
                ) : (
                  <cfg.icon className="h-2.5 w-2.5" />
                )}
                {cfg.label}
              </div>
            );
          })}
        </div>

        {/* Log entries */}
        <div className="max-h-56 overflow-y-auto rounded-md bg-muted/50 p-3 font-mono text-xs space-y-0.5">
          {logs.map((log, i) => {
            const cfg = phaseConfig[log.phase] || phaseConfig.queued;
            const time = new Date(log.timestamp).toLocaleTimeString("en-US", {
              hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit",
            });

            return (
              <div key={i} className="flex items-start gap-2 py-0.5 group">
                <span className="text-muted-foreground/40 shrink-0 w-[60px]">{time}</span>
                <span className={`shrink-0 ${cfg.color}`}>
                  [{log.phase.replace("analyzing-", "").slice(0, 8).padEnd(8)}]
                </span>
                <span className="text-muted-foreground">{log.message}</span>
                {log.filesProcessed !== undefined && log.filesTotal !== undefined && (
                  <span className="text-muted-foreground/50 ml-auto shrink-0">
                    {log.filesProcessed}/{log.filesTotal}
                  </span>
                )}
              </div>
            );
          })}
          <div ref={logsEndRef} />
        </div>
      </CardContent>
    </Card>
  );
}
