## Context

`UserRequestDto` has no password and `UserServiceImpl.createUser` never sets `passwordHash`. `User.mustResetPassword` exists but nothing reads it. Access tokens last 10 minutes and carry the user's permissions; refresh tokens last 30 days and can be revoked per user (`RefreshSessionService.revokeByUserId`). 20 endpoints have no `@PreAuthorize` (bug 8), so a token with no permissions is not enough to block a user.

## Goals / Non-Goals

**Goals:** users created by an admin can log in; the admin never chooses or learns the user's real password; forgotten passwords are fixed by the admin; an admin screen for users.

**Non-Goals:** email/SMS delivery, self-service "forgot password", password expiry, fixing bug 8, Keycloak.

## Decisions

1. **Temporary password, shown once.** 12 characters from `SecureRandom`, always meeting the rules. Only the BCrypt hash is stored. Matches Keycloak's "temporary credential + update password".
2. **Restricted token, blocked in the filter.** When `mustResetPassword` is true, login and refresh put `pwdChange: true` in the token and no permissions. `JwtAuthenticationFilter` answers 403 "Change your password first" except for `/api/auth/change-password`, `/api/auth/me`, `/api/auth/logout`. Chosen over relying on empty permissions because of bug 8.
3. **No expiry.** Checking expiry on refresh would sign a doctor out mid-consultation.
4. **Reset audit.** A `PasswordResetAudit` row (tenant, user, reset by, reset at) per admin reset; the login response names the latest one so the user sees who reset it. Admins may reset anyone.
5. **Password rules in one class** `security/PasswordPolicy`: length 8–128, upper, lower, digit, symbol, not equal to the username. The frontend shows the same rules as a live checklist. Demo passwords keep working; rules apply only when a password is chosen.
6. **Login errors are 401.** Wrong username/password (same message for both) and disabled account throw `BadCredentialsException`-style errors mapped to 401 instead of plain `RuntimeException` (500).
7. **Deactivate** sets `isActive=false` and revokes refresh sessions; the access token runs out within 10 minutes. Self-deactivation is refused.
8. **Users screen** follows the feature-slice rules (page → hook → service → `apiClient`), gated on `USER_MANAGE` (sidebar `<Can>` and `ProtectedRoute`). Roles come from `GET /roles` (`ROLE_MANAGE`; ADMIN has both).

## Risks / Trade-offs

- Roles sent to `POST/PUT /users` are not checked by clinic (pre-existing; noted under bug 8).
- The admin sees the temporary password; accepted, it works once.
- An admin can reset anyone and log in as them; accepted until Keycloak, every reset is recorded and shown to the user.
- Policy, page and endpoints are throwaway when Keycloak arrives; kept small.
