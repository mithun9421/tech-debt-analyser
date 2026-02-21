"use client";

import { useSession } from "next-auth/react";
import { RepoInput } from "@/components/repo-input";
import { Skeleton } from "@/components/ui/skeleton";

export default function ScanPage() {
  const { status } = useSession();

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Skeleton className="mb-4 h-8 w-48" />
        <Skeleton className="h-[400px] w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="px-4 py-12">
      <div className="mx-auto mb-8 max-w-2xl text-center">
        <h1 className="text-3xl font-bold">New Scan</h1>
        <p className="mt-2 text-muted-foreground">
          Analyze a repository for technical debt, code smells, and security
          issues.
        </p>
      </div>
      <RepoInput />
    </div>
  );
}
