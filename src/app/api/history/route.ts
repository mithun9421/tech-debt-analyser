import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { scans } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userScans = await db
      .select({
        id: scans.id,
        repoUrl: scans.repoUrl,
        repoName: scans.repoName,
        status: scans.status,
        debtScore: scans.debtScore,
        scanDepth: scans.scanDepth,
        model: scans.model,
        createdAt: scans.createdAt,
      })
      .from(scans)
      .where(eq(scans.userId, session.user.id))
      .orderBy(desc(scans.createdAt))
      .limit(50);

    return NextResponse.json(userScans);
  } catch (error) {
    console.error("History error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
