// Zips the built extensions: dist/ → twitter-enhanced.zip (AMO) and
// dist-chrome/ → twitter-enhanced-chrome.zip (Chrome Web Store).
// Shells out to `zip` on *nix / `Compress-Archive` on Windows.
import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { platform } from "node:os";

const TARGETS = [
  { dir: "dist", out: "twitter-enhanced.zip" },
  { dir: "dist-chrome", out: "twitter-enhanced-chrome.zip" },
];

function zipDir({ dir, out }) {
  rmSync(out, { force: true });
  if (platform() === "win32") {
    execSync(
      `powershell -NoProfile -Command "Compress-Archive -Path ${dir}/* -DestinationPath ${out} -Force"`,
      { stdio: "inherit" }
    );
  } else {
    execSync(`cd ${dir} && zip -r -FS ../${out} . && cd ..`, { stdio: "inherit", shell: "/bin/bash" });
  }
  console.log(`✓ packaged → ${out}`);
}

for (const target of TARGETS) {
  if (!existsSync(`${target.dir}/manifest.json`)) {
    console.error(`✗ ${target.dir}/ not built — run \`npm run build\` first.`);
    process.exit(1);
  }
  try {
    zipDir(target);
  } catch (e) {
    console.error(`✗ zip of ${target.dir}/ failed:`, e.message);
    process.exit(1);
  }
}
