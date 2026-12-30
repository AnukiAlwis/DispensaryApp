import { meetsPasswordRules, passwordRules } from './passwordRules';

describe('passwordRules', () => {
  it('accepts a password that meets every rule', () => {
    expect(meetsPasswordRules('Clinic#2027', 'hemantha')).toBe(true);
  });

  it('marks each broken rule', () => {
    const unmet = passwordRules('abc').filter((r) => !r.met).map((r) => r.label);
    expect(unmet).toEqual([
      'At least 8 characters',
      'An uppercase letter (A-Z)',
      'A number (0-9)',
      'A symbol (for example ! @ # $)',
    ]);
  });

  it('refuses the username, ignoring case', () => {
    expect(meetsPasswordRules('Doctor#01', 'doctor#01')).toBe(false);
  });

  it('refuses the demo password', () => {
    expect(meetsPasswordRules('password123', 'doctor')).toBe(false);
  });
});
