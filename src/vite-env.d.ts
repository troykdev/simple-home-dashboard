/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_HA_URL?: string
  readonly VITE_HA_TOKEN?: string
  /** Always set: vite.config.ts fills in the default. */
  readonly VITE_DASHBOARD_TITLE: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
