import { execFileSync, spawn } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import esbuild from 'esbuild';
import ffmpegStatic from 'ffmpeg-static';
import { series, watch } from 'gulp';

const isWindows = process.platform === 'win32';
const bun = isWindows ? 'bun.exe' : 'bun';
const ROOT = process.cwd();
const DIST_DIR = path.resolve(ROOT, 'dist');
const CLIENT_OUTPUT = path.join(DIST_DIR, 'static');
const SERVER_OUTPUT = path.join(DIST_DIR, 'server.js');
const ONEFILE_OUTPUT = path.join(DIST_DIR, 'multiwebmedia.js');
const FFMPEG_BIN_DIR = path.join(DIST_DIR, 'bin');
const FFMPEG_BIN_NAME = isWindows ? 'ffmpeg.exe' : 'ffmpeg';

function copyBundledFfmpeg() {
  const candidates = [process.env.FFMPEG_PATH, ffmpegStatic].filter(
    (value) => typeof value === 'string' && value.length > 0,
  );
  const source = candidates.find((candidate) => existsSync(candidate));
  if (!source) {
    throw new Error(
      '找不到可打包的 ffmpeg：请确认 ffmpeg-static 已安装，或通过 FFMPEG_PATH 指定静态 ffmpeg 二进制路径。',
    );
  }
  const target = path.join(FFMPEG_BIN_DIR, FFMPEG_BIN_NAME);
  mkdirSync(FFMPEG_BIN_DIR, { recursive: true });
  const sourceSize = statSync(source).size;
  if (!existsSync(target) || statSync(target).size !== sourceSize) {
    cpSync(source, target);
  }
  try {
    chmodSync(target, 0o755);
  } catch {
    // Windows does not use POSIX permissions.
  }
  return target;
}

function run(command, args, done) {
  const child = spawn(command, args, { stdio: 'inherit', shell: isWindows });
  child.on('error', done);
  child.on('exit', (code, signal) => {
    if (code === 0) {
      done();
    } else {
      done(new Error(`${command} ${args.join(' ')} exited with ${signal ?? code}`));
    }
  });
  return child;
}

export function cleanDist(done) {
  rmSync(DIST_DIR, { recursive: true, force: true });
  done();
}

export function buildClient(done) {
  run(bun, ['x', 'vite', 'build'], done);
}

export function buildServer(done) {
  // TypeScript 7's tsc binary has no android-arm64 build; Bun bundles the
  // backend instead. Typechecking is run separately via `bun run typecheck`.
  // Output is a self-contained CommonJS bundle (no node_modules needed) that
  // runs under both Bun and Node (Node >=22.5 for node:sqlite).
  // Bun 1.4 on this platform misplaces --outfile; use --outdir + entry-naming.
  run(
    bun,
    [
      'build',
      'server/index.ts',
      '--target',
      'node',
      '--format',
      'cjs',
      '--outdir',
      'dist',
      '--entry-naming',
      'server.js',
      '--sourcemap',
    ],
    (error) => {
      if (error) {
        done(error);
        return;
      }
      try {
        writeFileSync(
          path.join(DIST_DIR, 'package.json'),
          `${JSON.stringify({ private: true, type: 'commonjs' }, null, 2)}\n`,
          'utf8',
        );
        const bundledFfmpeg = copyBundledFfmpeg();
        console.log(`[build] 已打包 ffmpeg：${bundledFfmpeg}`);
        done();
      } catch (writeError) {
        done(writeError);
      }
    },
  );
}

export function watchServer(done) {
  buildServer(() => {
    watch('server/**/*.ts', { ignoreInitial: true }, buildServer);
    done();
  });
}

export function dev(done) {
  const vite = spawn(bun, ['x', 'vite'], { stdio: 'inherit', shell: isWindows });
  const server = spawn(bun, ['--watch', 'server/index.ts'], { stdio: 'inherit', shell: isWindows });

  let closed = false;
  function stop(code = 0) {
    if (closed) return;
    closed = true;
    vite.kill();
    server.kill();
    done();
    if (code !== 0) process.exitCode = code;
  }

  vite.on('exit', (code) => stop(code ?? 0));
  server.on('exit', (code) => stop(code ?? 0));
  process.on('SIGINT', () => stop(0));
  process.on('SIGTERM', () => stop(0));
}

