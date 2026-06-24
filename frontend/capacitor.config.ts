import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vnr.parking',
  appName: 'VNR Parking',
  webDir: 'dist',
  server: {
    cleartext: true
  }
};

export default config;
