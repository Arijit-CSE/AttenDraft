// The runasp.net API serializes server-local timestamps without a timezone.
// Its server clock is UTC+1, so attach that offset before converting to IST.
const API_SERVER_OFFSET = (import.meta.env.VITE_API_URL || '').includes('runasp.net') ? '+01:00' : '';
const pad = (n) => String(n).padStart(2, '0');
const istParts = (d = new Date()) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).map((p) => [p.type, p.value]));
export const todayStr = (d = new Date()) => { const p = istParts(d); return `${p.year}-${p.month}-${p.day}`; };
export const monthStart = (d = new Date()) => { const p = istParts(d); return `${p.year}-${p.month}-01`; };
const dateOf = (s) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const parseApiTime = (s) => {
  if (!s) return null;
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(s);
  return new Date(hasZone || !API_SERVER_OFFSET ? s : `${s}${API_SERVER_OFFSET}`);
};

export const fmtDate = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => (s ? new Intl.DateTimeFormat('en-IN', o).format(dateOf(s)) : '');
export const fmtDay = (s) => fmtDate(s, { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtTime = (s) => (s ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(parseApiTime(s)) : '-');
export const fmtDateTime = (s) => (s ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(parseApiTime(s)) : '');
export const timeAgo = (s) => {
  if (!s) return ''; const sec = Math.round((Date.now() - parseApiTime(s).getTime()) / 1000);
  if (sec < 60) return 'just now'; if (sec < 3600) return `${Math.floor(sec / 60)} min ago`; if (sec < 86400) return `${Math.floor(sec / 3600)} hr ago`;
  if (sec < 86400 * 7) return `${Math.floor(sec / 86400)} d ago`; return fmtDate(s);
};
export const fmtMoney = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n) || 0);
export const fmtNum = (n) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(Number(n) || 0);
export const fmtHours = (h) => (h == null ? '-' : `${Math.floor(h)}h ${pad(Math.round((h % 1) * 60))}m`);
export const fmtClockHours = (h) => {
  if (h == null) return '-';
  const minutes = Math.min(1439, Math.max(0, Math.round(Number(h) * 60)));
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
};
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (m) => MONTHS[m - 1] || '';
export const initials = (s = '') => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
export const plural = (n, w, p = w + 's') => `${n} ${n === 1 ? w : p}`;
export const toDateOnly = (v) => (v ? v.slice(0, 10) : '');
export const normalizeAttendance = (a, currentDate = todayStr()) => {
  if (!a || a.checkOut || a.date >= currentDate) return a;
  const checkIn = parseApiTime(a.checkIn);
  const checkOut = parseApiTime(`${a.date}T23:59:59+05:30`);
  return { ...a, checkOut: `${a.date}T23:59:59+05:30`, workedHours: checkIn ? Math.round(((checkOut - checkIn) / 36e5) * 100) / 100 : null, status: 'Present' };
};

const DESIGNATION = { Administrator: 'Administrator', HRExecutive: 'HR Executive', Manager: 'Manager', TeamLead: 'Team Lead', Developer: 'Developer', SeniorDeveloper: 'Senior Developer', SystemArchitect: 'System Architect', SystemDesigner: 'System Designer', QAEngineer: 'QA Engineer', BusinessAnalyst: 'Business Analyst', DevOpsEngineer: 'DevOps Engineer' };
const LEAVE = { PrivilegeLeave: 'Privilege Leave', SickLeave: 'Sick Leave', StudyLeave: 'Study Leave', CompOff: 'Compensatory Off', PaternalLeave: 'Paternal Leave', MaternityLeave: 'Maternity Leave' };
const DOC = { Aadhaar: 'Aadhaar', Pan: 'PAN', VoterId: 'Voter ID', Passport: 'Passport', TenthMarksheet: '10th Marksheet', TwelfthMarksheet: '12th Marksheet', GraduationMarksheet: 'Graduation Marksheet' };
const GUIDE = { PortalSop: 'Portal SOP', CompanyPolicy: 'Company Policy', PolicyUpdate: 'Policy Update', PortalUpdate: 'Portal Update', CompanyInfo: 'Company Info', Course: 'Course' };
const spaced = (s) => String(s).replace(/([a-z])([A-Z])/g, '$1 $2');
export const designationLabel = (d) => DESIGNATION[d] || spaced(d || '');
export const leaveLabel = (t) => LEAVE[t] || spaced(t || '');
export const docLabel = (t) => DOC[t] || spaced(t || '');
export const guideLabel = (t) => GUIDE[t] || spaced(t || '');
export const label = (s) => spaced(s || '');   // generic: "PendingManager" -> "Pending Manager"
export const DESIGNATIONS = Object.keys(DESIGNATION);
export const LEAVE_TYPES = Object.keys(LEAVE);
export const DOC_TYPES = Object.keys(DOC);
export const GUIDE_CATEGORIES = Object.keys(GUIDE);
export const TICKET_CATEGORIES = ['Payroll', 'Attendance', 'Leave', 'Holiday', 'Resignation', 'Profile', 'Guidance', 'Other'];
export const PRIORITIES = ['High', 'Medium', 'Low'];

// status -> badge tone
export const TONE = {
  Approved: 'green', Accepted: 'green', Completed: 'green', Present: 'green', Closed: 'neutral', Open: 'blue', Applied: 'blue', InProgress: 'blue', Working: 'blue',
  PendingManager: 'amber', PendingHr: 'amber', PendingAdmin: 'amber', Reopened: 'amber', Absent: 'red', Rejected: 'red', RejectedByManager: 'red', RejectedByHr: 'red', RejectedByAdmin: 'red',
  Cancelled: 'neutral', Withdrawn: 'neutral', High: 'red', Medium: 'amber', Low: 'neutral', Active: 'green', Inactive: 'red',
};
export const statusText = (s) => ({ InProgress: 'In progress', PendingManager: 'Awaiting manager', PendingHr: 'Awaiting HR', PendingAdmin: 'Awaiting admin', RejectedByManager: 'Rejected by manager', RejectedByHr: 'Rejected by HR', RejectedByAdmin: 'Rejected by admin' }[s] || spaced(s));
