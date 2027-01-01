// Pages routes by method, so without this a HEAD for /rankings looks for a file
// and says 404. Link checkers and chat previews ask that way.
export async function onRequestHead({ request, next }) {
  const file = await next();
  if (file.status !== 404) return file;
  const page = await fetch(request.url, { headers: request.headers, redirect: "manual" });
  return new Response(null, page);
}
