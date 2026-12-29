import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Alert, Box, CircularProgress, List, ListItem, ListItemIcon, ListItemText, TextField, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import ElevatedCard from '../components/ElevatedCard';
import { Button } from '../components/Button';
import { changePassword, toUserDetails } from '../services/authApiService';
import { getTokenFromStore, setTokens } from '../utils/auth';
import { setCredentials } from '../store/authSlice';
import { setUserDetails } from '../store/userSlice';
import { RootState } from '../store';
import { useAuth } from '../hooks/useAuth';
import { meetsPasswordRules, passwordRules } from '../utils/passwordRules';
import { formatDate } from '../utils/formatDate';
import { showSnackbar } from '../utils/showSnackbar';

/**
 * Change password. Forced after a new account or an admin reset (the backend refuses everything else
 * until it is done), or opened from the top bar for a voluntary change.
 */
const ChangePasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { logout } = useAuth();
  const user = useSelector((state: RootState) => state.user.userDetails);
  const forced = Boolean(user?.mustChangePassword);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!getTokenFromStore()) {
    return <Navigate to="/login" replace />;
  }

  const rules = passwordRules(newPassword, user?.username);
  const confirmMismatch = confirmPassword.length > 0 && confirmPassword !== newPassword;
  const canSubmit =
    currentPassword.length > 0 && meetsPasswordRules(newPassword, user?.username) && confirmPassword === newPassword;

  const reason = !forced
    ? null
    : user?.passwordResetBy
      ? `Your password was reset by ${user.passwordResetBy}${user.passwordResetAt ? ` on ${formatDate(user.passwordResetAt)}` : ''}. Choose a new password to continue.`
      : 'Welcome. Choose your own password to continue.';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setSaving(true);
    try {
      const response = await changePassword(currentPassword, newPassword);
      setTokens(response.accessToken, response.refreshToken);
      dispatch(setCredentials({ accessToken: response.accessToken, refreshToken: response.refreshToken }));
      dispatch(setUserDetails(toUserDetails(response.user)));
      showSnackbar('Password changed', { severity: 'success' });
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Could not change the password. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: 'background.default', p: 2 }}>
      <Box sx={{ width: '100%', maxWidth: 440 }}>
      <ElevatedCard>
        <Typography variant="h5" component="h1" gutterBottom align="center">
          Change password
        </Typography>
        {reason && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {reason}
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit}>
          <TextField
            label={forced ? 'Temporary password' : 'Current password'}
            type="password"
            fullWidth
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            disabled={saving}
            autoFocus
            autoComplete="current-password"
            sx={{ mb: 2 }}
          />
          <TextField
            label="New password"
            type="password"
            fullWidth
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={saving}
            autoComplete="new-password"
            inputProps={{ 'aria-label': 'New password' }}
            sx={{ mb: 1 }}
          />

          <List dense disablePadding aria-label="Password rules" sx={{ mb: 1 }}>
            {rules.map((rule) => (
              <ListItem key={rule.label} disableGutters sx={{ py: 0 }} data-met={rule.met}>
                <ListItemIcon sx={{ minWidth: 28 }}>
                  {rule.met ? (
                    <CheckCircleIcon fontSize="small" color="success" />
                  ) : (
                    <RadioButtonUncheckedIcon fontSize="small" color="disabled" />
                  )}
                </ListItemIcon>
                <ListItemText primary={rule.label} primaryTypographyProps={{ variant: 'body2', color: rule.met ? 'text.primary' : 'text.secondary' }} />
              </ListItem>
            ))}
          </List>

          <TextField
            label="Confirm new password"
            type="password"
            fullWidth
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={saving}
            autoComplete="new-password"
            error={confirmMismatch}
            helperText={confirmMismatch ? 'The passwords do not match' : ' '}
            sx={{ mb: 2 }}
          />

          <Button type="submit" fullWidth disabled={saving || !canSubmit} sx={{ mb: 1 }}>
            {saving ? <CircularProgress size={24} /> : 'Change password'}
          </Button>
          {forced ? (
            <Button variant="outline" fullWidth onClick={logout} disabled={saving}>
              Log out
            </Button>
          ) : (
            <Button variant="outline" fullWidth onClick={() => navigate(-1)} disabled={saving}>
              Cancel
            </Button>
          )}
        </form>
      </ElevatedCard>
      </Box>
    </Box>
  );
};

export default ChangePasswordPage;
