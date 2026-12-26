import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  buildFrontendAssets,
  createFrontendBuildEnvironment,
  DEFAULT_CLOUDFLARE_WORKER_URL,
  DEFAULT_NEON_AUTH_URL,
  DEFAULT_CLOUD_API_URL
} from "./build-assets.mjs";

test("creates matching production frontend endpoints from verified defaults", () => {
  const env = createFrontendBuildEnvironment({});
  assert.equal(env.VITE_NEON_AUTH_URL, DEFAULT_NEON_AUTH_URL);
  assert.equal(env.VITE_CLOUD_API_URL, DEFAULT_CLOUD_API_URL);
  assert.equal(env.VITE_AUTH_SOCIAL_PROVIDERS, "discord");
  assert.equal(
    env.VITE_MULTIPLAYER_URL,
    new URL(DEFAULT_CLOUDFLARE_WORKER_URL).origin.replace("https://", "wss://") + "/lobby"
  );
  assert.equal(
    env.VITE_VOICE_SIGNALING_URL,
    new URL(DEFAULT_CLOUDFLARE_WORKER_URL).origin.replace("https://", "wss://") + "/voice"
  );
});


test("keeps non-production Cloudflare branch previews offline from live services", () => {
  const env = createFrontendBuildEnvironment({
    WORKERS_CI_BRANCH: "feat/chibi-blocky-world-art",
    CLOUDFLARE_WORKER_URL: DEFAULT_CLOUDFLARE_WORKER_URL,
    NEON_AUTH_URL: DEFAULT_NEON_AUTH_URL,
    CLOUD_API_URL: DEFAULT_CLOUD_API_URL,
    AUTH_SOCIAL_PROVIDERS: "discord"
  });

  for (const key of [
    "VITE_NEON_AUTH_URL",
    "VITE_CLOUD_API_URL",
    "VITE_AUTH_SOCIAL_PROVIDERS",
    "VITE_MULTIPLAYER_URL",
    "VITE_VOICE_SIGNALING_URL"
  ]) {
    assert.equal(env[key], "", key + " must not target Production in a branch Preview");
  }
});

test("keeps production endpoints enabled for the configured main build branch", () => {
  const env = createFrontendBuildEnvironment({ WORKERS_CI_BRANCH: "main" });
  assert.equal(env.VITE_NEON_AUTH_URL, DEFAULT_NEON_AUTH_URL);
  assert.equal(env.VITE_CLOUD_API_URL, DEFAULT_CLOUD_API_URL);
  assert.equal(env.VITE_AUTH_SOCIAL_PROVIDERS, "discord");
});

test("does not forward deployment or storage secrets to frontend npm processes", () => {
  const env = createFrontendBuildEnvironment({
    PATH: "/usr/bin",
    ASDF_DIR: "/opt/buildhome/.asdf",
    ASDF_DATA_DIR: "/opt/buildhome/.asdf",
    HOME: "/tmp/build-user",
    CI: "true",
    CLOUDFLARE_WORKER_URL: DEFAULT_CLOUDFLARE_WORKER_URL,
    NEON_AUTH_URL: DEFAULT_NEON_AUTH_URL,
    CLOUD_API_URL: DEFAULT_CLOUD_API_URL,
    AUTH_SOCIAL_PROVIDERS: "discord",
    CLOUDFLARE_API_TOKEN: "cloudflare-secret",
    POCKET_WORLDS_CF_API_TOKEN: "cloudflare-secret",
    AWS_SECRET_ACCESS_KEY: "storage-secret",
    AWS_ACCESS_KEY_ID: "storage-id",
    NEON_API_KEY: "neon-secret",
    VITE_PRIVATE_KEY: "must-not-be-forwarded",
    NPM_CONFIG_USERCONFIG: "/tmp/private-npmrc"
  });

  assert.equal(env.PATH, "/usr/bin");
  assert.equal(env.ASDF_DIR, "/opt/buildhome/.asdf");
  assert.equal(env.ASDF_DATA_DIR, "/opt/buildhome/.asdf");
  assert.equal(env.HOME, "/tmp/build-user");
  assert.equal(env.CI, "true");
  for (const key of [
    "CLOUDFLARE_API_TOKEN",
    "POCKET_WORLDS_CF_API_TOKEN",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_ACCESS_KEY_ID",
    "NEON_API_KEY",
    "VITE_PRIVATE_KEY",
    "NPM_CONFIG_USERCONFIG"
  ]) {
    assert.equal(env[key], undefined, key + " must not reach frontend npm scripts");
  }
});

