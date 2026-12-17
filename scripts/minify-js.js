import { promises as fs } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { minify } = require('terser');

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 压缩项目根目录 dist 下的 JS 文件并覆盖原文件
 *
 * 注意：
 * 1. 默认会移除所有注释（包括 // 和 /* *\/）。
 * 2. 压缩前建议先备份，或确保 dist 可由构建重新生成。
 *
 * @param {string} targetFileName - dist 目录下的文件名，默认 'multiwebmedia.js'
 */
async function minifyDistJsFile(targetFileName = 'multiwebmedia.js') {
  // 防止传入带路径的参数导致越界，只取文件名
  const safeFileName = path.basename(targetFileName);
  const resolvedPath = path.join(__dirname, '..', 'dist', safeFileName);

  try {
    let rawCode = await fs.readFile(resolvedPath, 'utf8');

    // 移除 BOM（如果有）
    if (rawCode.charCodeAt(0) === 0xfeff) {
      rawCode = rawCode.slice(1);
    }

    // 简单检测是否包含 ES Module 语法（仅用于提示，不强制启用激进优化）
    const isModule = /^\s*(?:import|export)\s/m.test(rawCode);

    const result = await minify(rawCode, {
      compress: {
        passes: 2,
        drop_console: false,
        drop_debugger: true,
        dead_code: true,
        conditionals: true,
        evaluate: true,
        booleans: true,
        loops: true,
        unused: true,
        hoist_funs: true,
        hoist_vars: false,
        if_return: true,
        join_vars: true,
        collapse_vars: true,
        reduce_vars: true,
        side_effects: true,
        module: false,
        toplevel: false,
      },
      mangle: {
        toplevel: false,
        keep_fnames: true,
        keep_classnames: true,
      },
      format: {
        comments: false,
        beautify: false,
        semicolons: true,
        max_line_len: 0,
      },
    });

    if (!result.code) {
      throw new Error('terser 没有返回压缩后的代码');
    }

    await fs.writeFile(resolvedPath, result.code, 'utf8');

    const originalSize = Buffer.byteLength(rawCode, 'utf8');
    const minifiedSize = Buffer.byteLength(result.code, 'utf8');
    const ratio = originalSize > 0 ? ((1 - minifiedSize / originalSize) * 100).toFixed(1) : '0.0';

    console.log(`压缩成功，已覆盖原文件：${resolvedPath}`);
    console.log(`原始大小：${originalSize} 字节`);
    console.log(`压缩后大小：${minifiedSize} 字节`);
    console.log(`压缩率：${ratio}%`);

    if (isModule) {
      console.log('提示：检测到可能的 ES Module 语法；当前为保守压缩（未重命名顶层变量）。');
    }
  } catch (error) {
    console.error(
      `JS 压缩失败（目标：${resolvedPath}），请检查文件是否存在或语法是否正确：`,
      error,
    );
    process.exitCode = 1;
  }
}

/**
 * 命令行参数说明：
 *   node scripts/minify-js.js
 *     -> 压缩 dist/multiwebmedia.js
 *
 *   node scripts/minify-js.js multiwebmedia.js
 *     -> 压缩 dist/multiwebmedia.js
 */
const args = process.argv.slice(2);
const inputFileName = args.length > 0 ? args.join(' ') : 'multiwebmedia.js';

await minifyDistJsFile(inputFileName);
