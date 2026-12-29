## Why

`POST /users` saves no password, so every user created through the API can never log in (bug 7 in `doc/Bugs-2026-12-28.md`). There is no way to set or reset a password except a manual SQL update, and there is no screen to manage users. Login will later move to Keycloak; this is the interim solution, built the way Keycloak works (temporary password + forced change) so the admin routine carries over.

## What Changes

- Creating a user generates a random temporary password (12 characters), stores only its BCrypt hash, and returns it once in the create response. The user must change it at first login.
- New `POST /users/{id}/reset-password` (admin): new temporary password, forced change, the user is signed out everywhere, and the reset is recorded (who, whose, when).
- While a change is required, login and refresh issue a restricted token (no permissions, claim `pwdChange: true`). The login filter refuses that token with 403 "Change your password first" on every path except change-password, me and logout.
- New `POST /api/auth/change-password`: checks the current password and the rules (8+ characters with upper, lower, number and symbol; not the username; no expiry), signs out other sessions, returns a fresh full login.
- New `PATCH /users/{id}/deactivate` and `PATCH /users/{id}/activate` (admin). An admin cannot deactivate themselves.
- **BREAKING (fix)**: wrong username/password and a disabled account now answer 401 instead of 500.
- User responses carry `isActive` and `mustChangePassword`; the login user carries `mustChangePassword`, `passwordResetBy`, `passwordResetAt`.
- Frontend: Change password page (forced and voluntary), an admin-only Users screen (list, add, edit, reset password, deactivate / reactivate) with a one-time temporary-password dialog.

## Capabilities

### New Capabilities
- `user-temporary-password`: temporary password on create and reset, the restricted session, change password and the password rules.
- `user-admin-screen`: the admin Users screen, activate/deactivate, and who can reach it.

### Modified Capabilities
(none; there are no main specs yet)

## Impact

- Backend: `UserServiceImpl`, `AuthServiceImpl`, `JwtTokenService`, `JwtAuthenticationFilter`, `UserController`, `AuthController`, DTOs; new `PasswordPolicy`, `PasswordResetAudit` entity and repository.
- Frontend: `LoginPage`, `routes.tsx`, `authApiService`, `userSlice`, `TopBar`, `Sidebar`; new `ChangePasswordPage`, `features/users` service, hook, page and dialogs; unused `UserRoleAssignment` removed.
- Database: new table `password_reset_audit` (created by Hibernate on startup).
- Docs: `doc/Authentication-Operations.md`, `doc/API-Documentation.md`, Postman UserManagement collection, bug 7.
