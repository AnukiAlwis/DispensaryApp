import React, { useEffect, useState } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../store';
import { getTokenFromStore } from '../utils/auth';
import { getMe, toUserDetails } from '../services/authApiService';
import { setUserDetails } from '../store/userSlice';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermission?: string;
  /** The user needs at least one of these permissions. */
  anyPermission?: string[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requiredPermission, anyPermission }) => {
  const dispatch = useDispatch();
  const token = getTokenFromStore();
  const userDetails = useSelector((state: RootState) => state.user.userDetails);
  const [isHydratingUser, setIsHydratingUser] = useState(Boolean(token && !userDetails));

  useEffect(() => {
    let isActive = true;

    const hydrateCurrentUser = async () => {
      if (!token || userDetails) {
        if (isActive) {
          setIsHydratingUser(false);
        }
        return;
      }

      setIsHydratingUser(true);

      try {
        const currentUser = await getMe();
        if (isActive) {
          dispatch(setUserDetails(toUserDetails(currentUser)));
        }
      } catch (error) {
        console.error('Failed to restore current user details:', error);
      } finally {
        if (isActive) {
          setIsHydratingUser(false);
        }
      }
    };

    hydrateCurrentUser();

    return () => {
      isActive = false;
    };
  }, [dispatch, token, userDetails]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (isHydratingUser) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  // Until the password is changed the backend refuses everything else, so go straight to that page
  if (userDetails?.mustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  // Check for required permission
  if (requiredPermission && userDetails) {
    const hasPermission = userDetails.permissions?.includes(requiredPermission);
    if (!hasPermission) {
      return <Navigate to="/access-denied" replace />;
    }
  }

  if (anyPermission && anyPermission.length > 0 && userDetails) {
    const hasAny = anyPermission.some((permission) => userDetails.permissions?.includes(permission));
    if (!hasAny) {
      return <Navigate to="/access-denied" replace />;
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
