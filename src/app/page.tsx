"use client";

import { useSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Bug,
  GitBranch,
  Shield,
  BarChart3,
  Zap,
  ArrowRight,
  Github,
} from "lucide-react";

export default function LandingPage() {
  const { data: session } = useSession();
  const router = useRouter();

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="flex flex-col items-center justify-center px-4 py-24 text-center">
        <div className="mb-4 flex items-center gap-2 rounded-full border bg-muted/50 px-4 py-1.5 text-sm">
          <Zap className="h-4 w-4 text-yellow-500" />
          Powered by Claude AI
        </div>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
          Detect Technical Debt{" "}
          <span className="bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">
            Before It Costs You
          </span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          AI-powered scanning for GitHub repos and local codebases. Get
          actionable insights on code quality, security vulnerabilities, and
          maintainability issues in minutes.
        </p>
        <div className="mt-8 flex gap-3">
          {session ? (
            <Button size="lg" onClick={() => router.push("/scan")} className="gap-2">
              Start Scanning <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button size="lg" onClick={() => signIn("github")} className="gap-2">
              <Github className="h-5 w-5" />
              Sign in with GitHub
            </Button>
          )}
        </div>
      </section>

      {/* Features */}
      <section className="border-t bg-muted/30 px-4 py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-12 text-center text-2xl font-bold">
            What We Detect
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <FeatureCard
              icon={GitBranch}
              title="Code Duplication"
              description="Find repeated code blocks and suggest extraction into reusable modules."
            />
            <FeatureCard
              icon={Bug}
              title="Code Smells"
              description="Detect god methods, magic numbers, unused variables, and anti-patterns."
            />
            <FeatureCard
              icon={Shield}
              title="Security Issues"
              description="Identify hardcoded secrets, injection risks, and vulnerable dependencies."
            />
            <FeatureCard
              icon={BarChart3}
              title="Complexity Analysis"
              description="Measure cyclomatic complexity, nesting depth, and file size metrics."
            />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="px-4 py-20">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-12 text-center text-2xl font-bold">
            How It Works
          </h2>
          <div className="space-y-8">
            <Step
              number={1}
              title="Connect Your Repo"
              description="Enter a GitHub URL or upload a ZIP archive of your project."
            />
            <Step
              number={2}
              title="AI Analyzes Your Code"
              description="Claude AI scans your codebase for duplications, smells, security issues, and outdated dependencies."
            />
            <Step
              number={3}
              title="Get Actionable Results"
              description="View a detailed dashboard with debt score, issue breakdown, and specific fix suggestions."
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t px-4 py-6 text-center text-sm text-muted-foreground">
        Built with Next.js, Tailwind CSS, and Claude AI
      </footer>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-5">
      <Icon className="mb-3 h-8 w-8 text-primary" />
      <h3 className="mb-1.5 font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function Step({
  number,
  title,
  description,
}: {
  number: number;
  title: string;
  description: string;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
        {number}
      </div>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
