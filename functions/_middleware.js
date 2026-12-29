const SKIP = /^\/(assets|cards)\//;

export async function onRequest(context) {
  const path = new URL(context.request.url).pathname;
  if (SKIP.test(path)) return context.next();
  context.data.path = path;
  return context.next();
}
