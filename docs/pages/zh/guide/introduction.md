# 项目介绍

<p align="center">
  <img src="/README-logo.jpg" width="720" alt="MultiWebMedia logo" />
</p>

MultiWebMedia 是一个可自托管的网络媒体播放器与媒体库系统，支持网络地址与本地视频/音频文件。它将 Vue 3 前端、运行时无关的 TypeScript/Node 后端、SQLite 存储与自动 ffmpeg 转码结合在一起，使浏览器无法原生解码的格式也能正常播放。

## 主要特性

- **音视频播放**：进度拖动、音量控制、倍速、全屏与播放列表。
- **格式自动兼容**：原生播放失败或视频轨无法解码时，自动切换到服务端 ffmpeg 转码为分片 H.264/AAC MP4 播放。
- **可靠的播放启动**：等待视频画面与音频真正就绪后才开始播放；流式/转码媒体通过 ffmpeg 探测总时长，保证进度条显示准确。
- **流媒体代理**：`/api/stream` 代理远程媒体并透传 `Range` 请求，改善跨域限制与拖动体验。
- **SQL 媒体库**：使用 `node:sqlite` 在单个 `storage.db` 中保存媒体库、播放历史、会话与站点设置。
- **后台管理**：管理媒体条目、查看统计与播放记录、修改管理员账号、控制登录页与访客使用开关。
- **访问控制**：首次使用在页面中初始化管理员，支持 HttpOnly 会话 Cookie（或 Bearer Token）以及可关闭的访客使用。
- **独立运行**：`dist/` 与单文件 `dist/multiwebmedia.js` 均无需 `node_modules`，并内置静态 ffmpeg。
- **主题与多语言**：浅色 / 深色玻璃主题与中英文界面，偏好保存在 `localStorage`。

## 页面截图

| 主页 | 管理页面 |
| :---: | :---: |
| ![主页](/screenshots/home.png) | ![管理页面](/screenshots/admin.png) |
| **登录页面** | **关于页面** |
| ![登录页面](/screenshots/login.png) | ![关于页面](/screenshots/about.png) |

## 整体流程

1. **播放器**将远程地址（通过 `/api/stream`）或本地文件（通过 object URL）加入播放列表。
2. 如果浏览器无法解码该媒体，`MediaPlayer.vue` 会调用**转码接口**：本地文件先上传，远程地址直接传递给 ffmpeg，转换为浏览器友好的分片 MP4。
3. 播放事件与媒体信息（含时长探测）会被**后端**记录并保存到 SQLite。
4. **后台管理**在会话鉴权后提供媒体增删改查、统计、播放记录、账号设置与站点设置。

接下来可以阅读 [快速开始](/zh/guide/quick-start)，或者直接查看 [播放器](/zh/guide/player) 与 [后台管理](/zh/guide/admin) 使用说明。
