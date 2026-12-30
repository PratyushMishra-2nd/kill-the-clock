import { mkdir } from "node:fs/promises";
const out = await Bun.build({ entrypoints: ["src/main.ts"], target: "browser", minify: true, define: { STORM_WASM: JSON.stringify(Buffer.from(await Bun.file("src/storm.wasm").arrayBuffer()).toString("base64")) } });
if (!out.success) throw new AggregateError(out.logs, "build failed");
const font = Buffer.from(await Bun.file("node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2").arrayBuffer()).toString("base64");
const js = (await out.outputs[0]!.text()).replaceAll("</script", "<\\/script");
const html = (await Bun.file("src/index.html").text()).replace("/*FONT*/", () => `@font-face{font-family:"Lilita One";src:url(data:font/woff2;base64,${font}) format("woff2")}`).replace("/*SCRIPT*/", () => js);
await mkdir("dist", { recursive: true }); await Bun.write("dist/index.html", html);
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
