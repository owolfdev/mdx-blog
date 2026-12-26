"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getEditorialStatus } from "@/app/actions/editorial/get-editorial-status";
import { generateEditorialDraftNow } from "@/app/actions/editorial/generate-editorial-draft";
import type { EditorialStatus } from "@/lib/editorial/types";

const formatDate = (value: string | null) => {
  if (!value) {
    return "Not yet";
  }
  return value.slice(0, 10);
};

export default function EditorialPanel() {
  const [status, setStatus] = useState<EditorialStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadStatus = async () => {
    try {
      const nextStatus = await getEditorialStatus();
      setStatus(nextStatus);
      setError(null);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load editorial status."
      );
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setMessage(null);
    try {
      const result = await generateEditorialDraftNow();
      if (result.status === "generated" && result.slug) {
        const storageNote =
          result.destination === "local"
            ? " GitHub credentials failed, so the draft was saved locally."
            : "";
        setMessage(
          `Draft saved as ${result.slug}. Review it before publishing.${storageNote}`
        );
      } else {
        setMessage(result.reason ?? "No draft was generated.");
      }
      await loadStatus();
    } catch (generateError) {
      setError(
        generateError instanceof Error
          ? generateError.message
          : "Unable to generate an editorial draft."
      );
      await loadStatus();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="rounded-md border border-border p-4">
      <div className="text-lg font-bold">Editorial cadence</div>
      <p className="pt-1 text-sm text-muted-foreground">
        MDXBlog drafts one post every {status?.cadenceDays ?? 14} days. Drafts
        stay unpublished until you review and publish them.
      </p>

      {error ? <p className="pt-3 text-sm text-destructive">{error}</p> : null}
      {message ? <p className="pt-3 text-sm">{message}</p> : null}

      {status ? (
        <div className="grid gap-2 pt-4 text-sm">
          <div>Last draft: {formatDate(status.lastGeneratedAt)}</div>
          <div>Next eligible date: {formatDate(status.nextEligibleAt)}</div>
          <div>
            Next topic: {status.nextTopic?.id ?? "Queue complete, cycling topics"}
          </div>
          {status.pendingDraftSlug ? (
            <div>
              Pending review:{" "}
              <Link
                className="underline"
                href={`/post/edit/${status.pendingDraftSlug}`}
              >
                {status.pendingDraftSlug}
              </Link>
            </div>
          ) : (
            <div>Pending review: none</div>
          )}
        </div>
      ) : (
        <p className="pt-3 text-sm text-muted-foreground">Loading cadence…</p>
      )}

      <div className="flex flex-wrap gap-2 pt-4">
        {status?.pendingDraftSlug ? (
          <Button asChild>
            <Link href={`/post/edit/${status.pendingDraftSlug}`}>
              Review pending draft
            </Link>
          </Button>
        ) : null}
        <Button
          type="button"
          variant={status?.pendingDraftSlug ? "outline" : "default"}
          onClick={handleGenerate}
          disabled={isGenerating}
        >
          {isGenerating ? "Generating draft..." : "Generate draft now"}
        </Button>
        <Button type="button" variant="outline" onClick={() => void loadStatus()}>
          Refresh status
        </Button>
      </div>
    </div>
  );
}
