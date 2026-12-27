// Everything else is in app.json. The map key is added here so it's never in the code
module.exports = ({ config }) => ({
  ...config,
  plugins: [...config.plugins, ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_KEY }]],
});
