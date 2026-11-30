import { Navigate, Outlet } from 'react-router-dom';

/**
 * Redirects authenticated users away from guest auth pages to My Work.
 */
export default function GuestOnlyRoute() {
  const token = localStorage.getItem('token');
  if (token) {
    return <Navigate to="/home/my-work" replace />;
  }
  return <Outlet />;
}
