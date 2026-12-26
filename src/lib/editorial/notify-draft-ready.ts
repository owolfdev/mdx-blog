import { getAdminEmailAllowlist } from "@/lib/utils/admin-auth";

type DraftReadyNotice = {
  slug: string;
  title: string;
};

const getNotifyEmail = () => {
  const explicit = process.env.EDITORIAL_NOTIFY_EMAIL?.trim();
  if (explicit) {
    return explicit;
  }

  return getAdminEmailAllowlist()[0] ?? null;
};

const getSiteUrl = () => {
  const siteUrl = process.env.SITE_URL?.replace(/\/$/, "");
  if (siteUrl) {
    return siteUrl;
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return "http://localhost:3000";
};

export const notifyDraftReady = async ({ slug, title }: DraftReadyNotice) => {
  const apiKey = process.env.RESEND_API_KEY;
  const to = getNotifyEmail();

  if (!apiKey || !to) {
    console.info(
      "Draft notification skipped. Set RESEND_API_KEY and EDITORIAL_NOTIFY_EMAIL or ADMIN_EMAILS."
    );
    return { sent: false as const };
  }

  const siteUrl = getSiteUrl();
  const editUrl = `${siteUrl}/post/edit/${slug}`;
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "MDXBlog <beth.t@example.com>";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `Draft ready for review: ${title}`,
        text: [
          `A new MDXBlog draft is ready for review.`,
          ``,
          title,
          ``,
          `Edit: ${editUrl}`,
          `Admin: ${siteUrl}/admin`,
          ``,
          `The post stays unpublished until you set draft to false.`,
        ].join("\n"),
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      console.error("Draft notification email failed.", details);
      return { sent: false as const };
    }

    return { sent: true as const };
  } catch (error) {
    console.error("Draft notification email failed.", error);
    return { sent: false as const };
  }
};
