import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.hexbrew.game",
  appName: "Hexbrew",
  webDir: "dist",
  backgroundColor: "#0b0713",
  android: {
    backgroundColor: "#0b0713",
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: "#0b0713",
    contentInset: "always",
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: "#0b0713",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0b0713",
    },
  },
};

export default config;
