"use server";

import { runEditorialCadence } from "@/lib/editorial/run-cadence";
import { requireAdminUser } from "@/lib/utils/require-admin";

export async function generateEditorialDraftNow() {
  await requireAdminUser();
  return runEditorialCadence({ force: true });
}
