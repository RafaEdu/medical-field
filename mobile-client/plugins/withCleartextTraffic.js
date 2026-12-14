const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

/**
 * Habilita tráfego HTTP (cleartext) no Android 9+ para permitir conexão
 * do APK standalone de release com a API na VM (http://177.44.248.55/api).
 */
module.exports = function withCleartextTraffic(config) {
  return withAndroidManifest(config, (modConfig) => {
    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(
      modConfig.modResults
    );
    mainApplication.$['android:usesCleartextTraffic'] = 'true';
    return modConfig;
  });
};
