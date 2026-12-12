// The browser requests searches and photo selections. Only this function holds the Access Key.
const allowedOrigins = new Set(["https://dirtyfreqs.com", "https://www.dirtyfreqs.com"]);
export async function handle(request: Request, key: string | undefined, upstream = fetch) {
  const origin = request.headers.get("Origin") || "";
  const local = /^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(origin);
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "apikey, content-type",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });
  const reply = (data: unknown, status = 200) => Response.json(data, {status, headers});
  if (!allowedOrigins.has(origin) && !local) return reply({error: "Unsupported origin."}, 403);
  headers.set("Access-Control-Allow-Origin", origin);
  if (request.method === "OPTIONS") return new Response(null, {status: 204, headers});
  if (request.method !== "GET") return reply({error: "Unsupported method."}, 405);
  if (!key) return reply({error: "Unsplash is awaiting its application Access Key."}, 503);
  const params = new URL(request.url).searchParams;
  const location = params.get("selection");
  let url: URL;
  if (location !== null) {
    try { url = new URL(location); } catch { return reply({error: "Invalid photo."}, 400); }
    if (url.origin !== "https://api.unsplash.com" || url.username || url.password ||
        !/^\/photos\/[\w-]+\/download$/.test(url.pathname)) return reply({error: "Invalid photo."}, 400);
  } else {
    const query = params.get("q")?.trim();
    if (!query || query.length > 100) return reply({error: "Enter up to 100 characters."}, 400);
    url = new URL("https://api.unsplash.com/search/photos");
    url.search = new URLSearchParams({query, orientation: "portrait", content_filter: "high", per_page: "6"}).toString();
  }
  try {
    const result = await upstream(url, {headers: {Authorization: "Client-ID " + key, "Accept-Version": "v1"}, redirect: "error", signal: AbortSignal.timeout(15000)});
    if (!result.ok) {
      const limited = result.status === 429 || (result.status === 403 && result.headers.get("x-ratelimit-remaining") === "0");
      return reply({error: limited ? "Unsplash search limit reached. Try again later." : "Unsplash could not complete this request."}, limited ? 429 : 502);
    }
    if (location) return reply({ok: true});
    const data = await result.json();
    return reply({photos: data.results.map((p: Photo) => ({
      id: p.id, url: p.urls.regular, thumb: p.urls.small, description: p.alt_description,
      creator: p.user.name, profile: p.user.links.html, page: p.links.html, selection: p.links.download_location,
    }))});
  } catch { return reply({error: "Could not reach Unsplash. Try again."}, 502); }
}
type Photo = {id:string; urls:{regular:string;small:string}; alt_description:string|null;
  user:{name:string;links:{html:string}};links:{html:string;download_location:string}};
if (import.meta.main) Deno.serve(request => handle(request, Deno.env.get("UNSPLASH_ACCESS_KEY")));
