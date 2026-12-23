import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const DEFAULT_CLOUDFLARE_WORKER_URL =
  "https://astrix-pocket-worlds.chillchill1825.workers.dev";
export const DEFAULT_NEON_AUTH_URL =
  "https://ep-lucky-frog-bic4q1rn.neonauth.c-5.ap-southeast-1.aws.neon.tech/pocket_worlds/auth";
export const DEFAULT_CLOUD_API_URL =
  "https://br-rough-cloud-biqpzwcx-worldapi.compute.c-5.ap-southeast-1.aws.neon.tech";

// Only pass ordinary platform/runtime settings to the frontend build process.
// Wrangler deploy credentials, Neon storage credentials, GitHub tokens and
// arbitrary VITE_/NPM_CONFIG_ variables must never reach npm lifecycle scripts.
const SAFE_FRONTEND_ENV_KEYS = [
  "PATH",
  "ASDF_DIR",
  "ASDF_DATA_DIR",
  "HOME",
  "USERPROFILE",
  "SystemRoot",
  "WINDIR",
  "TEMP",
  "TMP",
  "TMPDIR",
  "CI",
  "NODE_ENV",
  "LANG",
  "LC_ALL",
  "LC_CTYPE",
  "TZ",
  "ComSpec",
  "PATHEXT"
];

function requireHttpsUrl(value, label, { originOnly = false } = {}) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(label + " must be a valid absolute URL.");
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    throw new Error(label + " must use HTTPS and must not include credentials.");
  }
  if (originOnly && (parsed.pathname !== "/" || parsed.search || parsed.hash)) {
    throw new Error(label + " must be an origin without a path, query or fragment.");
  }
  return parsed;
}

export function createFrontendBuildEnvironment(source = process.env) {
  const safeEnvironment = {};
  for (const key of SAFE_FRONTEND_ENV_KEYS) {
    if (typeof source[key] === "string") safeEnvironment[key] = source[key];
  }

  // Cloudflare Workers Builds exposes the source branch to Preview build commands.
  // The frontend embeds VITE_* endpoints at build time, which are separate from
  // Wrangler's runtime [previews.vars]. Never let a non-production branch embed
  // the live Neon Auth/API or the production Worker URL into its static bundle.
  const workersCiBranch = String(source.WORKERS_CI_BRANCH || "").trim();
  if (workersCiBranch && workersCiBranch !== "main") {
    return {
      ...safeEnvironment,
      VITE_NEON_AUTH_URL: "",
      VITE_CLOUD_API_URL: "",
      VITE_AUTH_SOCIAL_PROVIDERS: "",
      VITE_MULTIPLAYER_URL: "",
      VITE_VOICE_SIGNALING_URL: ""
    };
  }

  const workerUrl = String(
    source.CLOUDFLARE_WORKER_URL || DEFAULT_CLOUDFLARE_WORKER_URL
  ).trim();
  const authUrl = String(source.NEON_AUTH_URL || DEFAULT_NEON_AUTH_URL).trim();
  const cloudApiUrl = String(source.CLOUD_API_URL || DEFAULT_CLOUD_API_URL).trim();
  const providers = String(source.AUTH_SOCIAL_PROVIDERS || "discord").trim();

  const worker = requireHttpsUrl(workerUrl, "CLOUDFLARE_WORKER_URL", { originOnly: true });
  const auth = requireHttpsUrl(authUrl, "NEON_AUTH_URL");
  const cloudApi = requireHttpsUrl(cloudApiUrl, "CLOUD_API_URL");

  if (!providers || providers.length > 128 || !/^[a-z]+(?:,[a-z]+)*$/.test(providers)) {
    throw new Error("AUTH_SOCIAL_PROVIDERS must be a comma-separated allowlist of provider IDs.");
  }

  const host = worker.host;
  const workerSlug = host.split(".")[0];
  if (host.endsWith(".workers.dev") && workerSlug !== "astrix-pocket-worlds") {
    throw new Error("CLOUDFLARE_WORKER_URL does not match the configured astrix-pocket-worlds Worker service.");
  }

  return {
    ...safeEnvironment,
    VITE_NEON_AUTH_URL: auth.toString().replace(/\/$/, ""),
    VITE_CLOUD_API_URL: cloudApi.toString().replace(/\/$/, ""),
    VITE_AUTH_SOCIAL_PROVIDERS: providers,
    VITE_MULTIPLAYER_URL: "wss://" + host + "/lobby",
    VITE_VOICE_SIGNALING_URL: "wss://" + host + "/voice"
  };
}

