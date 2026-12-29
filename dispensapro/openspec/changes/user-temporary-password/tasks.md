## 1. Backend: rules and data

- [x] 1.1 `security/PasswordPolicy` with `validate(password, username)` and `generateTemporary()`
- [x] 1.2 `PasswordResetAudit` entity and repository (latest reset per user)

## 2. Backend: admin actions

- [x] 2.1 `createUser` sets a temporary password hash, `mustResetPassword=true`, returns `temporaryPassword`; duplicate username answers 400/409 instead of 500
- [x] 2.2 `POST /users/{id}/reset-password`: new temporary password, forced change, revoke sessions, audit row, tenant-scoped
- [x] 2.3 `PATCH /users/{id}/deactivate|activate`: tenant-scoped, revoke sessions on deactivate, no self-deactivation
- [x] 2.4 `UserResponseDto` gains `isActive`, `mustChangePassword`, `temporaryPassword`

## 3. Backend: login and change password

- [x] 3.1 Login/refresh: restricted token (`pwdChange` claim, no permissions) when `mustResetPassword`; `UserDto` gains `mustChangePassword`, `passwordResetBy`, `passwordResetAt`
- [x] 3.2 Login errors answer 401 (wrong credentials, disabled account)
- [x] 3.3 `JwtAuthenticationFilter` refuses restricted tokens with 403 except change-password, me, logout
- [x] 3.4 `POST /api/auth/change-password`
- [x] 3.5 Backend tests

## 4. Frontend

- [x] 4.1 `authApiService.changePassword`, user types and `userSlice` gain the new fields
- [x] 4.2 `LoginPage` redirects to `/change-password` when required; shows the backend error text
- [x] 4.3 `ChangePasswordPage` with live rule checklist and reason text; route outside the permission layout
- [x] 4.4 TopBar "Change password" link
- [x] 4.5 `features/users`: `userService`, `useUsers`, `UsersPage`, `UserFormDialog`, `TemporaryPasswordDialog`
- [x] 4.6 Sidebar "Users" item (`USER_MANAGE`) and `users` route; remove unused `UserRoleAssignment`
- [x] 4.7 Frontend tests

## 5. Docs

- [x] 5.1 `doc/Authentication-Operations.md`, `doc/API-Documentation.md`, Postman UserManagement collection
- [x] 5.2 Bug 7 status in `doc/Bugs-2026-12-28.md`
