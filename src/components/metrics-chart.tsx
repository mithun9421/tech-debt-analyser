"use client";

import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ScanIssue, ScanMetrics, IssueType } from "@/lib/types";

interface MetricsChartProps {
  issues: ScanIssue[];
  metrics: ScanMetrics;
  debtScore: number;
}

const TYPE_COLORS: Record<IssueType, string> = {
  duplication: "#f97316",
  "code-smell": "#eab308",
  complexity: "#8b5cf6",
  security: "#ef4444",
  "outdated-deps": "#06b6d4",
};

const TYPE_LABELS: Record<IssueType, string> = {
  duplication: "Duplication",
  "code-smell": "Code Smells",
  complexity: "Complexity",
  security: "Security",
  "outdated-deps": "Outdated Deps",
};

function getScoreColor(score: number): string {
  if (score <= 20) return "text-green-500";
  if (score <= 40) return "text-yellow-500";
  if (score <= 60) return "text-orange-500";
  return "text-red-500";
}

function getScoreLabel(score: number): string {
  if (score <= 20) return "Clean";
  if (score <= 40) return "Minor Debt";
  if (score <= 60) return "Moderate Debt";
  if (score <= 80) return "Significant Debt";
  return "Critical Debt";
}

export function MetricsChart({ issues, metrics, debtScore }: MetricsChartProps) {
  // Group issues by type for pie chart
  const typeCounts = issues.reduce(
    (acc, issue) => {
      acc[issue.type] = (acc[issue.type] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const pieData = Object.entries(typeCounts).map(([type, count]) => ({
    name: TYPE_LABELS[type as IssueType] || type,
    value: count,
    color: TYPE_COLORS[type as IssueType] || "#6b7280",
  }));

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {/* Debt Score */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Debt Score
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center">
            <div className={`text-5xl font-bold ${getScoreColor(debtScore)}`}>
              {debtScore}
            </div>
            <div className="mt-1 text-sm text-muted-foreground">
              {getScoreLabel(debtScore)}
            </div>
            {/* Score bar */}
            <div className="mt-3 h-2 w-full rounded-full bg-muted">
              <div
                className={`h-2 rounded-full transition-all ${
                  debtScore <= 20
                    ? "bg-green-500"
                    : debtScore <= 40
                      ? "bg-yellow-500"
                      : debtScore <= 60
                        ? "bg-orange-500"
                        : "bg-red-500"
                }`}
                style={{ width: `${debtScore}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Metrics Summary */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Codebase Metrics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3">
            <MetricItem label="Files" value={metrics.files.toLocaleString()} />
            <MetricItem
              label="Lines of Code"
              value={metrics.loc.toLocaleString()}
            />
            <MetricItem label="Duplication" value={`${metrics.dupePct}%`} />
            <MetricItem label="Issues" value={issues.length.toString()} />
          </div>
          {metrics.languages && Object.keys(metrics.languages).length > 0 && (
            <div className="mt-3 border-t pt-3">
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                Languages
              </p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(metrics.languages).map(([lang, count]) => (
                  <span
                    key={lang}
                    className="rounded bg-muted px-1.5 py-0.5 text-xs"
                  >
                    {lang}: {count}
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Issue Breakdown Pie */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Issue Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={65}
                  innerRadius={35}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {pieData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: "11px" }}
                  iconType="circle"
                  iconSize={8}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-[180px] items-center justify-center text-sm text-muted-foreground">
              No issues detected
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MetricItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-lg font-semibold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
