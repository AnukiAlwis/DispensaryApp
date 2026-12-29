## ADDED Requirements

### Requirement: New users get a temporary password
Creating a user SHALL generate a random temporary password that meets the password rules, store only its hash, mark the user as needing a password change, and return the temporary password once in the create response. A password sent in the request SHALL be ignored.

#### Scenario: Admin creates a user
- **WHEN** an admin creates a user
- **THEN** the response contains `temporaryPassword` and `mustChangePassword: true`
- **AND** the user can log in with that temporary password

### Requirement: Admin can reset a password
`POST /users/{id}/reset-password` (`USER_MANAGE`) SHALL set a new temporary password, mark the user as needing a change, revoke all the user's refresh sessions, record who reset whose password and when, and return the temporary password. A user from another clinic SHALL be treated as not found.

#### Scenario: Reset
- **WHEN** an admin resets a user's password
- **THEN** the response contains a new temporary password
- **AND** the user's existing refresh tokens no longer work
- **AND** a reset record is saved

#### Scenario: Other clinic
- **WHEN** an admin resets a user of another clinic
- **THEN** the request answers 404

### Requirement: Restricted session until the password is changed
While a user must change their password, login and refresh SHALL return a token with no permissions marked as restricted, and a user with `mustChangePassword: true` (plus who reset it and when, after an admin reset). Any request with that token SHALL be refused with 403 "Change your password first", except change-password, me and logout.

#### Scenario: Blocked endpoint
- **WHEN** a restricted user calls any other endpoint, including one with no permission check
- **THEN** it answers 403 "Change your password first"

#### Scenario: Refresh keeps the restriction
- **WHEN** a restricted user refreshes the token
- **THEN** the new token is still restricted

### Requirement: Change password
`POST /api/auth/change-password` SHALL check the current password, the password rules and that the new password differs from the current one, then save it, clear the change flag, revoke the user's other refresh sessions and return a fresh full login.

#### Scenario: Weak password
- **WHEN** the new password breaks the rules
- **THEN** it answers 400 listing the broken rules

#### Scenario: Wrong current password
- **WHEN** the current password is wrong
- **THEN** it answers 400 "Current password is incorrect"

#### Scenario: Success
- **WHEN** a valid change is made
- **THEN** the response has full permissions and `mustChangePassword: false`
- **AND** the old password no longer works

### Requirement: Password rules
A chosen password SHALL be 8 to 128 characters, contain an uppercase letter, a lowercase letter, a number and a symbol, and SHALL NOT equal the username. Passwords SHALL NOT expire.

#### Scenario: Rules shown live
- **WHEN** the user types a new password on the Change password page
- **THEN** each rule is shown as met or not met

### Requirement: Login errors are clear
Wrong username or password SHALL answer 401 with the same message for both. A disabled account SHALL answer 401 "User account is disabled".

#### Scenario: Wrong password
- **WHEN** a user logs in with a wrong password
- **THEN** the response is 401, not 500

### Requirement: Forced change in the screen
After a login that requires a change, the screen SHALL go to the Change password page and show why ("Choose your own password" or "Your password was reset by <admin> on <date>"). Any user SHALL be able to open Change password from the top bar.

#### Scenario: First login
- **WHEN** a new user logs in with the temporary password
- **THEN** the Change password page is shown instead of the app