function resolveNpmCliPath(execPath = process.execPath) {
  const nodeBinDirectory = path.dirname(execPath);
  const candidates = [
    path.resolve(nodeBinDirectory, "../lib/node_modules/npm/bin/npm-cli.js"),
    path.resolve(nodeBinDirectory, "../node_modules/npm/bin/npm-cli.js"),
    path.resolve(nodeBinDirectory, "../share/nodejs/npm/bin/npm-cli.js")
  ];
  return candidates.find((candidate) => existsSync(candidate));
}

function resolveLegacyAsdfRoot(source = process.env) {
  for (const key of ["ASDF_DIR", "ASDF_DATA_DIR"]) {
    if (typeof source[key] === "string" && source[key].trim()) {
      return source[key];
    }
  }

  if (typeof source.PATH !== "string" || !source.PATH) return undefined;
  const pluginShimSuffix =
    path.sep + "plugins" + path.sep + "nodejs" + path.sep + "shims";
  const coreShimSuffix = path.sep + "shims";

  for (const entry of source.PATH.split(path.delimiter)) {
    if (!entry) continue;
    const resolvedEntry = path.resolve(entry);
    if (resolvedEntry.endsWith(pluginShimSuffix)) {
      return resolvedEntry.slice(0, -pluginShimSuffix.length) || undefined;
    }
    if (resolvedEntry.endsWith(coreShimSuffix)) {
      const dataDirectory = resolvedEntry.slice(0, -coreShimSuffix.length);
      if (dataDirectory && existsSync(path.join(dataDirectory, "plugins", "nodejs"))) {
        return dataDirectory;
      }
    }
  }
  return undefined;
}

