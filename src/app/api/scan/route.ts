import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { auth } from "@/lib/auth";
import { scanRequestSchema } from "@/lib/schemas";
import { db } from "@/lib/db";
import { scans } from "@/lib/db/schema";
import { cloneRepo, handleZipUpload, runScan, cleanupScan } from "@/lib/scanner";
import { eq } from "drizzle-orm";
import type { ScanDepth, ModelChoice, ScanLogEntry, ScanPhase } from "@/lib/types";

// In-memory rate limiter
const rateLimits = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 10;
const RATE_WINDOW = 3600000;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = rateLimits.get(userId);
  if (!entry || now > entry.resetAt) {
    rateLimits.set(userId, { count: 1, resetAt: now + RATE_WINDOW });
    return true;
  }
  if (entry.count >= RATE_LIMIT) return false;
  entry.count++;
  return true;
}

function makeLog(phase: ScanPhase, message: string, detail?: string, extra?: Partial<ScanLogEntry>): ScanLogEntry {
  return {
    timestamp: Date.now(),
    phase,
    message,
    detail,
    ...extra,
  };
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!checkRateLimit(session.user.id)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Try again later." },
        { status: 429 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let repoUrl: string | undefined;
    let scanDepth: ScanDepth = "quick";
    let model: ModelChoice = "qwen2.5-coder";
    let zipBuffer: Buffer | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;
      scanDepth = (formData.get("scanDepth") as ScanDepth) || "quick";
      model = (formData.get("model") as ModelChoice) || "qwen2.5-coder";
      repoUrl = formData.get("repoUrl") as string | undefined;
      if (file) zipBuffer = Buffer.from(await file.arrayBuffer());
    } else {
      const body = await request.json();
      const validated = scanRequestSchema.parse(body);
      repoUrl = validated.repoUrl;
      scanDepth = validated.scanDepth as ScanDepth;
      model = validated.model as ModelChoice;
    }

    if (!repoUrl && !zipBuffer) {
      return NextResponse.json({ error: "Provide a GitHub repo URL or upload a file" }, { status: 400 });
    }

    const scanId = randomUUID();
    const repoName = repoUrl
      ? repoUrl.split("/").slice(-2).join("/").replace(".git", "")
      : "uploaded-project";

    const initialLog = makeLog("queued", "Scan queued", `Depth: ${scanDepth} | Model: ${model}`, { progress: 0 });

    await db.insert(scans).values({
      id: scanId,
      userId: session.user.id,
      repoUrl: repoUrl || null,
      repoName,
      status: "pending",
      scanDepth,
      model,
      logs: [initialLog],
    });

    runScanBackground(scanId, repoUrl, zipBuffer, scanDepth, model);

    return NextResponse.json({ scanId, status: "pending" });
  } catch (error) {
    console.error("Scan error:", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function runScanBackground(
  scanId: string,
  repoUrl: string | undefined,
  zipBuffer: Buffer | undefined,
  depth: ScanDepth,
  model: ModelChoice
) {
  const logs: ScanLogEntry[] = [
    makeLog("queued", "Scan started", undefined, { progress: 0 }),
  ];

  try {
    await db.update(scans).set({ status: "scanning", logs, updatedAt: new Date() }).where(eq(scans.id, scanId));

    let repoPath: string;
    let cloneId: string;

    if (repoUrl) {
      logs.push(makeLog("cloning", `Cloning ${repoUrl}...`, "Shallow clone (depth=1)", { progress: 2 }));
      await updateLogs(scanId, logs);
      const result = await cloneRepo(repoUrl);
      repoPath = result.repoPath;
      cloneId = result.id;
      logs.push(makeLog("cloning", "Repository cloned successfully", undefined, { progress: 5 }));
    } else if (zipBuffer) {
      logs.push(makeLog("cloning", "Extracting uploaded archive...", `${(zipBuffer.length / 1024 / 1024).toFixed(1)}MB`, { progress: 2 }));
      await updateLogs(scanId, logs);
      const result = await handleZipUpload(zipBuffer);
      repoPath = result.repoPath;
      cloneId = result.id;
      logs.push(makeLog("cloning", "Archive extracted successfully", undefined, { progress: 5 }));
    } else {
      throw new Error("No source provided");
    }

    await updateLogs(scanId, logs);

    const result = await runScan(repoPath, depth, model, (phase, message, detail, extra) => {
      logs.push(makeLog(phase, message, detail, extra));
      updateLogs(scanId, logs).catch(() => {});
    });

    await db.update(scans).set({
      status: "completed",
      debtScore: result.debtScore,
      result,
      logs,
      updatedAt: new Date(),
    }).where(eq(scans.id, scanId));

    cleanupScan(cloneId);
  } catch (error) {
    console.error("Background scan error:", error);
    const errMsg = error instanceof Error ? error.message : "Unknown error";
    logs.push(makeLog("failed", `Error: ${errMsg}`, undefined, { progress: 100 }));

    await db.update(scans).set({ status: "failed", logs, updatedAt: new Date() }).where(eq(scans.id, scanId));
  }
}

async function updateLogs(scanId: string, logs: ScanLogEntry[]) {
  await db.update(scans).set({ logs, updatedAt: new Date() }).where(eq(scans.id, scanId));
}
