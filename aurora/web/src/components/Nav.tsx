// The top menu. It shows the links for the logged-in user's role.
import { useState } from 'react';
import { HOME, MENUS, getAuth, logout } from '../lib/api';

export default function Nav() {
  const [user] = useState(() => getAuth()?.user ?? null);
  if (!user) return null;
  const current = location.pathname.replace(/\.html$/, '').replace(/\/$/, '');

  return (
    <header className="nav">
      <div className="nav-inner">
        <a className="brand" href={HOME[user.role]}>
          <span className="brand-mark">A</span>Aurora
        </a>
        <nav className="nav-links">
          {MENUS[user.role].map(([href, label]) => (
            <a key={href} href={href} className={href === current ? 'active' : ''}>
              {label}
            </a>
          ))}
        </nav>
        <div className="who">
          <span>
            <strong>{user.name}</strong> ({user.role})
          </span>
          <button className="btn btn-sm" onClick={logout}>
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
