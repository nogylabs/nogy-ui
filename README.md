### NoGira UI (Frontend)

React + TypeScript app (Vite).

#### Prerequisites
- Node.js 18+

#### Setup
```bash
npm install
```

Local Docker and `REACT_APP_*`: **`nogira-handbook/.env.example`** + `./scripts/cicd-pipeline-local.sh --deploy`.

#### Scripts
- `npm run dev`: Start Vite dev server on port 3001
- `npm run build`: Type-check and build to `dist/`
- `npm start`: Serve `dist/` with `serve` on `${PORT:-3001}`

#### Local Run
```bash
npm run dev
```

#### Quick Start (Docker)
```bash
docker compose up -d
```