test("uses explicit production overrides consistently", () => {
  const env = createFrontendBuildEnvironment({
    CLOUDFLARE_WORKER_URL: "https://astrix-pocket-worlds.chillchill1825.workers.dev",
    NEON_AUTH_URL: "https://auth.example.com/pocket-worlds/auth",
    CLOUD_API_URL: "https://api.example.com",
    AUTH_SOCIAL_PROVIDERS: "discord,google"
  });
  assert.equal(env.VITE_NEON_AUTH_URL, "https://auth.example.com/pocket-worlds/auth");
  assert.equal(env.VITE_CLOUD_API_URL, "https://api.example.com");
  assert.equal(env.VITE_AUTH_SOCIAL_PROVIDERS, "discord,google");
  assert.equal(env.VITE_MULTIPLAYER_URL, "wss://astrix-pocket-worlds.chillchill1825.workers.dev/lobby");
  assert.equal(env.VITE_VOICE_SIGNALING_URL, "wss://astrix-pocket-worlds.chillchill1825.workers.dev/voice");
});

test("rejects insecure or path-based Worker origins", () => {
  assert.throws(
    () => createFrontendBuildEnvironment({ CLOUDFLARE_WORKER_URL: "http://astrix-pocket-worlds.workers.dev" }),
    /must use HTTPS/
  );
  assert.throws(
    () => createFrontendBuildEnvironment({ CLOUDFLARE_WORKER_URL: "https://astrix-pocket-worlds.workers.dev/game" }),
    /origin without a path/
  );
});

test("rejects a workers.dev hostname that does not match Wrangler's Worker name", () => {
  assert.throws(
    () => createFrontendBuildEnvironment({ CLOUDFLARE_WORKER_URL: "https://astrix-pocket-worlds-realtime.chillchill1825.workers.dev" }),
    /does not match/
  );
});

test("rejects unrecognized provider allowlists", () => {
  assert.throws(
    () => createFrontendBuildEnvironment({ AUTH_SOCIAL_PROVIDERS: "discord;google" }),
    /comma-separated allowlist/
  );
});

test("builds and stages the game shell into Wrangler's ignored Assets directory", () => {
  const temporaryRoot = mkdtempSync(path.join(os.tmpdir(), "pocket-worlds-assets-"));
  const workerRoot = path.join(temporaryRoot, "server", "cloudflare");
  const frontendRoot = path.join(temporaryRoot, "frontend");
  const viteBin = path.join(frontendRoot, "node_modules", ".bin", "vite");
  const outputRoot = path.join(workerRoot, "public");
  const calls = [];

  try {
    mkdirSync(workerRoot, { recursive: true });
    mkdirSync(path.dirname(viteBin), { recursive: true });
    mkdirSync(outputRoot, { recursive: true });
    writeFileSync(path.join(frontendRoot, "package.json"), "{}");
    writeFileSync(path.join(frontendRoot, "package-lock.json"), "{}");
    writeFileSync(viteBin, "");
    writeFileSync(path.join(outputRoot, "stale-file.txt"), "stale");

    const result = buildFrontendAssets({
      workerRoot,
      sourceEnvironment: {},
      runner(command, args, options) {
        calls.push({ command, args, cwd: options.cwd, env: options.env });
        mkdirSync(path.join(frontendRoot, "dist", "assets"), { recursive: true });
        writeFileSync(path.join(frontendRoot, "dist", "index.html"), "<title>ASTRIX</title>");
        writeFileSync(path.join(frontendRoot, "dist", "assets", "app.js"), "console.log('ok')");
        return { status: 0 };
      }
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].args.at(-2), "run");
    assert.equal(calls[0].args.at(-1), "build");
    assert.equal(calls[0].cwd, frontendRoot);
    assert.equal(calls[0].env.VITE_AUTH_SOCIAL_PROVIDERS, "discord");
    assert.equal(result.publicRoot, outputRoot);
    assert.equal(readFileSync(path.join(outputRoot, "index.html"), "utf8"), "<title>ASTRIX</title>");
    assert.equal(readFileSync(path.join(outputRoot, "assets", "app.js"), "utf8"), "console.log('ok')");
    assert.equal(existsSync(path.join(outputRoot, "stale-file.txt")), false);
  } finally {
    rmSync(temporaryRoot, { recursive: true, force: true });
  }
});

