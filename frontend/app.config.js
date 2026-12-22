// Expo Go supplies its own map credentials. Custom Android builds use a restricted key.
module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return config;
  return {
    ...config,
    extra: { ...config.extra, androidMapsConfigured: true },
    plugins: [...(config.plugins ?? []), ["react-native-maps", { androidGoogleMapsApiKey: key }]],
  };
};
