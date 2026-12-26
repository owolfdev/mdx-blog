"use server";

import fs from "node:fs";
import path from "node:path";
import { generatePostsCache } from "@/lib/cache/generate-cache-posts.mjs";
import {
  getGithubBranch,
  getGithubRepo,
  githubDeleteFile,
  githubGetFileSha,
  shouldUseGithubSource,
} from "@/lib/posts/mdx-storage";
import {
  readEditorialState,
  writeEditorialState,
} from "@/lib/editorial/store";
import { requireAdminUser } from "@/lib/utils/require-admin";

type DeletePostInput = {
  slug: string;
};

const assertSafeSlug = (slug: string) => {
  if (!slug || slug.includes("/") || slug.includes("\\") || slug.includes("..")) {
    throw new Error("Invalid post slug.");
  }
};

const deleteLocalPost = (slug: string) => {
  const filePath = path.join(process.cwd(), "content/posts", `${slug}.mdx`);
  if (!fs.existsSync(filePath)) {
    return false;
  }

  fs.unlinkSync(filePath);
  return true;
};

const clearPendingEditorialDraft = async (slug: string) => {
  try {
    const state = await readEditorialState();
    if (state.pendingDraftSlug !== slug) {
      return;
    }

    await writeEditorialState({
      ...state,
      pendingDraftSlug: null,
      pendingTopicId: null,
    });
  } catch (error) {
    console.error("Unable to clear editorial pending draft after delete.", error);
  }
};

export async function deletePost({ slug }: DeletePostInput) {
  await requireAdminUser();
  assertSafeSlug(slug);

  const deletedLocal = deleteLocalPost(slug);
  let deletedGithub = false;
  const useGithubSource = shouldUseGithubSource();

  if (useGithubSource) {
    const token = process.env.GITHUB_TOKEN ?? "";
    if (!token) {
      if (!deletedLocal) {
        throw new Error("GITHUB_TOKEN is missing.");
      }
    } else {
      try {
        const repo = getGithubRepo();
        const branch = getGithubBranch();
        const filePath = `content/posts/${slug}.mdx`;
        const sha = await githubGetFileSha(repo, branch, filePath, token);
        if (sha) {
          await githubDeleteFile(
            repo,
            branch,
            filePath,
            token,
            sha,
            `Remove post ${slug}`
          );
          deletedGithub = true;
        }
      } catch (error) {
        if (process.env.NODE_ENV === "production" || !deletedLocal) {
          throw error;
        }
        console.error(
          "GitHub post delete failed. The local copy was removed.",
          error
        );
      }
    }
  }

  if (!deletedLocal && !deletedGithub) {
    throw new Error(`Post ${slug} not found.`);
  }

  await clearPendingEditorialDraft(slug);

  if (process.env.NODE_ENV !== "production") {
    try {
      if (deletedGithub) {
        await generatePostsCache({
          source: "github",
          repo: getGithubRepo(),
          branch: getGithubBranch(),
          token: process.env.GITHUB_TOKEN ?? "",
        });
      } else {
        await generatePostsCache();
      }
    } catch (error) {
      console.error("Post deleted, but cache refresh failed.", error);
      await generatePostsCache();
    }
  }

  return {
    slug,
    deletedLocal,
    deletedGithub,
  };
}
