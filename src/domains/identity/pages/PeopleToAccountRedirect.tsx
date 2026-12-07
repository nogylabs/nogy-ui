import { Navigate, useParams } from 'react-router-dom';

/** Legacy `/people/:userId` → NG-736 readonly `/account/:userId` (NG-788-P2A). */
export default function PeopleToAccountRedirect() {
  const { userId } = useParams<{ userId: string }>();
  if (!userId) return <Navigate to="/home" replace />;
  return <Navigate to={`/account/${userId}`} replace />;
}
