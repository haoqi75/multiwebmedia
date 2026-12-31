---
layout: home

hero:
  name: MultiWebMedia
  text: 兼容所有格式的网络媒体播放器
  tagline: 音视频播放、流代理、ffmpeg 转码、SQL 媒体库、后台管理与多语言。
  command: bun run dev
  actions:
    - theme: brand
      text: 快速开始
      link: /zh/guide/quick-start
    - theme: alt
      text: 项目介绍
      link: /zh/guide/introduction
    - theme: alt
      text: GitHub
      link: https://github.com/haoqi75/multiwebmedia

features:
  - icon: i-ri-play-circle-line
    title: 音视频播放
    details: 支持网络地址与本地文件播放，提供进度拖动、音量、倍速、全屏与播放列表。
  - icon: i-ri-film-line
    title: 全格式兼容
    details: 优先浏览器原生播放，不支持的格式自动回退到服务端 ffmpeg 转码为 H.264/AAC MP4；构建时自动打包静态 ffmpeg。
  - icon: i-ri-cloud-line
    title: 网络流代理
    details: 后端代理远程媒体并透传 Range 请求，改善跨域限制与拖动体验。
  - icon: i-ri-database-2-line
    title: SQL 媒体库
    details: 使用 Node 内置 node:sqlite 保存媒体库、播放记录、会话与站点设置，无需额外数据库服务。
  - icon: i-ri-shield-keyhole-line
    title: 访问控制
    details: 首次使用在页面中初始化管理员账号并保存到 SQLite，支持会话登录与访客使用开关。
  - icon: i-ri-translate-2
    title: 主题与多语言
    details: 浅色 / 深色玻璃主题与中英文界面，语言和主题偏好保存在浏览器 localStorage。
---
