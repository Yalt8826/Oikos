import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.yalt8826.oikos',
  appName: 'OIKOS',
  webDir: 'dist',
  backgroundColor: '#091A1B',
  plugins: {
    // Light status bar icons, and the page drawn behind both system bars from the first frame.
    SystemBars: { style: 'DARK', initialViewportFitValueHint: 'cover' },
  },
}

export default config
