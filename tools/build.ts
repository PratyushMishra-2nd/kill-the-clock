import { mkdir } from "node:fs/promises";
const wasm = Buffer.from(await Bun.file("src/storm.wasm").arrayBuffer()).toString("base64"), page = await Bun.file("src/index.html").text();
const font = Buffer.from(await Bun.file("node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2").arrayBuffer()).toString("base64");
await mkdir("dist", { recursive: true });
for (const [entry, file] of [["src/main.ts", "index"], ["src/main3d.ts", "3d"]] as const) {
  const out = await Bun.build({ entrypoints: [entry], target: "browser", minify: true, define: { STORM_WASM: JSON.stringify(wasm) } });
  if (!out.success) throw new AggregateError(out.logs, "build failed");
  const js = (await out.outputs[0]!.text()).replaceAll("</script", "<\\/script");
  const html = page.replace("/*FONT*/", () => `@font-face{font-family:"Lilita One";src:url(data:font/woff2;base64,${font}) format("woff2")}`).replace("/*SCRIPT*/", () => js);
  await Bun.write(`dist/${file}.html`, html); console.log(`dist/${file}.html ${(html.length / 1024).toFixed(0)} KB`);
}
