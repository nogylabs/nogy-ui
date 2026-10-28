import ServiceUnavailableErrorPage from './ServiceUnavailableErrorPage';
import { INSTALL_COPY } from '../content/install-wizard-copy';

export default function ServerUnavailableScreen({
  onRetry,
  errorCode = INSTALL_COPY.defaultErrorCode,
}: {
  onRetry: () => void;
  errorCode?: string | null;
}) {
  return (
    <ServiceUnavailableErrorPage
      variant="core"
      onRetry={onRetry}
      errorCode={errorCode}
    />
  );
}
