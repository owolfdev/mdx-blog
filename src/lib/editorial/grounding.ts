const SOURCE_URLS = [
  "https://mdxjs.com/",
  "https://nextjs.org/docs/app/guides/mdx",
  "https://developers.google.com/search/docs/fundamentals/using-gen-ai-content",
  "https://developers.google.com/search/docs/fundamentals/creating-helpful-content",
  "https://developers.google.com/search/docs/essentials/spam-policies",
];

const stripHtml = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const fetchSourceExcerpt = async (url: string) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "MDXBlogEditorial/1.0",
      },
    });
    if (!response.ok) {
      return null;
    }
    const html = await response.text();
    const excerpt = stripHtml(html).slice(0, 3500);
    if (!excerpt) {
      return null;
    }
    return { url, excerpt };
  } catch (error) {
    console.error(`Failed to fetch editorial source ${url}:`, error);
    return null;
  } finally {
    clearTimeout(timeout);
  }
};

export const loadEditorialGrounding = async () => {
  const results = await Promise.all(SOURCE_URLS.map(fetchSourceExcerpt));
  return results.filter(
    (item): item is { url: string; excerpt: string } => Boolean(item)
  );
};
