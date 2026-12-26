import Link from "next/link";
import { Button } from "@/components/ui/button";
import { listDraftPosts } from "@/lib/editorial/posts";
import { DeletePostButton } from "@/components/posts/delete-post-button";
import { PostStatusBadge } from "@/components/posts/post-status-badge";

export default async function DraftList() {
  const drafts = await listDraftPosts();

  return (
    <div className="rounded-md border border-border p-4">
      <div className="text-lg font-bold">Drafts waiting for review</div>
      <p className="pt-1 text-sm text-muted-foreground">
        Drafts stay off the public blog until you edit them and set draft to
        false.
      </p>

      {drafts.length === 0 ? (
        <p className="pt-4 text-sm text-muted-foreground">No drafts right now.</p>
      ) : (
        <div className="mt-4 divide-y divide-border rounded-md border">
          {drafts.map((draft) => (
            <div
              key={draft.slug}
              className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="font-medium">{draft.title}</div>
                  <PostStatusBadge draft />
                </div>
                <div className="text-sm text-muted-foreground">{draft.slug}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href={`/blog/${draft.slug}`}>Preview</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href={`/post/edit/${draft.slug}`}>Edit</Link>
                </Button>
                <DeletePostButton
                  slug={draft.slug}
                  title={draft.title}
                  draft
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
