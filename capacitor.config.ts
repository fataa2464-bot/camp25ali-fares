const config = {
  appId: 'com.studycamp.farisali',
  appName: '25 Day Study Camp',
  webDir: 'dist',
  backgroundColor: '#090b10',
  server: {
    // Set CAMP_APP_URL during build to connect the Android APK directly to your live HTTPS server.
    url: process.env.CAMP_APP_URL || undefined,
    cleartext: false,
  },
  android: {
    backgroundColor: '#090b10',
    allowMixedContent: false,
  },
};

export default config;
