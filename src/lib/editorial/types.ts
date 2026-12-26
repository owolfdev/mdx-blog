export type EditorialTopic = {
  id: string;
  brief: string;
  categories: string[];
  tags: string[];
};

export type EditorialQueue = {
  cadenceDays: number;
  author: string;
  topics: EditorialTopic[];
};

export type EditorialHistoryEntry = {
  topicId: string;
  slug: string;
  generatedAt: string;
};

export type EditorialState = {
  lastGeneratedAt: string | null;
  pendingDraftSlug: string | null;
  pendingTopicId: string | null;
  usedTopicIds: string[];
  history: EditorialHistoryEntry[];
};

export type ExistingPostSummary = {
  slug: string;
  title: string;
  draft: boolean;
  tags: string[];
};

export type EditorialStatus = {
  cadenceDays: number;
  lastGeneratedAt: string | null;
  nextEligibleAt: string | null;
  due: boolean;
  pendingDraftSlug: string | null;
  pendingTopicId: string | null;
  nextTopic: EditorialTopic | null;
  usedTopicIds: string[];
};

export type EditorialRunResult = {
  status: "generated" | "skipped";
  reason?: string;
  slug?: string;
  topicId?: string;
  title?: string;
  dryRun?: boolean;
  destination?: "local" | "github";
};
