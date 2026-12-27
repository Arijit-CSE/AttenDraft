// Client-side checks mirror the API's rules (the server stays the authority).
export const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const PHONE = /^\+?[0-9\s\-()]{7,20}$/;
export const IFSC = /^(?:[A-Z]{4}0[A-Z0-9]{6}|[A-Z]{3}0[A-Z0-9]{7})$/;
export const blank = (v) => v === undefined || v === null || String(v).trim() === '';
export const DOC_RULES = {
  Aadhaar: [/^[2-9][0-9]{11}$/, '12 digits, not starting with 0 or 1', 'e.g. 234567890123'],
  Pan: [/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'format ABCDE1234F', 'ABCDE1234F'],
  VoterId: [/^[A-Z]{3}[0-9]{7}$/, 'format ABC1234567', 'ABC1234567'],
  Passport: [/^[A-Z][0-9]{7}$/, 'one letter followed by 7 digits', 'A1234567'],
  TenthMarksheet: [/^[A-Z0-9][A-Z0-9/\-. ]{2,29}$/, '3 to 30 letters, digits or - / .', 'Roll / certificate number'],
  TwelfthMarksheet: [/^[A-Z0-9][A-Z0-9/\-. ]{2,29}$/, '3 to 30 letters, digits or - / .', 'Roll / certificate number'],
  GraduationMarksheet: [/^[A-Z0-9][A-Z0-9/\-. ]{2,29}$/, '3 to 30 letters, digits or - / .', 'Enrolment / certificate number'],
};
export const validateDocNumber = (type, v) => { const n = (v || '').trim().toUpperCase().replace(/\s+/g, type.endsWith('Marksheet') ? ' ' : ''); const [re, hint] = DOC_RULES[type]; return !n ? 'Enter the document number.' : re.test(n) ? '' : `Invalid number: ${hint}.`; };

export const validateLogin = (v) => ({ ...(!EMAIL.test((v.email || '').trim()) && { email: 'Enter a valid email address.' }), ...(blank(v.password) && { password: 'Enter your password.' }) });
export function validatePassword(v) {
  const e = {};
  if (blank(v.currentPassword)) e.currentPassword = 'Enter your current password.';
  if ((v.newPassword || '').length < 8) e.newPassword = 'Use at least 8 characters.';
  else if (v.newPassword === v.currentPassword) e.newPassword = 'Choose a password different from the current one.';
  if (v.confirm !== v.newPassword) e.confirm = 'Passwords do not match.';
  return e;
}
export function validateEmployee(v, { creating }) {
  const e = {}; const n = (v.fullName || '').trim();
  if (n.length < 2 || n.length > 150) e.fullName = 'Full name is required (2-150 characters).';
  if (!EMAIL.test((v.email || '').trim())) e.email = 'A valid email address is required.';
  if (blank(v.department) || v.department.trim().length > 100) e.department = 'Department is required (max 100 characters).';
  if (blank(v.joinDate)) e.joinDate = 'Pick the join date.';
  else { const y = Number(v.joinDate.slice(0, 4)); const max = new Date(); max.setFullYear(max.getFullYear() + 1); if (y < 2000 || new Date(v.joinDate) > max) e.joinDate = 'Join date must be 2000 or later and at most a year ahead.'; }
  if (v.phone && !PHONE.test(v.phone.trim())) e.phone = 'Enter a valid phone number.';
  if (creating && v.dateOfBirth && new Date(v.dateOfBirth) > new Date()) e.dateOfBirth = 'Date of birth cannot be in the future.';
  return e;
}
export function validateLeave(v, todayStr) {
  const e = {};
  if (blank(v.startDate)) e.startDate = 'Pick a start date.'; if (blank(v.endDate)) e.endDate = 'Pick an end date.';
  if (v.startDate && v.endDate && v.endDate < v.startDate) e.endDate = 'End date cannot be before the start date.';
  if (v.startDate && v.leaveType !== 'MaternityLeave' && v.endDate && v.startDate.slice(0, 4) !== v.endDate.slice(0, 4)) e.endDate = 'A request cannot span two calendar years. Please split it.';
  if (blank(v.reason)) e.reason = 'A reason is required.'; else if (v.reason.length > 1000) e.reason = 'Keep the reason under 1000 characters.';
  return e;
}
export function validatePayroll(v) {
  const e = {};
  if (!v.employeeId) e.employeeId = 'Choose an employee.';
  const m = Number(v.month), y = Number(v.year);
  if (!(m >= 1 && m <= 12)) e.month = 'Month must be 1-12.'; if (!(y >= 2000 && y <= 2100)) e.year = 'Year must be 2000-2100.';
  ['basic', 'hra', 'bonus', 'specialAllowance', 'pf', 'medicalInsurance', 'gratuity', 'professionalTax'].forEach((k) => { const n = Number(v[k] === '' ? 0 : v[k]); if (Number.isNaN(n) || n < 0) e[k] = 'Enter 0 or more.'; });
  return e;
}
export function validateBank(v) {
  const e = {};
  if (blank(v.accountHolderName)) e.accountHolderName = 'Enter the account holder name.'; if (blank(v.bankName)) e.bankName = 'Enter the bank name.';
  if (!/^[0-9]{9,18}$/.test((v.accountNumber || '').trim())) e.accountNumber = 'Account number should be 9-18 digits.';
  if (!IFSC.test((v.ifscCode || '').trim().toUpperCase())) e.ifscCode = 'Enter a valid 11-character IFSC code.';
  return e;
}
export const validateUrl = (u) => { try { const x = new URL(u); return x.protocol === 'http:' || x.protocol === 'https:'; } catch { return false; } };
