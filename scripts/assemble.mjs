// Assembles the loadable extension:
//   dist/        → Firefox build (bundled scripts + Next.js export + manifest + icon)
//   dist-chrome/ → Chrome build (same files, Chrome manifest + PNG icons)
import {
  cpSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { extname, join } from "node:path";

// Chrome refuses to load an extension whose root holds a name starting with "_".
const NEXT_DIR = "_next";
const RENAMED_NEXT_DIR = "next";
const TEXT_EXTENSIONS = new Set([".html", ".js", ".css"]);
const CHROME_DIR = "dist-chrome";
const CHROME_ICONS = { 48: "icon-48.png", 96: "icon-96.png", 128: "icon-128.png" };

mkdirSync("dist", { recursive: true });

if (!existsSync("out")) {
  console.error("✗ out/ not found — run `npm run build:ui` first.");
  process.exit(1);
}

function listTextFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && TEXT_EXTENSIONS.has(extname(entry.name)))
    .map((entry) => join(entry.parentPath, entry.name));
}

function renameNextDir(dir) {
  rmSync(join(dir, RENAMED_NEXT_DIR), { recursive: true, force: true });
  renameSync(join(dir, NEXT_DIR), join(dir, RENAMED_NEXT_DIR));
  for (const file of listTextFiles(dir)) {
    const text = readFileSync(file, "utf8");
    writeFileSync(file, text.replaceAll(`/${NEXT_DIR}/`, `/${RENAMED_NEXT_DIR}/`));
  }
}

function toChromeManifest(manifest) {
  const { browser_specific_settings: _gecko, background, ...rest } = manifest;
  return {
    ...rest,
    icons: CHROME_ICONS,
    background: { service_worker: background.scripts[0] },
    action: { ...rest.action, default_icon: { 48: CHROME_ICONS[48], 96: CHROME_ICONS[96] } },
  };
}

// Copy the Next export (popup.html, options.html, _next/, ...) into dist/.
for (const entry of readdirSync("out")) {
  cpSync(`out/${entry}`, `dist/${entry}`, { recursive: true });
}
renameNextDir("dist");

// Firefox: manifest + icon at the extension root.
copyFileSync("manifest.json", "dist/manifest.json");
copyFileSync("assets/icon.svg", "dist/icon.svg");

// Chrome: same files, Chrome manifest, PNG icons (Chrome does not accept SVG icons).
rmSync(CHROME_DIR, { recursive: true, force: true });
cpSync("dist", CHROME_DIR, { recursive: true });
rmSync(join(CHROME_DIR, "icon.svg"));
for (const icon of Object.values(CHROME_ICONS)) {
  copyFileSync(`assets/${icon}`, join(CHROME_DIR, icon));
}
const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
writeFileSync(join(CHROME_DIR, "manifest.json"), `${JSON.stringify(toChromeManifest(manifest), null, 2)}\n`);

console.log("✓ Firefox build → dist/ (about:debugging → Load Temporary Add-on → dist/manifest.json)");
console.log(`✓ Chrome build → ${CHROME_DIR}/ (chrome://extensions → Load unpacked → ${CHROME_DIR}/)`);
