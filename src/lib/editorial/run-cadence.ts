import { randomUUID } from "node:crypto";
import { persistNewPost } from "@/lib/posts/persist-post";
import { notifyDraftReady } from "@/lib/editorial/notify-draft-ready";
import {
  formatMetadataBlock,
  slugify,
  stripMetadataBlock,
} from "@/lib/posts/mdx-storage";
import { generateEditorialDraft } from "@/lib/editorial/generate";
import { loadEditorialGrounding } from "@/lib/editorial/grounding";
import { listExistingPosts, readPostDraftFlag } from "@/lib/editorial/posts";
import {
  readEditorialQueue,
  readEditorialState,
  writeEditorialState,
} from "@/lib/editorial/store";
import type {
  EditorialRunResult,
  EditorialState,
  EditorialStatus,
  EditorialTopic,
} from "@/lib/editorial/types";
import type { MdxPostMetadata } from "@/types/mdx-post";

const addDays = (isoDate: string, days: number) => {
  const date = new Date(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString();
};

const pickNextTopic = (
  topics: EditorialTopic[],
  usedTopicIds: string[],
  existingPosts: { tags: string[] }[],
  history: { topicId: string; generatedAt: string }[]
) => {
  const used = new Set(usedTopicIds);
  const topicIds = new Set(topics.map((topic) => topic.id));
  for (const post of existingPosts) {
    for (const tag of post.tags) {
      if (topicIds.has(tag)) {
        used.add(tag);
      }
    }
  }

  const unused = topics.find((topic) => !used.has(topic.id));
  if (unused) {
    return unused;
  }

  const lastGenerated = new Map<string, string>();
  for (const entry of history) {
    lastGenerated.set(entry.topicId, entry.generatedAt);
  }

  return (
    [...topics].sort((left, right) => {
      const leftTime = lastGenerated.get(left.id) ?? "";
      const rightTime = lastGenerated.get(right.id) ?? "";
      return leftTime.localeCompare(rightTime);
    })[0] ?? null
  );
};

const recoverPendingDraft = (
  state: EditorialState,
  existingPosts: { slug: string; draft: boolean; tags: string[] }[],
  topicIds: string[]
) => {
  if (state.pendingDraftSlug) {
    return state;
  }

  const pendingPost = existingPosts.find(
    (post) => post.draft && post.tags.includes("editorial")
  );
  if (!pendingPost) {
    return state;
  }

  const topicId =
    pendingPost.tags.find((tag) => topicIds.includes(tag)) ??
    state.pendingTopicId;

  return {
    ...state,
    pendingDraftSlug: pendingPost.slug,
    pendingTopicId: topicId,
    lastGeneratedAt: state.lastGeneratedAt ?? new Date().toISOString(),
    usedTopicIds: topicId
      ? Array.from(new Set([...state.usedTopicIds, topicId]))
      : state.usedTopicIds,
  };
};

const syncPendingDraft = async (
  state: EditorialState,
  existingPosts: { slug: string; draft: boolean; tags: string[] }[],
  topicIds: string[]
) => {
  let nextState = state;

  if (nextState.pendingDraftSlug) {
    const pendingPost = await readPostDraftFlag(nextState.pendingDraftSlug);
    if (!pendingPost?.draft) {
      nextState = {
        ...nextState,
        pendingDraftSlug: null,
        pendingTopicId: null,
      };
    }
  }

  return recoverPendingDraft(nextState, existingPosts, topicIds);
};

export const getEditorialStatus = async (): Promise<EditorialStatus> => {
  const queue = await readEditorialQueue();
  const existingPosts = await listExistingPosts();
  const state = await syncPendingDraft(
    await readEditorialState(),
    existingPosts,
    queue.topics.map((topic) => topic.id)
  );
  const nextEligibleAt = state.lastGeneratedAt
    ? addDays(state.lastGeneratedAt, queue.cadenceDays)
    : null;
  const due =
    !state.pendingDraftSlug &&
    (!nextEligibleAt || new Date(nextEligibleAt).getTime() <= Date.now());

  return {
    cadenceDays: queue.cadenceDays,
    lastGeneratedAt: state.lastGeneratedAt,
    nextEligibleAt,
    due,
    pendingDraftSlug: state.pendingDraftSlug,
    pendingTopicId: state.pendingTopicId,
    nextTopic: pickNextTopic(
      queue.topics,
      state.usedTopicIds,
      existingPosts,
      state.history
    ),
    usedTopicIds: state.usedTopicIds,
  };
};

export async function runEditorialCadence({
  force = false,
  dryRun = false,
}: {
  force?: boolean;
  dryRun?: boolean;
} = {}): Promise<EditorialRunResult> {
  const queue = await readEditorialQueue();
  const existingPosts = await listExistingPosts();
  const previousState = await readEditorialState();
  let state = await syncPendingDraft(
    previousState,
    existingPosts,
    queue.topics.map((topic) => topic.id)
  );

  if (
    !dryRun &&
    previousState.pendingDraftSlug &&
    !state.pendingDraftSlug
  ) {
    await writeEditorialState(state);
  }

  if (state.pendingDraftSlug) {
    return {
      status: "skipped",
      reason: `A draft is waiting for review: ${state.pendingDraftSlug}`,
      slug: state.pendingDraftSlug,
      topicId: state.pendingTopicId ?? undefined,
    };
  }

  const nextEligibleAt = state.lastGeneratedAt
    ? addDays(state.lastGeneratedAt, queue.cadenceDays)
    : null;
  if (
    !force &&
    nextEligibleAt &&
    new Date(nextEligibleAt).getTime() > Date.now()
  ) {
    return {
      status: "skipped",
      reason: `Next draft is scheduled for ${nextEligibleAt.slice(0, 10)}.`,
    };
  }

  const topic = pickNextTopic(
    queue.topics,
    state.usedTopicIds,
    existingPosts,
    state.history
  );
  if (!topic) {
    throw new Error("No editorial topic is available.");
  }

  const grounding = await loadEditorialGrounding();
  const draft = await generateEditorialDraft({
    topic,
    author: queue.author,
    existingPosts,
    grounding,
  });

  const now = new Date();
  const metadata: MdxPostMetadata = {
    id: randomUUID(),
    type: "blog",
    title: draft.title.trim(),
    author: queue.author,
    publishDate: now.toISOString().slice(0, 10),
    description: draft.description.trim(),
    categories: (draft.categories.length ? draft.categories : topic.categories)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 3),
    tags: Array.from(
      new Set(
        ["editorial", topic.id, ...topic.tags, ...draft.tags]
          .map((item) => item.trim())
          .filter(Boolean)
      )
    ).slice(0, 8),
    modifiedDate: now.toISOString(),
    image: null,
    draft: true,
    relatedPosts: [],
  };

  const body = stripMetadataBlock(draft.content.trim()).trim();
  const content = `${formatMetadataBlock(metadata)}\n\n${body}\n`;
  const slug = slugify(draft.slug || draft.title);

  if (dryRun) {
    return {
      status: "generated",
      slug,
      topicId: topic.id,
      title: metadata.title,
      dryRun: true,
    };
  }

  const saved = await persistNewPost({
    metadata,
    content,
    slug,
  });

  state = {
    lastGeneratedAt: now.toISOString(),
    pendingDraftSlug: saved.slug,
    pendingTopicId: topic.id,
    usedTopicIds: Array.from(new Set([...state.usedTopicIds, topic.id])),
    history: [
      ...state.history,
      {
        topicId: topic.id,
        slug: saved.slug,
        generatedAt: now.toISOString(),
      },
    ],
  };
  await writeEditorialState(state);
  await notifyDraftReady({
    slug: saved.slug,
    title: metadata.title,
  });

  return {
    status: "generated",
    slug: saved.slug,
    topicId: topic.id,
    title: metadata.title,
    destination: saved.destination,
  };
}
