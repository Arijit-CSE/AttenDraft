import { Link } from 'react-router-dom';

// Blue check mark used across the app. The tile and mark colors stay fixed.
export function LogoMark({ size = 40, animated = true }) {
  return (
    <svg className={`logo-mark ${animated ? 'is-animated' : ''}`} width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect className="logo-tile" width="40" height="40" rx="11" fill="#ab2148" />
      <circle cx="20" cy="20" r="12" fill="none" stroke="#ffffff" strokeWidth="4" />
      <path className="logo-tick" d="M13.5 20.2 18.2 24.8 27.2 15.4" pathLength="1" fill="none" stroke="#ffcdb3" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({ theme = 'light', size = 38, mark = false, animated = true, to = '/', onClick }) {
  return (
    <Link to={to} className="logo" aria-label="AttenDraft - go to home page" onClick={onClick}>
      <LogoMark size={size} theme={theme} animated={animated} />
      {!mark && <span className={`logo-word ${theme}`} style={{ fontSize: size * 0.56 }}><b>Atten</b>Draft</span>}
    </Link>
  );
}
