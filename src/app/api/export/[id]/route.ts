import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { scans } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import type { ScanResult, ScanIssue } from "@/lib/types";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const format = request.nextUrl.searchParams.get("format") || "json";

    const [scan] = await db
      .select()
      .from(scans)
      .where(and(eq(scans.id, id), eq(scans.userId, session.user.id)))
      .limit(1);

    if (!scan) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    if (scan.status !== "completed" || !scan.result) {
      return NextResponse.json(
        { error: "Scan not completed" },
        { status: 400 }
      );
    }

    const result = scan.result as ScanResult;

    if (format === "csv") {
      const csv = generateCSV(result);
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="techdebt-${id}.csv"`,
        },
      });
    }

    // Default: JSON
    const report = {
      scanId: scan.id,
      repoName: scan.repoName,
      repoUrl: scan.repoUrl,
      scannedAt: scan.createdAt,
      ...result,
    };

    return new NextResponse(JSON.stringify(report, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="techdebt-${id}.json"`,
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

function generateCSV(result: ScanResult): string {
  const headers = [
    "File",
    "Type",
    "Severity",
    "Lines",
    "Confidence",
    "Description",
    "Fix",
  ];
  const rows = result.issues.map((issue: ScanIssue) => [
    `"${issue.file}"`,
    issue.type,
    issue.severity,
    issue.lines,
    issue.confidence,
    `"${(issue.description || "").replace(/"/g, '""')}"`,
    `"${issue.fix.replace(/"/g, '""')}"`,
  ]);

  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
}
