[![Nogy](https://raw.githubusercontent.com/nogylabs/nogy/main/docs/assets/nogy-banner.gif)](https://github.com/nogylabs/nogy)

# Nogy UI

[![Install with Docker Compose](https://img.shields.io/badge/install-Docker_Compose-1672C4?logo=docker&logoColor=white)](https://github.com/nogylabs/nogy#quick-start)
[![TypeScript](https://img.shields.io/badge/language-TypeScript-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![nogy Community License](https://img.shields.io/badge/license-nogy_Community-7058A3)](LICENSE.md)
[![Last commit](https://img.shields.io/github/last-commit/nogylabs/nogy-ui)](https://github.com/nogylabs/nogy-ui/commits/main/)

This React app is the browser interface for Nogy. It includes boards, the wiki and the customer help centre. It connects to the [Nogy Core API](https://github.com/nogylabs/nogy-core) for sign-in and workspace data.

**[Install Nogy Community Edition with Docker Compose →](https://github.com/nogylabs/nogy#quick-start)**

The [Nogy installer](https://github.com/nogylabs/nogy) runs the prebuilt API, web UI, worker and MCP server with PostgreSQL. No local build is required.

## Build from source

Use Node.js 22 with npm. If you already have a checkout, start with `npm ci` in the repository root.

```bash
git clone https://github.com/nogylabs/nogy-ui.git
cd nogy-ui
npm ci
npm run build
```

The build type-checks the app and writes the web UI to `dist/` and the help centre assets to `dist/portal-assets/`. Run `npm test` for the unit tests.

### Run the UI locally

The app reads `/env-config.js` at startup. For a local API on port 4000, create `public/env-config.js` before starting Vite. To serve an existing build with `npm start`, put the same file in `dist/`.

```js
window._env_ = { REACT_APP_API_BASE_URL: "http://localhost:4000" };
```

Run `npm run dev` for hot reload, then open [localhost:3001](http://localhost:3001). Allow this origin in the API's `CORS_ORIGIN` setting.

### Runtime configuration

| Variable | Purpose |
|----------|---------|
| `REACT_APP_API_BASE_URL` | Core API base URL for sign-in and data requests |
| `REACT_APP_APP_NAME` | Product display name override |
| `REACT_APP_ENVIRONMENT` | Environment label |
| `REACT_APP_GA_MEASUREMENT_ID` | Optional GA4 measurement ID (empty = no-op) |

## Build and run a local Docker image

```bash
docker build -t nogy-ui:local .
docker run --rm -p 3000:3000 \
  -e REACT_APP_API_BASE_URL=http://localhost:4000 \
  nogy-ui:local
```

At container start, `docker-entrypoint.d/30-inject-env-vars.sh` injects the `REACT_APP_*` values into the static bundle.

## License

See the [nogy Community License](LICENSE.md). For commercial licensing enquiries, email NogyLabs Ltd at [licensing@nogylabs.com](mailto:licensing@nogylabs.com).
