import { NextResponse } from "next/server";
import { trackingConfig, trackingEnabled } from "@/lib/tracking";

export const dynamic = "force-dynamic";

/** Public ad-tag IDs for the browser. Empty when no tracking is configured, so no consent bar is shown. */
export function GET() {
  const config = trackingConfig();
  return NextResponse.json(trackingEnabled(config) ? config : null);
}