async function bundleOnefile() {
  if (!existsSync(SERVER_OUTPUT) || !existsSync(path.join(CLIENT_OUTPUT, 'index.html'))) {
    throw new Error('找不到 dist/static 或 dist/server.js，请先完成前端与后端构建');
  }

  console.log('[onefile] 正在打包 static 与 server.js ...');
  const stagingDir = mkdtempSync(path.join(os.tmpdir(), 'mwm-standalone-'));
  const archiveFile = path.join(os.tmpdir(), `mwm-standalone-${process.pid}.tar.gz`);

  let payload = '';
  try {
    cpSync(SERVER_OUTPUT, path.join(stagingDir, 'server.js'));
    cpSync(path.join(DIST_DIR, 'package.json'), path.join(stagingDir, 'package.json'));
    cpSync(CLIENT_OUTPUT, path.join(stagingDir, 'static'), { recursive: true });
    if (existsSync(FFMPEG_BIN_DIR)) {
      cpSync(FFMPEG_BIN_DIR, path.join(stagingDir, 'bin'), { recursive: true });
    }
    execFileSync('tar', ['-czf', archiveFile, '-C', stagingDir, '.']);
    payload = readFileSync(archiveFile).toString('base64');
  } finally {
    rmSync(stagingDir, { recursive: true, force: true });
    rmSync(archiveFile, { force: true });
  }

  const bootstrap = `
    import fs from "node:fs";
    import os from "node:os";
    import path from "node:path";
    import crypto from "node:crypto";
    import { spawn } from "node:child_process";

    const payload = __STANDALONE_PAYLOAD__;

    const hash = crypto
      .createHash("sha256")
      .update(payload)
      .digest("hex")
      .slice(0, 16);

    const runtimeDir = path.join(
      os.tmpdir(),
      "multiwebmedia-standalone-" + hash
    );

    const serverFile = path.join(runtimeDir, "server.js");
    const staticDir = path.join(runtimeDir, "static");
    const launchCwd = process.cwd();
    const executableDir =
      typeof __dirname === "string" && __dirname
        ? __dirname
        : path.dirname(path.resolve(process.argv[1] || "multiwebmedia.js"));
    const runtime = process.execPath;

    function startServer() {
      const child = spawn(
        runtime,
        [serverFile],
        {
          cwd: launchCwd,
          env: Object.assign({}, process.env, {
            NODE_ENV: "production",
            CLIENT_DIR: process.env.CLIENT_DIR || staticDir,
            DATA_DIR: process.env.DATA_DIR || path.join(executableDir, "data")
          }),
          stdio: "inherit"
        }
      );

      child.on("error", error => {
        console.error("启动失败：", error);
        process.exit(1);
      });

      child.on("exit", (code, signal) => {
        if (signal) {
          process.kill(process.pid, signal);
        } else {
          process.exit(code ?? 0);
        }
      });
    }

    function extract() {
      if (fs.existsSync(serverFile) && fs.existsSync(path.join(staticDir, "index.html"))) {
        startServer();
        return;
      }

      if (fs.existsSync(runtimeDir)) {
        fs.rmSync(runtimeDir, { recursive: true, force: true });
      }
      fs.mkdirSync(runtimeDir, { recursive: true });

      const archive = path.join(
        os.tmpdir(),
        "multiwebmedia-" + hash + ".tar.gz"
      );

      fs.writeFileSync(
        archive,
        Buffer.from(payload, "base64")
      );

      const child = spawn(
        "tar",
        ["-xzf", archive, "-C", runtimeDir],
        { stdio: "inherit" }
      );

      child.on("error", error => {
        console.error("解压失败：", error);
        process.exit(1);
      });

      child.on("exit", code => {
        fs.rmSync(archive, { force: true });

        if (code !== 0) {
          console.error("解压失败，退出码：", code);
          process.exit(code || 1);
          return;
        }

        startServer();
      });
    }

    extract();
  `;

  mkdirSync(DIST_DIR, { recursive: true });

  await esbuild.build({
    stdin: {
      contents: bootstrap,
      resolveDir: ROOT,
      sourcefile: 'standalone-bootstrap.js',
      loader: 'js',
    },
    outfile: ONEFILE_OUTPUT,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node18',
    minify: false,
    define: {
      __STANDALONE_PAYLOAD__: JSON.stringify(payload),
    },
    legalComments: 'none',
  });

  console.log('[onefile] 注入 .env 加载逻辑 ...');
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'inject-env.cjs'), ONEFILE_OUTPUT], {
    stdio: 'inherit',
  });

  console.log('[onefile] 使用 terser 压缩单文件 ...');
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'minify-js.js'), path.basename(ONEFILE_OUTPUT)], {
    stdio: 'inherit',
  });

  const size = statSync(ONEFILE_OUTPUT).size;
  console.log(`[onefile] 构建成功：${ONEFILE_OUTPUT} (${(size / 1024).toFixed(1)} KB)`);
}

export const buildOnefile = series(cleanDist, buildClient, buildServer, bundleOnefile);
export { buildOnefile as 'build:onefile' };

export const build = buildServer;
export default series(buildServer);
