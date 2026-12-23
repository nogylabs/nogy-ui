### NoGy UI (Frontend)

React + TypeScript app (Vite).

#### Prerequisites

- Node.js 20+

#### Build and run standalone

```bash
npm ci
npm run build
npm start
```

Dev server (hot reload):

```bash
npm run dev
```

Optional Vite env (`.env` / shell):

| Variable | Purpose |
|----------|---------|
| `REACT_APP_API_BASE_URL` | Core API base URL (required for a working login against a local/remote core) |
| `REACT_APP_APP_NAME` | Product display name override |
| `REACT_APP_ENVIRONMENT` | Environment label |
| `REACT_APP_GA_MEASUREMENT_ID` | Optional GA4 measurement ID (empty = no-op) |

#### Scripts

- `npm run dev`: Start Vite on port 3001
- `npm run build`: Type-check and build to `dist/`
- `npm start`: Serve `dist/` with `serve` on `${PORT:-3001}`
- `npm test`: Unit tests

#### Quick Start (Docker image)

```bash
docker build -t nogy-ui:local .
docker run --rm -p 3000:3000 \
  -e REACT_APP_API_BASE_URL=http://localhost:4000 \
  nogy-ui:local
```

At container start, `docker-entrypoint.d/30-inject-env-vars.sh` injects the `REACT_APP_*` values into the static bundle.

## License

See the [nogy Community License](LICENSE.md). For commercial licensing enquiries, email NogyLabs Ltd at [licensing@nogylabs.com](mailto:licensing@nogylabs.com).
