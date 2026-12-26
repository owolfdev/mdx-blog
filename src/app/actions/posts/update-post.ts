"use server";

import fs from "node:fs";
import path from "node:path";
import { generatePostsCache } from "@/lib/cache/generate-cache-posts.mjs";
import type { MdxPostMetadata } from "@/types/mdx-post";
import {
  getGithubBranch,
  getGithubRepo,
  githubDeleteFile,
  githubGetFileSha,
  githubUpsertFile,
  ensureMetadataBlock,
  slugify,
  shouldUseGithubSource,
} from "@/lib/posts/mdx-storage";
import { requireAdminUser } from "@/lib/utils/require-admin";

type UpdatePostInput = {
  slug: string;
  nextSlug?: string;
  metadata: MdxPostMetadata;
  content: string;
};

export async function updatePost({
  slug,
  nextSlug,
  metadata,
  content,
}: UpdatePostInput): Promise<{ slug: string }> {
  await requireAdminUser();
  const normalizedContent = ensureMetadataBlock(content, metadata);
  const slugBase = slugify(nextSlug || slug);
  let finalSlug = slugBase || slug;
  const useGithubSource = shouldUseGithubSource();

  const updateLocally = async () => {
    const projectRoot = process.cwd();
    const postsDir = path.join(projectRoot, "content/posts");
    let localSlug = slugBase || slug;
    let filePath = path.join(postsDir, `${localSlug}.mdx`);
    let counter = 1;
    while (fs.existsSync(filePath) && localSlug !== slug) {
      localSlug = `${slugBase}-${counter}`;
      filePath = path.join(postsDir, `${localSlug}.mdx`);
      counter += 1;
    }
    const originalPath = path.join(postsDir, `${slug}.mdx`);
    if (localSlug !== slug && fs.existsSync(originalPath)) {
      fs.renameSync(originalPath, filePath);
    }
    fs.writeFileSync(filePath, normalizedContent);
    await generatePostsCache();
    return { slug: localSlug };
  };

  if (!useGithubSource) {
    return updateLocally();
  }

  try {
    const token = process.env.GITHUB_TOKEN ?? "";
    if (!token) {
      throw new Error("GITHUB_TOKEN is missing.");
    }

    const repo = getGithubRepo();
    const branch = getGithubBranch();
    let targetPath = `content/posts/${finalSlug}.mdx`;
    let counter = 1;
    while (
      (await githubGetFileSha(repo, branch, targetPath, token)) &&
      finalSlug !== slug
    ) {
      finalSlug = `${slugBase}-${counter}`;
      targetPath = `content/posts/${finalSlug}.mdx`;
      counter += 1;
    }

    const originalPath = `content/posts/${slug}.mdx`;
    const originalSha = await githubGetFileSha(
      repo,
      branch,
      originalPath,
      token
    );

    const targetSha =
      finalSlug === slug
        ? originalSha
        : await githubGetFileSha(repo, branch, targetPath, token);

    await githubUpsertFile(
      repo,
      branch,
      targetPath,
      normalizedContent,
      token,
      originalSha ? `Update post ${finalSlug}` : `Add post ${finalSlug}`,
      targetSha
    );

    if (finalSlug !== slug && originalSha) {
      await githubDeleteFile(
        repo,
        branch,
        originalPath,
        token,
        originalSha,
        `Remove post ${slug}`
      );
    }

    if (process.env.NODE_ENV !== "production") {
      const postsDir = path.join(process.cwd(), "content/posts");
      const localTargetPath = path.join(postsDir, `${finalSlug}.mdx`);
      const localOriginalPath = path.join(postsDir, `${slug}.mdx`);
      if (finalSlug !== slug && fs.existsSync(localOriginalPath)) {
        fs.renameSync(localOriginalPath, localTargetPath);
      }
      fs.writeFileSync(localTargetPath, normalizedContent);
    }

    if (process.env.NODE_ENV !== "production") {
      await generatePostsCache({
        source: "github",
        repo,
        branch,
        token,
      });
    }

    return { slug: finalSlug };
  } catch (error) {
    if (process.env.NODE_ENV === "production") {
      throw error;
    }

    console.error(
      "GitHub post update failed. Saving the post locally instead.",
      error
    );
    return updateLocally();
  }
}
