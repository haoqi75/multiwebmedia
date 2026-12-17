import { spawn } from 'node:child_process';
import { series, watch } from 'gulp';

const isWindows = process.platform === 'win32';
const bun = isWindows ? 'bun.exe' : 'bun';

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

export function buildServer(done) {
  // TypeScript 7's tsc binary has no android-arm64 build; Bun transpiles the
  // backend instead. Typechecking is run separately via `bun run typecheck`.
  // Bun 1.4 on this platform misplaces --outfile for --target bun; use --outdir + entry-naming.
  run(
    bun,
    [
      'build',
      'server/index.ts',
      '--target',
      'bun',
      '--outdir',
      'dist',
      '--entry-naming',
      'server.js',
      '--sourcemap',
    ],
    done,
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

export const build = buildServer;
export default series(buildServer);
