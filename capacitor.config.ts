import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'id.my.tisoe.app',
  appName: 'Tisoe',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // Jika ingin mode hosted web app, aktifkan baris di bawah setelah deploy ke tisoe.my.id:
    // url: 'https://tisoe.my.id',
  },
}

export default config
