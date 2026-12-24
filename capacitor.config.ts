import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  // Never change this id. Android would treat the app as a new one and the saved progress would be left behind.
  appId: 'app.pypath.personal',
  appName: 'PyPath',
  webDir: 'dist',
  backgroundColor: '#131217',
  plugins: {
    SystemBars: { style: 'DARK', initialViewportFitValueHint: 'cover' },
  },
}

export default config
