# 关于 MultiWebMedia

MultiWebMedia 是一个正在开发中的自托管网络媒体播放器，基于 Vue 3、Vite、TypeScript、Bun 与 Node 内置 SQLite 构建。

## 相关链接

- **GitHub 仓库**：<https://github.com/haoqi75/multiwebmedia>
- **README**：[English](https://github.com/haoqi75/multiwebmedia/blob/main/README.md) · [简体中文](https://github.com/haoqi75/multiwebmedia/blob/main/README-zh_CN.md)
- **作者**：haoqi75

## 技术栈

| 层级 | 技术 |
| --- | --- |
| 前端 | Vue 3、Vite 8、TypeScript 7、SCSS/PostCSS、FontAwesome 7 |
| 后端 | TypeScript、Node HTTP、`node:sqlite`、`node:crypto` |
| 媒体 | ffmpeg（`ffmpeg-static`，构建时打包） |
| 构建 | Bun、Gulp 5、esbuild、terser |
| 测试 | Bun 测试运行器 |
| 文档 | Valaxy + `valaxy-theme-press` |

## 项目状态

MultiWebMedia 仍在持续开发中，当前功能包括：

- 网络与本地媒体播放，支持通过 ffmpeg 转码兼容多种格式；
- SQL 媒体库、播放记录与统计；
- 首次使用初始化管理员，凭据保存在数据库；
- 访客使用开关与会话鉴权；
- 浅色 / 深色主题、中文 / 英文界面与可选的登录页插画；
- 独立目录与单文件构建。

## 文档站点

本文档使用 [Valaxy](https://valaxy.site/) 与 `press` 主题构建。源码位于 `docs/pages/`，英文内容在根目录，中文内容在 `docs/pages/zh/`。
