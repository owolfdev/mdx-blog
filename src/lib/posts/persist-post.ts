import fs from "node:fs";
import path from "node:path";
import { generatePostsCache } from "@/lib/cache/generate-cache-posts.mjs";
import type { MdxPostMetadata } from "@/types/mdx-post";
import {
  ensureMetadataBlock,
  getGithubBranch,
  getGithubRepo,
  githubGetFileSha,
  githubUpsertFile,
  shouldUseGithubSource,
  slugify,
} from "@/lib/posts/mdx-storage";

type PersistNewPostInput = {
  metadata: MdxPostMetadata;
  content: string;
  slug?: string;
};

export type PersistNewPostResult = {
  slug: string;
  destination: "local" | "github";
};

const persistNewPostLocally = async ({
  metadata,
  content,
  slug,
}: PersistNewPostInput): Promise<PersistNewPostResult> => {
  const normalizedContent = ensureMetadataBlock(content, metadata);
  const slugBase = slugify(slug || metadata.title || "untitled-post");
  const postsDir = path.join(process.cwd(), "content/posts");

  let finalSlug = slugBase;
  let filePath = path.join(postsDir, `${finalSlug}.mdx`);
  let counter = 1;
  while (fs.existsSync(filePath)) {
    finalSlug = `${slugBase}-${counter}`;
    filePath = path.join(postsDir, `${finalSlug}.mdx`);
    counter += 1;
  }

  fs.writeFileSync(filePath, normalizedContent);
  await generatePostsCache();
  return { slug: finalSlug, destination: "local" };
};

export async function persistNewPost({
  metadata,
  content,
  slug,
}: PersistNewPostInput): Promise<PersistNewPostResult> {
  const normalizedContent = ensureMetadataBlock(content, metadata);
  const slugBase = slugify(slug || metadata.title || "untitled-post");
  const useGithubSource = shouldUseGithubSource();

  if (!useGithubSource) {
    return persistNewPostLocally({ metadata, content, slug });
  }

  try {
    const token = process.env.GITHUB_TOKEN ?? "";
    if (!token) {
      throw new Error("GITHUB_TOKEN is missing.");
    }

    const repo = getGithubRepo();
    const branch = getGithubBranch();
    let finalSlug = slugBase;
    let filePath = `content/posts/${finalSlug}.mdx`;
    let counter = 1;
    while (await githubGetFileSha(repo, branch, filePath, token)) {
      finalSlug = `${slugBase}-${counter}`;
      filePath = `content/posts/${finalSlug}.mdx`;
      counter += 1;
    }

    await githubUpsertFile(
      repo,
      branch,
      filePath,
      normalizedContent,
      token,
      `Add post ${finalSlug}`
    );

    if (process.env.NODE_ENV !== "production") {
      const localPath = path.join(
        process.cwd(),
        "content/posts",
        `${finalSlug}.mdx`
      );
      fs.writeFileSync(localPath, normalizedContent);
      await generatePostsCache({
        source: "github",
        repo,
        branch,
        token,
      });
    }

    return { slug: finalSlug, destination: "github" };
  } catch (error) {
    if (process.env.NODE_ENV === "production") {
      throw error;
    }

    console.error(
      "GitHub post write failed. Saving the draft locally instead.",
      error
    );
    return persistNewPostLocally({ metadata, content, slug });
  }
}
