## ADDED Requirements

### Requirement: Admin Users screen
A Users screen SHALL list the clinic's users with name, username, roles, position and status (Active, Deactivated, Must change password), with search and a role filter, and SHALL offer Add user, Edit, Reset password and Deactivate / Reactivate.

#### Scenario: Add user
- **WHEN** an admin adds a user
- **THEN** the temporary password is shown once with a Copy button and the note that the user must change it at first login

#### Scenario: Doctor charge
- **WHEN** the DOCTOR role is selected in the user form
- **THEN** the doctor charge field is shown and required
- **AND** it is hidden when DOCTOR is not selected

### Requirement: Only USER_MANAGE reaches the Users screen
The Users sidebar item and the `/users` route SHALL require `USER_MANAGE`.

#### Scenario: Nurse
- **WHEN** a nurse logs in
- **THEN** there is no Users item and `/users` shows access denied

### Requirement: Deactivate and reactivate users
`PATCH /users/{id}/deactivate` and `PATCH /users/{id}/activate` (`USER_MANAGE`) SHALL change whether the user can log in. Deactivating SHALL revoke the user's refresh sessions. An admin SHALL NOT be able to deactivate their own account. A user from another clinic SHALL be treated as not found. User responses SHALL include `isActive` and `mustChangePassword`.

#### Scenario: Deactivated user logs in
- **WHEN** a deactivated user logs in
- **THEN** it answers 401 "User account is disabled"

#### Scenario: Self
- **WHEN** an admin deactivates their own account
- **THEN** the request is refused with 400
