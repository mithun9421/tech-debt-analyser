"use client";

import { useState, useMemo } from "react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  ArrowUpDown, Search, Code2, Clock, Tag, ChevronRight,
  AlertTriangle, Shield, Copy, Bug, BarChart3, Package,
} from "lucide-react";
import type { ScanIssue, IssueSeverity, IssueType } from "@/lib/types";

interface ResultsTableProps {
  issues: ScanIssue[];
}

const severityOrder: Record<IssueSeverity, number> = {
  critical: 0, high: 1, medium: 2, low: 3,
};

const severityColors: Record<IssueSeverity, string> = {
  critical: "bg-red-500/10 text-red-500 border-red-500/20",
  high: "bg-orange-500/10 text-orange-500 border-orange-500/20",
  medium: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
  low: "bg-blue-500/10 text-blue-500 border-blue-500/20",
};

const typeConfig: Record<IssueType, { label: string; icon: React.ElementType; color: string }> = {
  duplication: { label: "Duplication", icon: Copy, color: "text-amber-500" },
  "code-smell": { label: "Code Smell", icon: Bug, color: "text-yellow-500" },
  complexity: { label: "Complexity", icon: BarChart3, color: "text-purple-500" },
  security: { label: "Security", icon: Shield, color: "text-red-500" },
  "outdated-deps": { label: "Dependencies", icon: Package, color: "text-cyan-500" },
};

type SortKey = "file" | "severity" | "type" | "confidence" | "rule" | "effort";

