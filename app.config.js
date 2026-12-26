const fs = require('fs');
const path = require('path');

// Adds to app.json what depends on google-services.json, which is not in Git.
// Locally it sits in this folder; EAS supplies it as the file variable GOOGLE_SERVICES_JSON.
module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  return {
    ...config,
    android: { ...config.android, googleServicesFile },
    extra: { ...config.extra, googleWebClientId: readWebClientId(path.resolve(__dirname, googleServicesFile)) },
  };
};

/** The "web" OAuth client (type 3), which Firebase adds once Google sign-in is enabled. */
function readWebClientId(file) {
  if (!fs.existsSync(file)) return undefined;
  const { client = [] } = JSON.parse(fs.readFileSync(file, 'utf8'));
  return client.flatMap((c) => c.oauth_client ?? []).find((o) => o.client_type === 3)?.client_id;
}
