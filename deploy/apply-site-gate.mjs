// Adds the password screen, noindex tag and robots.txt to a built dist/ for the Pages deploy.
// Usage: SITE_PASSWORD_HASH=<sha256 hex> node deploy/apply-site-gate.mjs [distDir]
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const hash = (process.env.SITE_PASSWORD_HASH ?? "").trim().toLowerCase();
if (!/^[0-9a-f]{64}$/.test(hash)) {
  console.error("SITE_PASSWORD_HASH must be set to a SHA-256 hex digest; refusing to deploy without the password screen.");
  process.exit(1);
}

const dist = process.argv[2] ?? "dist";
const indexPath = join(dist, "index.html");
const gate = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "site-gate.js"), "utf8").replace("__SITE_PASSWORD_HASH__", hash);

let html = readFileSync(indexPath, "utf8");
const moduleScripts = html.match(/<script type="module"/g)?.length ?? 0;
if (moduleScripts === 0) {
  console.error("No module scripts found in index.html; the build output has changed shape.");
  process.exit(1);
}
html = html.replaceAll('<script type="module"', '<script type="gated-module"');
html = html.replace(
  "</head>",
  `  <meta name="robots" content="noindex, nofollow">\n    <script>${gate}</script>\n  </head>`,
);
writeFileSync(indexPath, html);
writeFileSync(join(dist, "robots.txt"), "User-agent: *\nDisallow: /\n");
console.log(`Site gate applied (${moduleScripts} module script(s) gated).`);
