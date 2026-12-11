import { createRoot } from 'react-dom/client';
import AppProviders from './app/providers/AppProviders';
import App from './App';
import './index.css';
import { setupAuthInterceptor } from './shared/lib/auth';
import { bootPublicAppearance } from './shared/theme/publicAppearance';
import { migrateLegacyBrowserStorage } from './shared/lib/legacy-storage-migrate';

setupAuthInterceptor();
migrateLegacyBrowserStorage();
// NGDEV-369-P1 / Q369.8 — apply org appearance before first paint when logged out
bootPublicAppearance();

const container = document.getElementById('root')!;
const root = createRoot(container);

root.render(
  <AppProviders>
    <App />
  </AppProviders>
);
