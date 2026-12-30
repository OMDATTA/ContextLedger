import { build } from "esbuild";
import { cp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await Promise.all([
  cp("web/index.html", "dist/index.html"),
  cp("web/assets/data", "dist/data", { recursive: true }),
  cp(
    "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
    "dist/pdf.worker.min.mjs",
  ),
  cp("LICENSE", "dist/LICENSE.txt"),
  cp("NOTICE", "dist/NOTICE.txt"),
]);
await build({
  entryPoints: {
    desk: "web/assets/js/desk.tsx",
    worker: "web/assets/js/worker.js",
  },
  outdir: "dist",
  bundle: true,
  format: "esm",
  splitting: true,
  minify: true,
  legalComments: "eof",
  target: "es2022",
  jsx: "automatic",
  loader: { ".woff2": "file", ".woff": "file" },
});
const licenses = new Set();
for (const name of [
  "react",
  "react-dom",
  "scheduler",
  "mammoth",
  "pdfjs-dist",
  "papaparse",
  "lucide-react",
  "@fontsource/source-serif-4",
  "@fontsource/ibm-plex-sans",
]) {
  for (const file of [
    "LICENSE",
    "LICENSE.txt",
    "LICENSE.md",
    "LICENSE-MIT",
    "OFL.txt",
  ]) {
    try {
      licenses.add(
        name +
          "\n" +
          (await readFile("node_modules/" + name + "/" + file, "utf8")),
      );
      break;
    } catch {}
  }
}
await writeFile("dist/third-party.txt", [...licenses].join("\n\n"));
