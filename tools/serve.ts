// Serves the built page on this computer, for testing. ?weak gives every clock 40 health, ?weak=200 gives it 200. ?shield starts every life but the first with a shield.
Bun.serve({ hostname: "127.0.0.1", port: 4173, async fetch(r) {
  const u = new URL(r.url); if (u.pathname !== "/") return new Response("Not found", { status: 404 });
  const page = await Bun.file("dist/index.html").text(), html = u.searchParams.has("shield") ? page.replace(/shields:\[\],triple:/g, "shields:this?.past?.length?[{up:0,broke:1/0}]:[],triple:") : page, weak = html.replace(/"(Alarm|Cuckoo|Digit|Sir Tock|Grandpa|Midnight|Two Midnights)",(\d+)/g, `"$1",${Number(u.searchParams.get("weak")) || 40}`);
  return new Response(u.searchParams.has("weak") ? weak : html, { headers: { "content-type": "text/html" } });
} });
console.log("http://127.0.0.1:4173/");
