// Role-aware app shell: sidebar, topbar with global search (admin), greeting, and user menu.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { getGreeting, getInitials } from '../api/format';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import {
  CalendarIcon,
  ChartIcon,
  ChevronDownIcon,
  ClockIcon,
  ClientsIcon,
  DashboardIcon,
  FilmIcon,
  LogoMark,
  LogoutIcon,
  MenuIcon,
  PaymentIcon,
  ProfileIcon,
  ProjectsIcon,
  SearchIcon,
} from './Icons';

function getPageTitle(pathname) {
  if (pathname === '/dashboard') return 'Dashboard';
  if (pathname.startsWith('/portal/projects/') && pathname.endsWith('/invoice')) return 'Invoice';
  if (pathname.startsWith('/portal/projects/')) return 'Project Status';
  if (pathname.startsWith('/portal')) return 'My Projects';
  if (pathname.startsWith('/book-video')) return 'Book My Video';
  if (pathname.startsWith('/book-session')) return 'Book a Session';
  if (pathname.startsWith('/appointments')) return 'Appointments';
  if (pathname.startsWith('/portfolio/manage')) return 'Manage Portfolio';
  if (pathname.startsWith('/payments')) return 'Payments';
  if (pathname.startsWith('/history')) return 'History';
  if (pathname.startsWith('/clients/')) return 'Client Detail';
  if (pathname.startsWith('/clients')) return 'Clients';
  if (/^\/projects\/[^/]+\/invoice/.test(pathname)) return 'Invoice';
  if (pathname.startsWith('/projects/')) return 'Project Detail';
  if (pathname.startsWith('/projects')) return 'Projects';
  if (pathname.startsWith('/calendar')) return 'Calendar';
  if (pathname.startsWith('/reports')) return 'Reports';
  if (pathname.startsWith('/profile')) return 'Profile';
  return 'EditFlow';
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('editflow_sidebar_collapsed') === '1'
  );
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchData, setSearchData] = useState({ clients: [], projects: [] });

  const userMenuRef = useRef(null);
  const searchRef = useRef(null);

  const isAdmin = user?.role === 'admin';
  const firstName = user?.name?.split(' ')[0] || 'there';
  const pageTitle = getPageTitle(pathname);
  const brandHome = isAdmin ? '/dashboard' : '/portal';

  useEffect(() => {
    const onDocClick = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const refreshSearchIndex = () => {
    if (!isAdmin) return;
    Promise.all([api.get('/clients'), api.get('/projects')])
      .then(([cRes, pRes]) => {
        setSearchData({
          clients: cRes.data.clients || [],
          projects: pRes.data.projects || [],
        });
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshSearchIndex();
  }, [pathname, isAdmin]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !isAdmin) return { clients: [], projects: [] };
    return {
      clients: searchData.clients
        .filter((c) => c.name.toLowerCase().includes(q) || (c.email || '').toLowerCase().includes(q))
        .slice(0, 4),
      projects: searchData.projects
        .filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            (p.client?.name || '').toLowerCase().includes(q)
        )
        .slice(0, 5),
    };
  }, [query, searchData, isAdmin]);

  const handleLogout = () => {
    setUserMenuOpen(false);
    logout();
    navigate('/login');
  };

  const closeMenu = () => setMenuOpen(false);
  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('editflow_sidebar_collapsed', next ? '1' : '0');
      return next;
    });
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-top">
          <div className="brand-row">
            <Link to={brandHome} className="brand" onClick={closeMenu} title="EditFlow">
              <LogoMark />
              <span>EditFlow</span>
            </Link>
            <button
              type="button"
              className="sidebar-collapse-btn"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={toggleSidebarCollapse}
            >
              {sidebarCollapsed ? '›' : '‹'}
            </button>
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <MenuIcon />
            </button>
          </div>

          <nav className={`nav-links sidebar-collapsible ${menuOpen ? 'open' : ''}`}>
            {isAdmin ? (
              <>
                <NavLink to="/dashboard" onClick={closeMenu}>
                  <DashboardIcon />
                  <span>Dashboard</span>
                </NavLink>
                <NavLink to="/clients" onClick={closeMenu}>
                  <ClientsIcon />
                  <span>Clients</span>
                </NavLink>
                <NavLink to="/projects" onClick={closeMenu}>
                  <ProjectsIcon />
                  <span>Projects</span>
                </NavLink>
                <NavLink to="/appointments" onClick={closeMenu}>
                  <CalendarIcon />
                  <span>Appointments</span>
                </NavLink>
                <NavLink to="/payments" onClick={closeMenu}>
                  <PaymentIcon />
                  <span>Payments</span>
                </NavLink>
                <NavLink to="/calendar" onClick={closeMenu}>
                  <CalendarIcon />
                  <span>Calendar</span>
                </NavLink>
                <NavLink to="/reports" onClick={closeMenu}>
                  <ChartIcon />
                  <span>Reports</span>
                </NavLink>
                <NavLink to="/history" onClick={closeMenu}>
                  <ClockIcon />
                  <span>History</span>
                </NavLink>
                <NavLink to="/portfolio/manage" onClick={closeMenu}>
                  <FilmIcon />
                  <span>Portfolio</span>
                </NavLink>
                <NavLink to="/profile" onClick={closeMenu}>
                  <ProfileIcon />
                  <span>Profile</span>
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to="/portal" end onClick={closeMenu}>
                  <DashboardIcon />
                  <span>My Projects</span>
                </NavLink>
                <NavLink to="/book-video" onClick={closeMenu}>
                  <ProjectsIcon />
                  <span>Book My Video</span>
                </NavLink>
                <NavLink to="/book-session" onClick={closeMenu}>
                  <CalendarIcon />
                  <span>Book a Session</span>
                </NavLink>
                <NavLink to="/payments" onClick={closeMenu}>
                  <PaymentIcon />
                  <span>My Payments</span>
                </NavLink>
                <NavLink to="/portfolio" onClick={closeMenu}>
                  <FilmIcon />
                  <span>Previous Works</span>
                </NavLink>
                <NavLink to="/profile" onClick={closeMenu}>
                  <ProfileIcon />
                  <span>Profile</span>
                </NavLink>
              </>
            )}
          </nav>
        </div>

        <div className={`sidebar-footer sidebar-collapsible ${menuOpen ? 'open' : ''}`}>
          <div className="user-pill">
            <div className="avatar" aria-hidden="true">
              {getInitials(user?.name)}
            </div>
            <div className="user-meta">
              <div className="user-name">{user?.name}</div>
              <div className="user-email">{user?.email}</div>
            </div>
          </div>

          <button type="button" className="btn btn-secondary btn-sm btn-block" onClick={handleLogout}>
            <LogoutIcon />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <h1 className="topbar-title">{pageTitle}</h1>
          </div>

          <div className="topbar-right">
            {isAdmin && (
              <div className="global-search-wrap" ref={searchRef}>
                <div className="global-search-input-box">
                  <span className="global-search-icon">
                    <SearchIcon />
                  </span>
                  <input
                    type="search"
                    className="global-search-input"
                    aria-label="Search clients and projects"
                    placeholder="Search clients or projects..."
                    value={query}
                    onFocus={() => {
                      setSearchOpen(true);
                      refreshSearchIndex();
                    }}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                  />
                </div>

                {searchOpen && query.trim() && (
                  <div className="search-dropdown" role="listbox" aria-label="Search results">
                    {matches.clients.length === 0 && matches.projects.length === 0 ? (
                      <div className="muted" style={{ padding: '0.5rem' }}>
                        No matching clients or projects.
                      </div>
                    ) : (
                      <>
                        {matches.clients.length > 0 && (
                          <>
                            <div className="search-group-label">Clients</div>
                            {matches.clients.map((c) => (
                              <Link
                                key={c._id}
                                to={`/clients/${c._id}`}
                                className="search-result-item"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setQuery('');
                                }}
                              >
                                <span>{c.name}</span>
                                <span className="muted">Client</span>
                              </Link>
                            ))}
                          </>
                        )}

                        {matches.projects.length > 0 && (
                          <>
                            <div className="search-group-label">Projects</div>
                            {matches.projects.map((p) => (
                              <Link
                                key={p._id}
                                to={`/projects/${p._id}`}
                                className="search-result-item"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setQuery('');
                                }}
                              >
                                <span>{p.title}</span>
                                <span className={`badge badge-${p.status}`}>{p.status}</span>
                              </Link>
                            ))}
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            <span className="topbar-greeting">
              {getGreeting()}, {firstName}
            </span>

            <NotificationBell locationKey={pathname} />

            <div className="user-menu-wrap" ref={userMenuRef}>
              <button
                type="button"
                className="user-menu-btn"
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                onClick={() => setUserMenuOpen((prev) => !prev)}
              >
                <span className="avatar" style={{ width: '28px', height: '28px', fontSize: '0.75rem' }}>
                  {getInitials(user?.name)}
                </span>
                <span>{firstName}</span>
                <ChevronDownIcon />
              </button>

              {userMenuOpen && (
                <div className="user-menu-dropdown" role="menu">
                  <Link to="/profile" role="menuitem" onClick={() => setUserMenuOpen(false)}>
                    <ProfileIcon />
                    <span>Profile</span>
                  </Link>
                  <button type="button" role="menuitem" onClick={handleLogout}>
                    <LogoutIcon />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="content-wrap">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
