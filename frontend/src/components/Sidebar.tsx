import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Globe, 
  Search, 
  TrendingUp, 
  BarChart3, 
  Zap,
  Settings,
  Share2,
  Lightbulb,
  Shield,
  LogOut
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROUTES } from '../utils/constants';

const Sidebar: React.FC = () => {
  const location = useLocation();
  const { logout, user } = useAuth();

  const menuItems = [
    { path: ROUTES.DASHBOARD, label: 'Dashboard', icon: LayoutDashboard },
    { path: ROUTES.WEBSITES, label: 'Websites', icon: Globe },
    { path: ROUTES.SEO, label: 'SEO Audit', icon: Search },
    { path: ROUTES.KEYWORDS, label: 'Keywords', icon: TrendingUp },
    { path: ROUTES.ANALYTICS, label: 'Analytics', icon: BarChart3 },
    { path: ROUTES.AUTOMATION, label: 'Automation', icon: Zap },
    { path: ROUTES.SOCIAL, label: 'Social Media', icon: Share2 },
    { path: ROUTES.CONTENT_IDEAS, label: 'Content Ideas', icon: Lightbulb },
    { path: ROUTES.ADMIN, label: 'Admin', icon: Shield },
  ];

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h1 className="sidebar-logo">AutoSEO</h1>
      </div>
      
      <nav className="sidebar-nav">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`sidebar-item ${isActive(item.path) ? 'active' : ''}`}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        {user && (
          <div className="sidebar-user">
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">
                {user.firstName} {user.lastName}
              </div>
              <div className="sidebar-user-email">{user.email}</div>
            </div>
          </div>
        )}
        <Link
          to={ROUTES.SETTINGS}
          className={`sidebar-item ${isActive(ROUTES.SETTINGS) ? 'active' : ''}`}
        >
          <Settings size={20} />
          <span>Settings</span>
        </Link>
        <button onClick={logout} className="sidebar-item sidebar-logout">
          <LogOut size={20} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
