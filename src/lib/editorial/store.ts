import fs from "node:fs";
import path from "node:path";
import {
  getGithubBranch,
  getGithubRepo,
  githubGetFileContent,
  githubGetFileSha,
  githubUpsertFile,
  shouldUseGithubSource,
} from "@/lib/posts/mdx-storage";
import type { EditorialQueue, EditorialState } from "@/lib/editorial/types";

const QUEUE_PATH = "settings/editorial-queue.json";
const STATE_PATH = "settings/editorial-state.json";

const defaultState = (): EditorialState => ({
  lastGeneratedAt: null,
  pendingDraftSlug: null,
  pendingTopicId: null,
  usedTopicIds: [],
  history: [],
});

const useLocalEditorialStore = () => process.env.NODE_ENV !== "production";

const readLocalFile = (relativePath: string) => {
  const filePath = path.join(process.cwd(), relativePath);
  if (!fs.existsSync(filePath)) {
    return null;
  }
  return fs.readFileSync(filePath, "utf8");
};

const writeLocalFile = (relativePath: string, content: string) => {
  const filePath = path.join(process.cwd(), relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
};

const readRepoFile = async (relativePath: string) => {
  if (useLocalEditorialStore() || !shouldUseGithubSource()) {
    return readLocalFile(relativePath);
  }

  try {
    const remote = await githubGetFileContent(
      getGithubRepo(),
      getGithubBranch(),
      relativePath,
      process.env.GITHUB_TOKEN ?? ""
    );
    if (remote) {
      return remote;
    }
  } catch (error) {
    console.error(
      `GitHub read failed for ${relativePath}. Falling back to local file.`,
      error
    );
  }

  return readLocalFile(relativePath);
};

const writeRepoFile = async (
  relativePath: string,
  content: string,
  message: string
) => {
  if (useLocalEditorialStore() || !shouldUseGithubSource()) {
    writeLocalFile(relativePath, content);
    return;
  }

  const token = process.env.GITHUB_TOKEN ?? "";
  if (!token) {
    throw new Error("GITHUB_TOKEN is missing.");
  }

  const repo = getGithubRepo();
  const branch = getGithubBranch();
  const sha = await githubGetFileSha(repo, branch, relativePath, token);
  await githubUpsertFile(
    repo,
    branch,
    relativePath,
    content,
    token,
    message,
    sha
  );
};

const parseJson = <T>(raw: string | null, fallback: T): T => {
  if (!raw) {
    return fallback;
  }
  return JSON.parse(raw) as T;
};

export const readEditorialQueue = async (): Promise<EditorialQueue> => {
  const raw = await readRepoFile(QUEUE_PATH);
  if (!raw) {
    throw new Error("Editorial queue is missing.");
  }
  const queue = JSON.parse(raw) as EditorialQueue;
  if (!Array.isArray(queue.topics) || queue.topics.length === 0) {
    throw new Error("Editorial queue has no topics.");
  }
  return {
    cadenceDays: queue.cadenceDays || 14,
    author: queue.author || "O Wolfson",
    topics: queue.topics,
  };
};

export const readEditorialState = async (): Promise<EditorialState> => {
  const raw = await readRepoFile(STATE_PATH);
  const parsed = parseJson<Partial<EditorialState>>(raw, {});
  return {
    ...defaultState(),
    ...parsed,
    usedTopicIds: parsed.usedTopicIds ?? [],
    history: parsed.history ?? [],
  };
};

export const writeEditorialState = async (state: EditorialState) => {
  await writeRepoFile(
    STATE_PATH,
    `${JSON.stringify(state, null, 2)}\n`,
    "Update editorial cadence state"
  );
};
