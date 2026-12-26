import { Badge } from "@/components/ui/badge";

export function PostStatusBadge({ draft }: { draft?: boolean }) {
  if (draft) {
    return <Badge variant="secondary">Draft</Badge>;
  }

  return <Badge variant="outline">Published</Badge>;
}