export function ResultsTable({ issues }: ResultsTableProps) {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("severity");
  const [sortAsc, setSortAsc] = useState(true);

  const filtered = useMemo(() => {
    let result = [...issues];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter((i) =>
        i.file.toLowerCase().includes(q) ||
        i.fix.toLowerCase().includes(q) ||
        i.description?.toLowerCase().includes(q) ||
        i.ruleName?.toLowerCase().includes(q) ||
        i.ruleId?.toLowerCase().includes(q)
      );
    }

    if (filterType !== "all") result = result.filter((i) => i.type === filterType);
    if (filterSeverity !== "all") result = result.filter((i) => i.severity === filterSeverity);

    result.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "severity": cmp = severityOrder[a.severity] - severityOrder[b.severity]; break;
        case "file": cmp = a.file.localeCompare(b.file); break;
        case "type": cmp = a.type.localeCompare(b.type); break;
        case "confidence": cmp = b.confidence - a.confidence; break;
        case "rule": cmp = (a.ruleId || "").localeCompare(b.ruleId || ""); break;
        case "effort": cmp = parseEffort(a.effort) - parseEffort(b.effort); break;
      }
      return sortAsc ? cmp : -cmp;
    });

    return result;
  }, [issues, search, filterType, filterSeverity, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(true); }
  };

  // Severity summary
  const summary = {
    critical: issues.filter((i) => i.severity === "critical").length,
    high: issues.filter((i) => i.severity === "high").length,
    medium: issues.filter((i) => i.severity === "medium").length,
    low: issues.filter((i) => i.severity === "low").length,
  };

  return (
    <div className="space-y-4">
      {/* Severity summary pills */}
      <div className="flex flex-wrap gap-2">
        {(["critical", "high", "medium", "low"] as const).map((sev) => (
          <button
            key={sev}
            onClick={() => setFilterSeverity(filterSeverity === sev ? "all" : sev)}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all border ${
              filterSeverity === sev
                ? severityColors[sev]
                : "border-transparent bg-muted/50 text-muted-foreground hover:bg-muted"
            }`}
          >
            <AlertTriangle className="h-3 w-3" />
            {summary[sev]} {sev}
          </button>
        ))}
        <div className="ml-auto text-xs text-muted-foreground self-center">
          Total effort: ~{formatTotalEffort(issues)}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search files, rules, descriptions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {Object.entries(typeConfig).map(([val, cfg]) => (
              <SelectItem key={val} value={val}>
                <span className="flex items-center gap-1.5">
                  <cfg.icon className={`h-3 w-3 ${cfg.color}`} />
                  {cfg.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40px]">
                <SortButton label="Rule" sortKey="rule" currentKey={sortKey} asc={sortAsc} onSort={handleSort} />
              </TableHead>
              <TableHead>
                <SortButton label="Location" sortKey="file" currentKey={sortKey} asc={sortAsc} onSort={handleSort} />
              </TableHead>
              <TableHead>
                <SortButton label="Type" sortKey="type" currentKey={sortKey} asc={sortAsc} onSort={handleSort} />
              </TableHead>
              <TableHead>
                <SortButton label="Severity" sortKey="severity" currentKey={sortKey} asc={sortAsc} onSort={handleSort} />
              </TableHead>
              <TableHead>
                <SortButton label="Effort" sortKey="effort" currentKey={sortKey} asc={sortAsc} onSort={handleSort} />
              </TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                  No issues found matching filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((issue, i) => {
                const tc = typeConfig[issue.type];
                return (
                  <TableRow key={`${issue.file}-${issue.startLine}-${i}`} className="group">
                    {/* Rule ID */}
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[10px] px-1.5">
                        {issue.ruleId || "-"}
                      </Badge>
                    </TableCell>

                    {/* File + Line */}
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-mono text-xs truncate max-w-[220px]">
                          {issue.file}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {issue.startLine === issue.endLine
                            ? `Line ${issue.startLine}`
                            : `Lines ${issue.startLine}-${issue.endLine}`}
                          {" "}({issue.lines} line{issue.lines !== 1 ? "s" : ""})
                        </span>
                      </div>
                    </TableCell>

                    {/* Type */}
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <tc.icon className={`h-3.5 w-3.5 ${tc.color}`} />
                        <span className="text-xs">{issue.ruleName || tc.label}</span>
                      </div>
                    </TableCell>

                    {/* Severity */}
                    <TableCell>
                      <Badge className={`text-xs ${severityColors[issue.severity]}`}>
                        {issue.severity}
                      </Badge>
                    </TableCell>

                    {/* Effort */}
                    <TableCell>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {issue.effort || "-"}
                      </span>
                    </TableCell>

                    {/* Details dialog */}
                    <TableCell>
                      <IssueDetailDialog issue={issue} />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">
        Showing {filtered.length} of {issues.length} issues
      </p>
    </div>
  );
}

function IssueDetailDialog({ issue }: { issue: ScanIssue }) {
  const tc = typeConfig[issue.type];

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 opacity-70 group-hover:opacity-100">
          <Code2 className="h-3.5 w-3.5" />
          View
          <ChevronRight className="h-3 w-3" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">{issue.ruleId}</Badge>
            <DialogTitle className="text-sm">{issue.ruleName}</DialogTitle>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Location */}
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1.5">
              <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-mono text-xs">{issue.file}</span>
            </div>
            <Badge variant="outline" className="text-[10px]">
              {issue.startLine === issue.endLine
                ? `Line ${issue.startLine}`
                : `Lines ${issue.startLine}-${issue.endLine}`}
            </Badge>
            <Badge className={severityColors[issue.severity]}>{issue.severity}</Badge>
            <span className="flex items-center gap-1 text-xs text-muted-foreground ml-auto">
              <Clock className="h-3 w-3" /> {issue.effort}
            </span>
          </div>

          {/* Description */}
          <p className="text-sm text-muted-foreground">{issue.description}</p>

          <Separator />

          {/* Code snippet - the issue */}
          {issue.codeSnippet && (
            <div>
              <p className="text-xs font-medium text-red-400 mb-1.5 flex items-center gap-1.5">
                <AlertTriangle className="h-3 w-3" /> Problem
              </p>
              <div className="relative rounded-md bg-red-500/5 border border-red-500/10 overflow-hidden">
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500/40" />
                <pre className="p-3 pl-4 font-mono text-xs whitespace-pre-wrap overflow-x-auto text-foreground/80">
                  <LineNumbers start={issue.startLine ?? 1} content={issue.codeSnippet} />
                </pre>
              </div>
            </div>
          )}

          {/* Suggested fix */}
          <div>
            <p className="text-xs font-medium text-green-400 mb-1.5 flex items-center gap-1.5">
              <CheckMark /> Suggestion
            </p>
            <div className="relative rounded-md bg-green-500/5 border border-green-500/10 overflow-hidden">
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-green-500/40" />
              <pre className="p-3 pl-4 font-mono text-xs whitespace-pre-wrap overflow-x-auto text-foreground/80">
                {issue.fix}
              </pre>
            </div>
          </div>

          {/* Fixed snippet if available */}
          {issue.fixedSnippet && (
            <div>
              <p className="text-xs font-medium text-emerald-400 mb-1.5">Fixed Code</p>
              <div className="relative rounded-md bg-emerald-500/5 border border-emerald-500/10 overflow-hidden">
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500/40" />
                <pre className="p-3 pl-4 font-mono text-xs whitespace-pre-wrap overflow-x-auto text-foreground/80">
                  {issue.fixedSnippet}
                </pre>
              </div>
            </div>
          )}

          <Separator />

          {/* Tags and metadata */}
          <div className="flex flex-wrap items-center gap-2">
            {issue.tags?.map((tag) => (
              <Badge key={tag} variant="outline" className="text-[10px]">
                <Tag className="h-2.5 w-2.5 mr-1" />{tag}
              </Badge>
            ))}
            <span className="text-xs text-muted-foreground ml-auto">
              Confidence: {Math.round(issue.confidence * 100)}%
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LineNumbers({ start, content }: { start: number; content: string }) {
  const lines = content.split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <div key={i} className="flex">
          <span className="select-none text-muted-foreground/30 w-[35px] text-right mr-3 shrink-0">
            {start + i}
          </span>
          <span>{line}</span>
        </div>
      ))}
    </>
  );
}

function CheckMark() {
  return (
    <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none">
      <path d="M2 6L5 9L10 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SortButton({
  label, sortKey, currentKey, asc, onSort,
}: {
  label: string; sortKey: SortKey; currentKey: SortKey; asc: boolean;
  onSort: (key: SortKey) => void;
}) {
  return (
    <Button variant="ghost" size="sm" className="-ml-3 gap-1 text-xs" onClick={() => onSort(sortKey)}>
      {label}
      <ArrowUpDown className={`h-3 w-3 ${currentKey === sortKey ? "opacity-100" : "opacity-30"}`} />
    </Button>
  );
}

function parseEffort(effort: string | undefined): number {
  if (!effort) return 999;
  const match = effort.match(/(\d+)\s*(min|h)/);
  if (!match) return 999;
  return match[2] === "h" ? parseInt(match[1]) * 60 : parseInt(match[1]);
}

function formatTotalEffort(issues: ScanIssue[]): string {
  let totalMin = 0;
  for (const issue of issues) {
    totalMin += parseEffort(issue.effort);
  }
  if (totalMin > 999 * issues.length) return "N/A";
  if (totalMin < 60) return `${totalMin}min`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
}
