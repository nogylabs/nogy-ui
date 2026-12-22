#!/bin/sh
set -e

echo "Injecting runtime env vars for NoGy UI..."

cat > /app/dist/env-config.js << 'ENVEOF'
window._env_ = {
  REACT_APP_API_BASE_URL: "${REACT_APP_API_BASE_URL}",
  REACT_APP_APP_NAME: "${REACT_APP_APP_NAME}",
  REACT_APP_VERSION: "${REACT_APP_VERSION}",
  REACT_APP_ENVIRONMENT: "${REACT_APP_ENVIRONMENT}",
  REACT_APP_GA_MEASUREMENT_ID: "${REACT_APP_GA_MEASUREMENT_ID}",
  REACT_APP_READABLE_ADDRESS: "${REACT_APP_READABLE_ADDRESS}"
};
ENVEOF

envsubst < /app/dist/env-config.js > /tmp/env-config.js
# Use the same-origin API through the optional local Caddy gateway.
case "${NOGY_LOCAL_GATEWAY_PORT:-}" in
  ''|*[!0-9]*) ;;
  *) printf '\nif (["localhost","127.0.0.1"].includes(location.hostname) && location.port === "%s") window._env_.REACT_APP_API_BASE_URL = location.origin;\n' "$NOGY_LOCAL_GATEWAY_PORT" >> /tmp/env-config.js ;;
esac
mv /tmp/env-config.js /app/dist/env-config.js

echo "Env injection complete."

