import ServiceUnavailableErrorPage from './ServiceUnavailableErrorPage';
import { INSTALL_COPY } from '../content/install-wizard-copy';

export default function DatabaseUnavailableScreen({
  onRetry,
  errorCode = INSTALL_COPY.defaultErrorCode,
  message,
}: {
  onRetry: () => void;
  errorCode?: string | null;
  message?: string | null;
}) {
  return (
    <ServiceUnavailableErrorPage
      variant="database"
      onRetry={onRetry}
      errorCode={errorCode}
      message={message}
    />
  );
}
