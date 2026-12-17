import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.biigmt.footballdynasty26',
  appName: 'Football Dynasty 26',
  webDir: 'dist',
  bundledWebRuntime: false,
  backgroundColor: '#07090D',
  android: {
    allowMixedContent: false,
    captureInput: true,
  },
};

export default config;
