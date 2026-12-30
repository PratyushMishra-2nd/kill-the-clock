// Serves the built pages on this computer. Add ?weak to a page for a first clock with little health.
Bun.serve({ hostname: "127.0.0.1", port: 4173, async fetch(r) {
  const u = new URL(r.url), f = Bun.file(`dist${u.pathname === "/" ? "/index.html" : u.pathname}`);
  if (u.pathname.includes("..") || !u.pathname.match(/^\/(\w+\.html)?$/) || !await f.exists()) return new Response("Not found", { status: 404 });
  return u.searchParams.has("weak") ? new Response((await f.text()).replace('"Alarm",470', '"Alarm",40'), { headers: { "content-type": "text/html" } }) : new Response(f);
} });
console.log("http://127.0.0.1:4173/3d.html");
