"use server";

import { getEditorialStatus as readEditorialStatus } from "@/lib/editorial/run-cadence";
import { requireAdminUser } from "@/lib/utils/require-admin";

export async function getEditorialStatus() {
  await requireAdminUser();
  return readEditorialStatus();
}
