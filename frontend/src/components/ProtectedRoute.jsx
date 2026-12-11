import { Navigate, useLocation } from 'react-router-dom';
import {jwtDecode} from 'jwt-decode';
import activities from '../activities';
import { REFRESH_TOKEN, ACCESS_TOKEN } from '../constants.js';
import { useState, useEffect } from 'react';

function ProtectedRoute({ redirectTo = "/login", reverse = false, children }) {
  const location = useLocation();
  const [isAuthorised, setIsAuthorised] = useState(null);
  const access = localStorage.getItem(ACCESS_TOKEN);
  const refresh = localStorage.getItem(REFRESH_TOKEN);

  useEffect(() => {
    auth().catch(() => setIsAuthorised(false));
  }, [access, refresh])

  const refreshToken = async () => {
      if (!refresh){
        setIsAuthorised(false);
        return;
      }
      try {
          const res = await activities.post('/api/token/refresh/', {
              refresh });
          if (res.status === 200 && res.data?.access) {
              localStorage.setItem(ACCESS_TOKEN, res.data.access)
              setIsAuthorised(true);
          } else {
              setIsAuthorised(false);
          }
      } catch (error) {
          setIsAuthorised(false);
      }
  };

  const auth = async () => {
      if (!access) {
          setIsAuthorised(false);
          return;
      }
      const decoded = jwtDecode(access);
      const tokenExpiration = decoded.exp;
      const now = Date.now() / 1000;

      if (tokenExpiration < now) {
          await refreshToken();
      } else {
          setIsAuthorised(true);
      }
  };

  if (isAuthorised === null) {
      return <div>loading...</div>;
  }

  if (!isAuthorised) {
    // Preserve where the user was going, so you can send them back after login
    if (!reverse) {
      return <Navigate to={redirectTo} replace state={{ from: location }} />;
    }
  }

  if (isAuthorised && reverse) {
    return <Navigate to={redirectTo} replace state={{ from: location }}/>;
  }

  return children;
}
export default ProtectedRoute