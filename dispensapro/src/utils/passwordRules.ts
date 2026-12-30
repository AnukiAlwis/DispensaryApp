/**
 * The password rules, the same as the backend's PasswordPolicy. Shown as a live checklist; the backend
 * checks them again and has the final say.
 */
export interface PasswordRule {
  label: string;
  met: boolean;
}

export const passwordRules = (password: string, username?: string): PasswordRule[] => [
  { label: 'At least 8 characters', met: password.length >= 8 && password.length <= 128 },
  { label: 'An uppercase letter (A-Z)', met: /[A-Z]/.test(password) },
  { label: 'A lowercase letter (a-z)', met: /[a-z]/.test(password) },
  { label: 'A number (0-9)', met: /[0-9]/.test(password) },
  { label: 'A symbol (for example ! @ # $)', met: /[^A-Za-z0-9]/.test(password) },
  {
    label: 'Not the same as your username',
    met: password.length > 0 && (!username || password.toLowerCase() !== username.toLowerCase()),
  },
];

export const meetsPasswordRules = (password: string, username?: string) =>
  passwordRules(password, username).every((rule) => rule.met);
