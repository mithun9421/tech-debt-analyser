"use client";

import { useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { GitBranch, Upload, Loader2, Settings2 } from "lucide-react";
import type { ScanDepth, ModelChoice } from "@/lib/types";

export function RepoInput() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [repoUrl, setRepoUrl] = useState("");
  const [scanDepth, setScanDepth] = useState<ScanDepth>("quick");
  const [model, setModel] = useState<ModelChoice>("qwen2.5-coder");
  const [isLoading, setIsLoading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const startScan = useCallback(
    async (body: FormData | object, isFormData = false) => {
      setIsLoading(true);
      try {
        const res = await fetch("/api/scan", {
          method: "POST",
          ...(isFormData
            ? { body: body as FormData }
            : {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
              }),
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Scan failed");
        }

        const { scanId } = await res.json();
        toast.success("Scan started!");
        router.push(`/dashboard/${scanId}`);
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Failed to start scan"
        );
      } finally {
        setIsLoading(false);
      }
    },
    [router]
  );

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoUrl.trim()) {
      toast.error("Please enter a GitHub repo URL");
      return;
    }
    startScan({ repoUrl, scanDepth, model });
  };

  const handleFileUpload = (files: FileList | null) => {
    if (!files?.length) return;
    const file = files[0];
    if (!file.name.endsWith(".zip")) {
      toast.error("Please upload a .zip file");
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      toast.error("File too large (max 100MB)");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    formData.append("scanDepth", scanDepth);
    formData.append("model", model);
    startScan(formData, true);
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      handleFileUpload(e.dataTransfer.files);
    },
    [scanDepth, model]
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Tabs defaultValue="github" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="github" className="gap-2">
            <GitBranch className="h-4 w-4" /> GitHub Repo
          </TabsTrigger>
          <TabsTrigger value="upload" className="gap-2">
            <Upload className="h-4 w-4" /> Upload ZIP
          </TabsTrigger>
        </TabsList>

        <TabsContent value="github">
          <Card>
            <CardHeader>
              <CardTitle>Scan a GitHub Repository</CardTitle>
              <CardDescription>
                Enter a public GitHub repository URL to analyze for technical
                debt.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUrlSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="repoUrl">Repository URL</Label>
                  <Input
                    id="repoUrl"
                    placeholder="https://github.com/owner/repo"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
                <ScanSettings
                  scanDepth={scanDepth}
                  model={model}
                  onDepthChange={setScanDepth}
                  onModelChange={setModel}
                />
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Starting scan...
                    </>
                  ) : (
                    "Start Scan"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="upload">
          <Card>
            <CardHeader>
              <CardTitle>Upload a Project</CardTitle>
              <CardDescription>
                Drag & drop or select a ZIP archive of your project.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 transition-colors ${
                  isDragOver
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25 hover:border-primary/50"
                }`}
              >
                <Upload className="mb-3 h-10 w-10 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Drop a .zip file here or click to browse
                </p>
                <p className="mt-1 text-xs text-muted-foreground/60">
                  Max 100MB
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".zip"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files)}
                />
              </div>
              <ScanSettings
                scanDepth={scanDepth}
                model={model}
                onDepthChange={setScanDepth}
                onModelChange={setModel}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ScanSettings({
  scanDepth,
  model,
  onDepthChange,
  onModelChange,
}: {
  scanDepth: ScanDepth;
  model: ModelChoice;
  onDepthChange: (v: ScanDepth) => void;
  onModelChange: (v: ModelChoice) => void;
}) {
  return (
    <div className="flex items-end gap-4">
      <div className="flex-1 space-y-2">
        <Label className="flex items-center gap-1.5">
          <Settings2 className="h-3.5 w-3.5" /> Scan Depth
        </Label>
        <Select value={scanDepth} onValueChange={(v) => onDepthChange(v as ScanDepth)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="quick">Quick (~30s)</SelectItem>
            <SelectItem value="full">Full (~2min)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex-1 space-y-2">
        <Label>AI Model</Label>
        <Select value={model} onValueChange={(v) => onModelChange(v as ModelChoice)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="qwen2.5-coder">Qwen 2.5 Coder (Recommended)</SelectItem>
            <SelectItem value="mistral">Mistral 7B</SelectItem>
            <SelectItem value="codellama">Code Llama</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
