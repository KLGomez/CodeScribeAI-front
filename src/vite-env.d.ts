/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_GITHUB_OAUTH_URL?: string
  readonly VITE_APP_URL?: string
  readonly VITE_NOTION_ENABLED?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