test("installs frontend dependencies when the Vite toolchain is absent", () => {
  const temporaryRoot = mkdtempSync(path.join(os.tmpdir(), "pocket-worlds-install-"));
  const workerRoot = path.join(temporaryRoot, "server", "cloudflare");
  const frontendRoot = path.join(temporaryRoot, "frontend");
  const calls = [];

  try {
    mkdirSync(workerRoot, { recursive: true });
    mkdirSync(frontendRoot, { recursive: true });
    writeFileSync(path.join(frontendRoot, "package.json"), "{}");
    writeFileSync(path.join(frontendRoot, "package-lock.json"), "{}");

    buildFrontendAssets({
      workerRoot,
      sourceEnvironment: {},
      runner(command, args, options) {
        calls.push({ args, cwd: options.cwd });
        if (args[0] === "ci") {
          mkdirSync(path.join(frontendRoot, "node_modules", ".bin"), { recursive: true });
          writeFileSync(path.join(frontendRoot, "node_modules", ".bin", "vite"), "");
        } else {
          mkdirSync(path.join(frontendRoot, "dist"), { recursive: true });
          writeFileSync(path.join(frontendRoot, "dist", "index.html"), "<title>ASTRIX</title>");
        }
        return { status: 0 };
      }
    });

    const installCall = calls.find((call) => call.args.includes("ci"));
    assert.ok(installCall);
    assert.ok(installCall.args.includes("--ignore-scripts"));
    assert.equal(calls.some((call) => call.args.includes("build")), true);
  } finally {
    rmSync(temporaryRoot, { recursive: true, force: true });
  }
});

