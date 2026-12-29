import { setStamp } from "./_lib/html.js";

const SKIP = /^\/(assets|cards)\//;

export async function onRequest(context) {
  const path = new URL(context.request.url).pathname;
  if (SKIP.test(path)) return context.next();
  setStamp(context.env.CF_PAGES_COMMIT_SHA || "dev");
  context.data.path = path;
  return context.next();
}
