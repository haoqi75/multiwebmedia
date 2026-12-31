import { defineSiteConfig } from 'valaxy'

export default defineSiteConfig({
  url: 'https://haoqi75.github.io/multiwebmedia/',
  lang: 'en',
  timezone: 'Asia/Shanghai',
  title: 'MultiWebMedia',
  author: {
    name: 'haoqi75',
    avatar: '/icon.png',
    email: 'haoqi071203@gmail.com',
    link: 'https://github.com/haoqi75',
  },
  description:
    'Documentation for MultiWebMedia — a web media player with stream proxy, ffmpeg transcoding, SQL media library, admin panel and i18n.',
  search: {
    enable: true,
    provider: 'fuse',
  },
  llms: {
    enable: true,
  },
})
