/**
 * Report a conversion from the browser. Safe to call anywhere: events wait in a small queue and are
 * only sent if ad tracking is configured and the visitor accepted cookies; otherwise they are dropped.
 */

export type TrackEvent = "audit" | "signup" | "purchase" | "contact" | "report_email";
export type TrackData = { method?: string; plan?: string; value?: number; id?: string };

type Queue = [TrackEvent, TrackData | undefined][];
type TrackWindow = Window & { __dqTrack?: Queue; __dqFlush?: () => void };

/** Cookie a server redirect can set (e.g. after Google sign-up) to report an event on the next page. */
export const EVENT_COOKIE = "dq_evt";

export function track(name: TrackEvent, data?: TrackData) {
  if (typeof window === "undefined") return;
  const w = window as TrackWindow;
  const q = (w.__dqTrack ??= []);
  if (q.length < 20) q.push([name, data]);
  w.__dqFlush?.();
}
