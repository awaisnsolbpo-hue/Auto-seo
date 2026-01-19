import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ROUTES } from '../utils/constants';
import { 
  Globe, 
  TrendingUp, 
  Search
} from 'lucide-react';
import { format } from 'date-fns';

interface DashboardStats {
  total_websites: number;
  avg_seo_score: number;
  total_keywords: number;
  total_backlinks: number;
}

interface Website {
  id: string;
  name: string;
  url: string;
  domain?: string;
  created_at: string;
}


const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [websites, setWebsites] = useState<Website[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [seoScoreData, setSeoScoreData] = useState<any[]>([]);
  const [keywordData, setKeywordData] = useState<any[]>([]);
  const [timeRange, setTimeRange] = useState('30D');

  useEffect(() => {
    fetchDashboardData();
  }, [timeRange]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError('');

      const [statsRes, websitesRes, scoreRes, keywordRes] = await Promise.all([
        api.get('/analytics/dashboard'),
        api.get('/websites'),
        api.get('/analytics/seo-score-trend', { params: { days: timeRange === '30D' ? 30 : timeRange === '7D' ? 7 : 90 } }).catch(() => ({ data: null })),
        api.get('/analytics/keyword-trends', { params: { days: timeRange === '30D' ? 30 : timeRange === '7D' ? 7 : 90 } }).catch(() => ({ data: null })),
      ]);

      setStats({
        total_websites: statsRes.data.totalWebsites || 0,
        avg_seo_score: statsRes.data.avgSeoScore || 0,
        total_keywords: statsRes.data.totalKeywords || 0,
        total_backlinks: statsRes.data.totalBacklinks || 0,
      });
      setWebsites(websitesRes.data || []);
      setSeoScoreData(scoreRes.data || generateMockData(30));
      setKeywordData(keywordRes.data || generateMockKeywordData(30));
    } catch (err: any) {
      console.error('Dashboard error:', err);
      setError(err.response?.data?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  const generateMockData = (days: number) => {
    const data = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      data.push({
        date: format(date, 'MMM dd'),
        score: Math.floor(Math.random() * 20) + 70,
      });
    }
    return data;
  };

  const generateMockKeywordData = (days: number) => {
    const data = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      data.push({
        date: format(date, 'MMM dd'),
        improved: Math.floor(Math.random() * 10) + 5,
        declined: Math.floor(Math.random() * 5),
        stable: Math.floor(Math.random() * 20) + 10,
      });
    }
    return data;
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  if (loading) {
    return (
      <div className="loading-screen">
        Loading...
      </div>
    );
  }

  const statCards = [
    { 
      label: 'Total Websites', 
      value: stats?.total_websites || 0, 
      icon: Globe, 
    },
    { 
      label: 'Avg SEO Score', 
      value: stats?.avg_seo_score ? `${Math.round(stats.avg_seo_score)}%` : '0%', 
      icon: Search, 
    },
    { 
      label: 'Total Keywords', 
      value: stats?.total_keywords || 0, 
      icon: TrendingUp, 
    },
    { 
      label: 'Total Backlinks', 
      value: stats?.total_backlinks || 0, 
      icon: Globe, 
    },
  ];

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>
            {getGreeting()}, {user?.firstName || 'there'}
          </h1>
          <p>Here's what's happening with your SEO today</p>
        </div>
        <Link to={ROUTES.WEBSITES} className="btn btn-primary">
          Add Website
        </Link>
      </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {/* Stats Cards */}
        <div className="stats-grid">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="stat-card">
                <div className="stat-icon">
                  <Icon size={24} color="white" />
                </div>
                <div className="stat-content">
                  <div className="stat-value">{stat.value}</div>
                  <div className="stat-label">{stat.label}</div>
                </div>
              </div>
            );
          })}
        </div>

      {/* Charts Section */}
      <div className="charts-section">
        <div className="chart-card">
          <div className="chart-header">
            <h2>SEO Score Trend</h2>
            <div className="time-range-selector">
              {['7D', '30D', '90D'].map((range) => (
                <button
                  key={range}
                  className={timeRange === range ? 'active' : ''}
                  onClick={() => setTimeRange(range)}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={seoScoreData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Area 
                type="monotone" 
                dataKey="score" 
                stroke="#6366f1"
                fill="url(#colorGradient)"
                fillOpacity={0.3}
                strokeWidth={3}
              />
              <defs>
                <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                </linearGradient>
              </defs>
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <h2>Keyword Performance</h2>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={keywordData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="improved" stackId="a" fill="#10b981" />
              <Bar dataKey="declined" stackId="a" fill="#ef4444" />
              <Bar dataKey="stable" stackId="a" fill="#6366f1" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

        {/* Websites List */}
        <div className="dashboard-section">
          <h2>Your Websites</h2>

          {websites.length === 0 ? (
            <div className="empty-state">
              <Globe size={48} />
              <p>No websites added yet.</p>
              <Link to={ROUTES.WEBSITES} className="btn btn-primary" style={{ marginTop: '1rem' }}>
                Add your first website
              </Link>
            </div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>URL</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {websites.map((website) => (
                    <tr key={website.id}>
                      <td>{website.name}</td>
                      <td>
                        <a 
                          href={website.url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          style={{ color: 'var(--primary-light)', textDecoration: 'none' }}
                        >
                          {website.url}
                        </a>
                      </td>
                      <td>{new Date(website.created_at).toLocaleDateString()}</td>
                      <td>
                        <Link to={`${ROUTES.WEBSITES}/${website.id}`} className="btn btn-sm btn-secondary">
                          View Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
    </div>
  );
};

export default Dashboard;
