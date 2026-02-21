"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DebtScoreRing } from "@/components/debt-score-ring";
import { formatDistanceToNow } from "date-fns";
import { ExternalLink, ScanSearch, Plus } from "lucide-react";

interface HistoryScan {
  id: string;
  repoUrl: string | null;
  repoName: string;
  status: string;
  debtScore: number | null;
  scanDepth: string;
  model: string;
  createdAt: string;
}

export default function HistoryPage() {
  const { status: authStatus } = useSession();
  const router = useRouter();
  const [scans, setScans] = useState<HistoryScan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authStatus !== "authenticated") return;
    fetch("/api/history")
      .then((res) => res.json())
      .then((data) => {
        setScans(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [authStatus]);

  if (authStatus === "loading" || loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <Skeleton className="mb-6 h-8 w-48" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="mb-2 h-14 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Scan History</h1>
          <p className="text-sm text-muted-foreground">
            {scans.length} scan{scans.length !== 1 ? "s" : ""} total
          </p>
        </div>
        <Button onClick={() => router.push("/scan")} className="gap-2">
          <Plus className="h-4 w-4" /> New Scan
        </Button>
      </div>

      {scans.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-16">
            <ScanSearch className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-1 text-lg font-semibold">No scans yet</h3>
            <p className="mb-4 text-sm text-muted-foreground">
              Start by scanning a GitHub repository or uploading a project.
            </p>
            <Button onClick={() => router.push("/scan")}>
              Start Your First Scan
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Repository</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Debt Score</TableHead>
                  <TableHead>Settings</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scans.map((scan) => (
                  <TableRow
                    key={scan.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/dashboard/${scan.id}`)}
                  >
                    <TableCell>
                      <div className="font-medium">{scan.repoName}</div>
                      {scan.repoUrl && (
                        <div className="text-xs text-muted-foreground truncate max-w-[250px]">
                          {scan.repoUrl}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          scan.status === "completed"
                            ? "outline"
                            : scan.status === "failed"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {scan.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {scan.debtScore !== null ? (
                        <DebtScoreRing score={scan.debtScore} size={40} />
                      ) : (
                        <span className="text-sm text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1.5">
                        <Badge variant="outline" className="text-xs">
                          {scan.scanDepth}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {scan.model}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(scan.createdAt), {
                        addSuffix: true,
                      })}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon">
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
