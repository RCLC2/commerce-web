import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";

const directory = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(directory, "../..");
const sourceDirectory = path.join(directory, "src");

const outDirArgIndex = process.argv.indexOf("--out-dir");
const outputDirectory =
  outDirArgIndex !== -1 && process.argv[outDirArgIndex + 1]
    ? path.resolve(root, process.argv[outDirArgIndex + 1])
    : path.join(root, "output/architecture-site");
const assetsDirectory = path.join(outputDirectory, "assets");

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(assetsDirectory, { recursive: true });

const browserBuild = await build({
  absWorkingDir: root,
  entryPoints: [path.join(sourceDirectory, "client.tsx")],
  outfile: path.join(assetsDirectory, "architecture.js"),
  bundle: true,
  tsconfig: path.join(directory, "tsconfig.json"),
  target: "es2022",
  platform: "browser",
  format: "iife",
  minifyWhitespace: true,
  minifySyntax: true,
  define: {
    "process.env.NODE_ENV": '"production"',
  },
  legalComments: "linked",
  metafile: true,
});

if (Object.keys(browserBuild.metafile.inputs).some((name) => name.includes("node_modules/next/"))) {
  throw new Error("Standalone architecture site must not include the Next.js runtime.");
}

const stylesPath = path.join(sourceDirectory, "styles.css");
const stylesSource = await readFile(stylesPath, "utf8");
const processedCss = await postcss([
  tailwindcss({ base: sourceDirectory, optimize: { minify: true } }),
]).process(stylesSource, { from: stylesPath });

await writeFile(path.join(assetsDirectory, "architecture.css"), processedCss.css);

const indexHtml = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>Commerce System Architecture</title>
    <link
      rel="stylesheet"
      as="style"
      crossorigin="anonymous"
      href="https://cdn.jsdelivr.net/gh/wanteddev/wanted-sans@v1.0.3/packages/wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.min.css"
    />
    <link
      rel="icon"
      type="image/svg+xml"
      href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%230066FF'/%3E%3Ccircle cx='10' cy='10' r='3' fill='%23ffffff'/%3E%3Ccircle cx='22' cy='10' r='3' fill='%23ffffff' fill-opacity='0.85'/%3E%3Ccircle cx='16' cy='22' r='3' fill='%23ffffff'/%3E%3Cpath d='M12 11.5 L15 19.5 M20 11.5 L17 19.5 M13 10 L19 10' stroke='%23ffffff' stroke-width='1.6' stroke-opacity='0.8'/%3E%3C/svg%3E"
    />
    <link rel="stylesheet" href="./assets/architecture.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="./assets/architecture.js" defer></script>
  </body>
</html>
`;

await writeFile(path.join(outputDirectory, "index.html"), indexHtml);
await writeFile(path.join(outputDirectory, ".nojekyll"), "");

console.log(`Built static architecture site to ${path.relative(root, outputDirectory)}/`);
