import { NextResponse } from "next/server";
import { runEditorialCadence } from "@/lib/editorial/run-cadence";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const isAuthorizedCron = (request: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return false;
  }

  const header = request.headers.get("authorization") ?? "";
  return header === `Bearer ${secret}`;
};

const handleGenerate = async (request: Request) => {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runEditorialCadence();
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to run the editorial cadence.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
};

export async function GET(request: Request) {
  return handleGenerate(request);
}

export async function POST(request: Request) {
  return handleGenerate(request);
}