test("bypasses the asdf npm shim while isolating npm lifecycle scripts and credentials", () => {
  const temporaryRoot = mkdtempSync(path.join(os.tmpdir(), "pocket-worlds-isolated-home-"));
  const workerRoot = path.join(temporaryRoot, "server", "cloudflare");
  const frontendRoot = path.join(temporaryRoot, "frontend");
  const viteBin = path.join(frontendRoot, "node_modules", ".bin", "vite");
  const publicRoot = path.join(workerRoot, "public");
  const asdfRoot = path.join(temporaryRoot, "asdf");
  const asdfShimDirectory = path.join(asdfRoot, "plugins", "nodejs", "shims");
  const asdfShimPath = asdfShimDirectory +
    path.delimiter + path.join(path.sep, "usr", "bin");
  const nodeBinDirectory = path.dirname(process.execPath);
  const npmCliPath = [
    path.resolve(nodeBinDirectory, "../lib/node_modules/npm/bin/npm-cli.js"),
    path.resolve(nodeBinDirectory, "../node_modules/npm/bin/npm-cli.js"),
    path.resolve(nodeBinDirectory, "../share/nodejs/npm/bin/npm-cli.js")
  ].find(existsSync);
  assert.ok(npmCliPath, "the active Node installation must contain npm-cli.js");
  let isolatedHome = "";
  const configContents = [];

  try {
    mkdirSync(path.dirname(viteBin), { recursive: true });
    mkdirSync(asdfShimDirectory, { recursive: true });
    mkdirSync(publicRoot, { recursive: true });
    writeFileSync(path.join(frontendRoot, "package.json"), "{}");
    writeFileSync(path.join(frontendRoot, "package-lock.json"), "{}");
    writeFileSync(viteBin, "");

    buildFrontendAssets({
      workerRoot,
      sourceEnvironment: {
        PATH: asdfShimPath,
        HOME: "/private/deploy-home",
        USERPROFILE: "/private/deploy-profile",
        NPM_CONFIG_USERCONFIG: "/private/deploy-home/.npmrc",
        NPM_CONFIG_GLOBALCONFIG: "/private/global.npmrc",
        CLOUDFLARE_API_TOKEN: "must-not-reach-npm",
        NEON_API_KEY: "must-not-reach-npm"
      },
      runner(command, args, options) {
        assert.equal(command, process.execPath);
        assert.equal(args[0], npmCliPath);
        assert.equal(options.env.PATH.split(path.delimiter)[0], nodeBinDirectory);
        isolatedHome = options.env.HOME;
        assert.equal(options.env.HOME, options.env.USERPROFILE);
        assert.notEqual(options.env.HOME, "/private/deploy-home");
        assert.equal(realpathSync(path.join(options.env.HOME, ".asdf")), asdfRoot);
        assert.notEqual(options.env.NPM_CONFIG_USERCONFIG, "/private/deploy-home/.npmrc");
        assert.notEqual(options.env.NPM_CONFIG_GLOBALCONFIG, "/private/global.npmrc");
        assert.equal(options.env.CLOUDFLARE_API_TOKEN, undefined);
        assert.equal(options.env.NEON_API_KEY, undefined);
        configContents.push(readFileSync(options.env.NPM_CONFIG_USERCONFIG, "utf8"));
        configContents.push(readFileSync(options.env.NPM_CONFIG_GLOBALCONFIG, "utf8"));
        assert.ok(args.includes("--userconfig"));
        assert.ok(args.includes("--globalconfig"));
        mkdirSync(path.join(frontendRoot, "dist"), { recursive: true });
        writeFileSync(path.join(frontendRoot, "dist", "index.html"), "<title>ASTRIX</title>");
        return { status: 0 };
      }
    });

    assert.ok(isolatedHome);
    assert.deepEqual(configContents, ["", ""]);
    assert.equal(existsSync(isolatedHome), false);
  } finally {
    rmSync(temporaryRoot, { recursive: true, force: true });
  }
});

test("preserves the previously staged assets when the frontend build fails", () => {
  const temporaryRoot = mkdtempSync(path.join(os.tmpdir(), "pocket-worlds-failed-build-"));
  const workerRoot = path.join(temporaryRoot, "server", "cloudflare");
  const frontendRoot = path.join(temporaryRoot, "frontend");
  const viteBin = path.join(frontendRoot, "node_modules", ".bin", "vite");
  const outputRoot = path.join(workerRoot, "public");

  try {
    mkdirSync(path.dirname(viteBin), { recursive: true });
    mkdirSync(outputRoot, { recursive: true });
    writeFileSync(path.join(frontendRoot, "package.json"), "{}");
    writeFileSync(path.join(frontendRoot, "package-lock.json"), "{}");
    writeFileSync(viteBin, "");
    writeFileSync(path.join(outputRoot, "index.html"), "previous-good-build");

    assert.throws(() => buildFrontendAssets({
      workerRoot,
      sourceEnvironment: {},
      runner() {
        return { status: 1 };
      }
    }), /Command failed/);
    assert.equal(readFileSync(path.join(outputRoot, "index.html"), "utf8"), "previous-good-build");
  } finally {
    rmSync(temporaryRoot, { recursive: true, force: true });
  }
});