function runNpm(args, cwd, env, runner) {
  const npmCliPath = resolveNpmCliPath();
  const command = npmCliPath ? process.execPath :
    (process.platform === "win32" ? "npm.cmd" : "npm");
  const commandArgs = npmCliPath ? [npmCliPath, ...args] : args;
  const result = runner(command, commandArgs, { cwd, env, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error("Command failed: npm " + args.join(" ") +
      " (exit " + String(result.status) + ").");
  }
}

/**
 * Build the Vite frontend and stage it beside Wrangler's configured Assets
 * directory. This runs from Wrangler's [build] command so Cloudflare Git Builds,
 * local Wrangler deployments and GitHub Actions all use the same asset path.
 */
export function buildFrontendAssets({
  workerRoot = path.dirname(fileURLToPath(import.meta.url)),
  sourceEnvironment = process.env,
  runner = spawnSync
} = {}) {
  const resolvedWorkerRoot = path.resolve(workerRoot);
  const frontendRoot = path.resolve(resolvedWorkerRoot, "../../frontend");
  const distRoot = path.join(frontendRoot, "dist");
  const publicRoot = path.resolve(resolvedWorkerRoot, "public");

  if (!existsSync(path.join(frontendRoot, "package.json")) ||
      !existsSync(path.join(frontendRoot, "package-lock.json"))) {
    throw new Error("Could not locate the frontend package and lock files.");
  }
  if (publicRoot === resolvedWorkerRoot ||
      !publicRoot.startsWith(resolvedWorkerRoot + path.sep)) {
    throw new Error("Resolved Workers Assets directory is outside the Worker project.");
  }

  const isolatedNpmHome = mkdtempSync(path.join(tmpdir(), "astrix-frontend-build-home-"));
  const userNpmConfig = path.join(isolatedNpmHome, ".npmrc");
  const globalNpmConfig = path.join(isolatedNpmHome, "npmrc-global");
  writeFileSync(userNpmConfig, "", { flag: "wx" });
  writeFileSync(globalNpmConfig, "", { flag: "wx" });

  // Some legacy asdf-nodejs shims still resolve the core installation through
  // $HOME/.asdf even when ASDF_* variables are present. Link only the toolchain
  // directory into the disposable HOME (never its npm config files/credentials).
  const legacyAsdfRoot = resolveLegacyAsdfRoot(sourceEnvironment);
  if (legacyAsdfRoot && existsSync(legacyAsdfRoot)) {
    symlinkSync(
      legacyAsdfRoot,
      path.join(isolatedNpmHome, ".asdf"),
      process.platform === "win32" ? "junction" : "dir"
    );
  }

  const buildEnvironment = {
    ...createFrontendBuildEnvironment(sourceEnvironment),
    // npm lifecycle scripts run as arbitrary package code. Give them an empty
    // home/config instead of the deploy runner's ~/.npmrc or global npm config.
    HOME: isolatedNpmHome,
    USERPROFILE: isolatedNpmHome,
    NPM_CONFIG_USERCONFIG: userNpmConfig,
    NPM_CONFIG_GLOBALCONFIG: globalNpmConfig
  };

  // Put the active Node installation first so npm/node subprocesses bypass
  // version-manager shims that may depend on the real HOME. Invoke npm-cli.js
  // directly below; HOME and npm config files remain isolated from credentials.
  const nodeBinDirectory = path.dirname(process.execPath);
  const pathEntries = String(buildEnvironment.PATH || "").split(path.delimiter)
    .filter((entry) => entry && path.resolve(entry) !== path.resolve(nodeBinDirectory));
  buildEnvironment.PATH = [nodeBinDirectory, ...pathEntries].join(path.delimiter);

  try {
    if (!existsSync(path.join(frontendRoot, "node_modules", ".bin", "vite"))) {
      runNpm(["--userconfig", userNpmConfig, "--globalconfig", globalNpmConfig,
        "ci", "--ignore-scripts", "--no-audit", "--no-fund"], frontendRoot, buildEnvironment, runner);
    }
    runNpm(["--userconfig", userNpmConfig, "--globalconfig", globalNpmConfig,
      "run", "build"], frontendRoot, buildEnvironment, runner);
  } finally {
    rmSync(isolatedNpmHome, { recursive: true, force: true });
  }

  const indexHtml = path.join(distRoot, "index.html");
  if (!existsSync(indexHtml)) {
    throw new Error("The frontend build did not produce dist/index.html.");
  }

  // Stage on the same filesystem, then swap directories. If the final rename
  // fails, restore the last known-good Assets directory before failing deploy.
  const stagingRoot = mkdtempSync(path.join(path.dirname(publicRoot), ".public-staging-"));
  let stagingInstalled = false;
  let backupRoot = null;
  try {
    cpSync(distRoot, stagingRoot, { recursive: true });
    if (!existsSync(path.join(stagingRoot, "index.html"))) {
      throw new Error("Failed to stage the game shell for Cloudflare Workers Assets.");
    }

    if (existsSync(publicRoot)) {
      backupRoot = publicRoot + ".backup-" + process.pid + "-" + randomUUID();
      renameSync(publicRoot, backupRoot);
    }

    try {
      renameSync(stagingRoot, publicRoot);
      stagingInstalled = true;
    } catch (error) {
      if (backupRoot && existsSync(backupRoot) && !existsSync(publicRoot)) {
        renameSync(backupRoot, publicRoot);
        backupRoot = null;
      }
      throw error;
    }

    if (backupRoot) {
      rmSync(backupRoot, { recursive: true, force: true });
      backupRoot = null;
    }
  } finally {
    if (!stagingInstalled) rmSync(stagingRoot, { recursive: true, force: true });
  }

  return { frontendRoot, distRoot, publicRoot };
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";
if (invokedPath === import.meta.url) {
  try {
    const paths = buildFrontendAssets();
    process.stdout.write("Staged the Pocket Worlds frontend in " + paths.publicRoot + "\n");
  } catch (error) {
    process.stderr.write(String(error?.stack || error) + "\n");
    process.exitCode = 1;
  }
}
