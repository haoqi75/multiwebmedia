---
layout: home

hero:
  name: MultiWebMedia
  text: Web media player for every format
  tagline: Video & audio playback, stream proxy, ffmpeg transcoding, SQL media library, admin panel and i18n.
  command: bun run dev
  actions:
    - theme: brand
      text: Get Started
      link: /guide/quick-start
    - theme: alt
      text: Introduction
      link: /guide/introduction
    - theme: alt
      text: GitHub
      link: https://github.com/haoqi75/multiwebmedia

features:
  - icon: i-ri-play-circle-line
    title: Video & Audio Playback
    details: Play network URLs and local media files with seeking, volume, playback speed, fullscreen and playlists.
  - icon: i-ri-film-line
    title: All-format Compatibility
    details: Native browser playback first, with automatic server-side ffmpeg transcoding to H.264/AAC MP4 when needed. Static ffmpeg is bundled at build time.
  - icon: i-ri-cloud-line
    title: Stream Proxy
    details: Server-side media proxy forwards Range requests for smoother remote playback and seeking.
  - icon: i-ri-database-2-line
    title: SQL Media Library
    details: Built-in node:sqlite stores media entries, playback history, sessions and site settings without external services.
  - icon: i-ri-shield-keyhole-line
    title: Secure Access Control
    details: First-run admin initialization stored in SQLite, session auth, and an optional guest access switch.
  - icon: i-ri-translate-2
    title: Theme & i18n
    details: Light/dark glass themes and Chinese/English UI, with preferences saved in localStorage.
---
