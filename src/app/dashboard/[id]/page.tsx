"use client";

import { useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { useScanStore } from "@/lib/store";
import { ScanProgress } from "@/components/scan-progress";
import { ResultsTable } from "@/components/results-table";
import { MetricsChart } from "@/components/metrics-chart";
import { DebtScoreRing } from "@/components/debt-score-ring";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Download,
  FileJson,
  FileSpreadsheet,
  ArrowLeft,
  Share2,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import type { ScanResult } from "@/lib/types";

export default function DashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: scanId } = use(params);
  const router = useRouter();
  const { currentScan, startPolling, stopPolling } = useScanStore();

  useEffect(() => {
    startPolling(scanId);
    return () => stopPolling();
  }, [scanId, startPolling, stopPolling]);

  if (!currentScan) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Skeleton className="mb-4 h-8 w-64" />
        <Skeleton className="mb-4 h-[200px] w-full rounded-lg" />
        <Skeleton className="h-[400px] w-full rounded-lg" />
      </div>
    );
  }

  const isComplete = currentScan.status === "completed";
  const result = currentScan.result as ScanResult | null;

  const handleExport = (format: "json" | "csv") => {
    window.open(`/api/export/${scanId}?format=${format}`, "_blank");
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Link copied to clipboard");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/scan")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{currentScan.repoName}</h1>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {currentScan.repoUrl && (
                <a
                  href={currentScan.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 hover:underline"
                >
                  {currentScan.repoUrl} <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </div>

        {isComplete && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleShare} className="gap-1.5">
              <Share2 className="h-3.5 w-3.5" /> Share
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport("json")}
              className="gap-1.5"
            >
              <FileJson className="h-3.5 w-3.5" /> JSON
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport("csv")}
              className="gap-1.5"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
            </Button>
          </div>
        )}
      </div>

      {/* Progress */}
      <ScanProgress status={currentScan.status} logs={currentScan.logs || []} />

      {/* Results */}
      {isComplete && result && (
        <div className="mt-6 space-y-6">
          {/* Summary */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle>Analysis Summary</CardTitle>
                <DebtScoreRing score={result.debtScore} size={80} />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">{result.summary}</p>
            </CardContent>
          </Card>

          <MetricsChart
            issues={result.issues}
            metrics={result.metrics}
            debtScore={result.debtScore}
          />

          <Separator />

          <div>
            <h2 className="mb-4 text-xl font-bold">
              Issues ({result.issues.length})
            </h2>
            <ResultsTable issues={result.issues} />
          </div>
        </div>
      )}

      {currentScan.status === "failed" && (
        <Card className="mt-6 border-destructive">
          <CardContent className="py-8 text-center">
            <p className="text-destructive">
              Scan failed. Please check the logs above and try again.
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => router.push("/scan")}
            >
              Start New Scan
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
