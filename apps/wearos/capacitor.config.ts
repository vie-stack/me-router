import type { CapacitorConfig } from '@capacitor/cli';

// The Wear OS app: the build in dist/, in the watch's WebView, full screen (MainActivity.java).
const config: CapacitorConfig = {
  appId: 'dev.viestack.merouter',
  appName: 'Me Router',
  webDir: 'dist',
  // the app's own background, until its first frame
  backgroundColor: '#0b0f14',
};

export default config;
