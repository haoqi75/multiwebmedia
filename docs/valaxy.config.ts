import type { PressTheme } from 'valaxy-theme-press'
import { defineValaxyConfig } from 'valaxy'

const REPO_URL = 'https://github.com/haoqi75/multiwebmedia'
const EDIT_PATTERN = `${REPO_URL}/edit/main/docs/pages/:path`

const enNav: PressTheme.NavItem[] = [
  { text: 'Guide', link: '/guide/introduction' },
  { text: 'Development', link: '/development/architecture' },
  { text: 'API', link: '/api/' },
  { text: 'About', link: '/about/' },
]

const enSidebar: PressTheme.SidebarMulti = {
  '/guide/': [
    {
      text: 'Getting Started',
      items: [
        { text: 'Introduction', link: '/guide/introduction' },
        { text: 'Quick Start', link: '/guide/quick-start' },
      ],
    },
    {
      text: 'User Guide',
      items: [
        { text: 'Player', link: '/guide/player' },
        { text: 'Admin Panel', link: '/guide/admin' },
      ],
    },
    {
      text: 'Deployment',
      items: [
        { text: 'Build & Deploy', link: '/guide/build' },
        { text: 'Environment Variables', link: '/guide/environment' },
      ],
    },
  ],
  '/development/': [
    {
      text: 'Development',
      items: [
        { text: 'Architecture', link: '/development/architecture' },
        { text: 'Scripts & Testing', link: '/development/scripts' },
      ],
    },
  ],
  '/api/': [
    {
      text: 'Reference',
      items: [{ text: 'API Reference', link: '/api/' }],
    },
  ],
  '/about/': [
    {
      text: 'Project',
      items: [{ text: 'About MultiWebMedia', link: '/about/' }],
    },
  ],
}

const zhNav: PressTheme.NavItem[] = [
  { text: '指南', link: '/zh/guide/introduction' },
  { text: '开发', link: '/zh/development/architecture' },
  { text: 'API', link: '/zh/api/' },
  { text: '关于', link: '/zh/about/' },
]

const zhSidebar: PressTheme.SidebarMulti = {
  '/zh/guide/': [
    {
      text: '开始使用',
      items: [
        { text: '项目介绍', link: '/zh/guide/introduction' },
        { text: '快速开始', link: '/zh/guide/quick-start' },
      ],
    },
    {
      text: '使用指南',
      items: [
        { text: '播放器', link: '/zh/guide/player' },
        { text: '后台管理', link: '/zh/guide/admin' },
      ],
    },
    {
      text: '部署',
      items: [
        { text: '构建与部署', link: '/zh/guide/build' },
        { text: '环境变量', link: '/zh/guide/environment' },
      ],
    },
  ],
  '/zh/development/': [
    {
      text: '开发文档',
      items: [
        { text: '架构说明', link: '/zh/development/architecture' },
        { text: '脚本与测试', link: '/zh/development/scripts' },
      ],
    },
  ],
  '/zh/api/': [
    {
      text: '参考',
      items: [{ text: '后端接口', link: '/zh/api/' }],
    },
  ],
  '/zh/about/': [
    {
      text: '项目',
      items: [{ text: '关于 MultiWebMedia', link: '/zh/about/' }],
    },
  ],
}

export default defineValaxyConfig<PressTheme.Config>({
  theme: 'press',
  themeConfig: {
    logo: '/icon.png',
    colors: {
      primary: '#2f6fdd',
    },
    nav: enNav,
    sidebar: enSidebar,
    editLink: {
      pattern: EDIT_PATTERN,
      text: 'Edit this page on GitHub',
    },
    socialLinks: [
      {
        icon: 'i-ri-github-fill',
        link: REPO_URL,
        ariaLabel: 'GitHub repository',
      },
    ],
    footer: {
      message: 'MultiWebMedia · Web media player documentation',
    },
    locales: {
      root: {
        label: 'English',
        lang: 'en',
        link: '/',
        themeConfig: {
          nav: enNav,
          sidebar: enSidebar,
          editLink: {
            pattern: EDIT_PATTERN,
            text: 'Edit this page on GitHub',
          },
          footer: {
            message: 'MultiWebMedia · Web media player documentation',
          },
        },
      },
      zh: {
        label: '简体中文',
        lang: 'zh-CN',
        link: '/zh/',
        themeConfig: {
          nav: zhNav,
          sidebar: zhSidebar,
          editLink: {
            pattern: EDIT_PATTERN,
            text: '在 GitHub 上编辑此页',
          },
          footer: {
            message: 'MultiWebMedia · 网络多功能播放器文档',
          },
        },
      },
    },
    i18nRouting: true,
    comment: {
      enable: false,
    },
  },
  unocss: {
    safelist: [
      'i-ri-book-2-line',
      'i-ri-flashlight-line',
      'i-ri-palette-line',
      'i-ri-play-circle-line',
      'i-ri-film-line',
      'i-ri-music-2-line',
      'i-ri-database-2-line',
      'i-ri-shield-keyhole-line',
      'i-ri-translate-2',
      'i-ri-tools-line',
      'i-ri-github-fill',
      'i-ri-cloud-line',
      'i-ri-settings-4-line',
    ],
  },
})
