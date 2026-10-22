import { Navigate } from 'react-router-dom';
import { authenticatedHomePath } from '../../../shared/lib/viewportBreakpoints';

export default function RootRedirect() {
  const token = localStorage.getItem('token');

  if (token) {
    return <Navigate to={authenticatedHomePath()} replace />;
  }
  
  return <Navigate to="/login" replace />;
}

