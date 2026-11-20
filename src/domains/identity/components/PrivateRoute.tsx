import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { IDENTITY_USER_UPDATED_EVENT } from '../../../shared/lib/auth';

export default function PrivateRoute() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem('token');
    
    if (!token) {
      setIsAuthenticated(false);
      setIsLoading(false);
      return;
    }

    try {
      // Validate token with backend
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const user = await response.json();
        // Store user data for later use
        sessionStorage.setItem('currentUser', JSON.stringify(user));
        window.dispatchEvent(new Event(IDENTITY_USER_UPDATED_EVENT));
        setIsAuthenticated(true);
      } else {
        // Token invalid or expired
        localStorage.removeItem('token');
        sessionStorage.removeItem('currentUser');
        setIsAuthenticated(false);
      }
    } catch (error) {
      // A network error or a request cut off by navigation is not a rejected session:
      // keep the token so the next page load can check again. Only a non-OK answer
      // from the server (handled above) signs the user out.
      console.error('Auth check failed:', error);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ color: '#667085' }}>Checking authentication...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

