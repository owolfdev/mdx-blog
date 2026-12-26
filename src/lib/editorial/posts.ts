import fs from "node:fs";
import path from "node:path";
import {
  getGithubBranch,
  getGithubRepo,
  githubGetFileContent,
  githubListDirectory,
  shouldUseGithubSource,
} from "@/lib/posts/mdx-storage";
import type { ExistingPostSummary } from "@/lib/editorial/types";

const parseSummary = (
  fileName: string,
  fileContent: string
): ExistingPostSummary | null => {
  const metadataMatch = fileContent.match(
    /export const metadata = ({[\s\S]*?});/
  );
  if (!metadataMatch) {
    return null;
  }

  try {
    // biome-ignore lint/security/noGlobalEval: Metadata comes from trusted MDX files.
    const metadata = eval(`(${metadataMatch[1]})`) as {
      title?: string;
      draft?: boolean;
      tags?: string[];
    };
    return {
      slug: fileName.replace(/\.mdx$/, ""),
      title: metadata.title ?? fileName,
      draft: Boolean(metadata.draft),
      tags: Array.isArray(metadata.tags) ? metadata.tags : [],
    };
  } catch {
    return null;
  }
};

const listCachedPosts = (): ExistingPostSummary[] | null => {
  const cacheFilePath = path.join(process.cwd(), "public/cache/all-posts.json");
  if (!fs.existsSync(cacheFilePath)) {
    return null;
  }

  try {
    const cached = JSON.parse(fs.readFileSync(cacheFilePath, "utf8")) as Array<{
      slug?: string;
      title?: string;
      draft?: boolean;
      tags?: string[];
    }>;
    return cached
      .filter((post) => post.slug && !post.slug.startsWith("."))
      .map((post) => ({
        slug: post.slug as string,
        title: post.title ?? post.slug ?? "",
        draft: Boolean(post.draft),
        tags: Array.isArray(post.tags) ? post.tags : [],
      }));
  } catch {
    return null;
  }
};

const listLocalPosts = (): ExistingPostSummary[] => {
  const postsDirectory = path.join(process.cwd(), "content/posts");
  if (!fs.existsSync(postsDirectory)) {
    return [];
  }

  return fs
    .readdirSync(postsDirectory)
    .filter((fileName) => fileName.endsWith(".mdx") && !fileName.startsWith("."))
    .map((fileName) => {
      const fileContent = fs.readFileSync(
        path.join(postsDirectory, fileName),
        "utf8"
      );
      return parseSummary(fileName, fileContent);
    })
    .filter((post): post is ExistingPostSummary => Boolean(post));
};

const listGithubPosts = async (): Promise<ExistingPostSummary[]> => {
  const repo = getGithubRepo();
  const branch = getGithubBranch();
  const token = process.env.GITHUB_TOKEN ?? "";
  const entries = await githubListDirectory(
    repo,
    branch,
    "content/posts",
    token
  );

  const fileNames = entries
    .filter(
      (entry) =>
        entry.type === "file" &&
        entry.name.endsWith(".mdx") &&
        !entry.name.startsWith(".")
    )
    .map((entry) => entry.name);

  const posts = await Promise.all(
    fileNames.map(async (fileName) => {
      const fileContent = await githubGetFileContent(
        repo,
        branch,
        `content/posts/${fileName}`,
        token
      );
      if (!fileContent) {
        return null;
      }
      return parseSummary(fileName, fileContent);
    })
  );

  return posts.filter((post): post is ExistingPostSummary => Boolean(post));
};

export const listExistingPosts = async (): Promise<ExistingPostSummary[]> => {
  if (shouldUseGithubSource() && process.env.NODE_ENV === "production") {
    try {
      return await listGithubPosts();
    } catch (error) {
      console.error(
        "GitHub post listing failed. Falling back to local content.",
        error
      );
    }
  }

  return listCachedPosts() ?? listLocalPosts();
};

const mergePostsBySlug = (
  ...postLists: ExistingPostSummary[][]
): ExistingPostSummary[] => {
  const postsBySlug = new Map<string, ExistingPostSummary>();

  for (const posts of postLists) {
    for (const post of posts) {
      if (!postsBySlug.has(post.slug)) {
        postsBySlug.set(post.slug, post);
      }
    }
  }

  return Array.from(postsBySlug.values());
};

export const listDraftPosts = async (): Promise<ExistingPostSummary[]> => {
  let posts: ExistingPostSummary[] = [];

  if (process.env.NODE_ENV === "production") {
    posts = await listExistingPosts();
  } else {
    const localPosts = listLocalPosts();
    const cachedPosts = listCachedPosts() ?? [];
    posts = mergePostsBySlug(localPosts, cachedPosts);

    if (shouldUseGithubSource()) {
      try {
        posts = mergePostsBySlug(posts, await listGithubPosts());
      } catch (error) {
        console.error(
          "GitHub draft listing failed. Using local and cached posts.",
          error
        );
      }
    }
  }

  return posts
    .filter((post) => post.draft)
    .sort((left, right) => left.title.localeCompare(right.title));
};

export const readPostDraftFlag = async (slug: string) => {
  const localMatch = (listCachedPosts() ?? listLocalPosts()).find(
    (post) => post.slug === slug
  );
  if (process.env.NODE_ENV !== "production" && localMatch) {
    return localMatch;
  }

  if (shouldUseGithubSource()) {
    try {
      const fileContent = await githubGetFileContent(
        getGithubRepo(),
        getGithubBranch(),
        `content/posts/${slug}.mdx`,
        process.env.GITHUB_TOKEN ?? ""
      );
      if (fileContent) {
        return parseSummary(`${slug}.mdx`, fileContent);
      }
    } catch (error) {
      console.error(
        `GitHub read failed for draft "${slug}". Falling back to local content.`,
        error
      );
    }
  }

  return localMatch ?? null;
};
