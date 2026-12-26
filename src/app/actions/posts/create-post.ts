"use server";

import type { MdxPostMetadata } from "@/types/mdx-post";
import { persistNewPost } from "@/lib/posts/persist-post";
import { requireAdminUser } from "@/lib/utils/require-admin";

type CreatePostInput = {
  metadata: MdxPostMetadata;
  content: string;
  slug?: string;
};

export async function createPost({
  metadata,
  content,
  slug,
}: CreatePostInput): Promise<{ slug: string }> {
  await requireAdminUser();
  const saved = await persistNewPost({ metadata, content, slug });
  return { slug: saved.slug };
}
