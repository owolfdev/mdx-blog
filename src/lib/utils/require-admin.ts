import { createClient } from "@/utils/supabase/server";
import { isAuthorizedAdminEmail } from "@/lib/utils/admin-auth";

export const getAdminUser = async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email || !isAuthorizedAdminEmail(user.email)) {
    return null;
  }

  return user;
};

export const requireAdminUser = async () => {
  const user = await getAdminUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  return user;
};
