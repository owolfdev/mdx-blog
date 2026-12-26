import { isDevMode } from "@/lib/utils/is-dev-mode";
import { getAdminUser } from "@/lib/utils/require-admin";

export const canPreviewDrafts = async () => {
  if (isDevMode()) {
    return true;
  }

  return Boolean(await getAdminUser());
};
