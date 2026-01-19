import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Users, Globe, Search, Link as LinkIcon, Activity, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface AdminStats {
  total_users: number;
  total_websites: number;
  total_keywords: number;
  total_backlinks: number;
  recent_users: any[];
}

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  created_at: string;
  subscription_plan: string;
  status: string;
}

export default function Admin() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'users' | 'logs'>('dashboard');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    try {
      setLoading(true);
      if (activeTab === 'dashboard') {
        const response = await api.get('/admin/dashboard');
        setStats(response.data);
      } else if (activeTab === 'users') {
        const response = await api.get('/admin/users');
        setUsers(response.data.users || response.data);
      } else if (activeTab === 'logs') {
        const response = await api.get('/admin/logs?limit=100');
        setLogs(response.data);
      }
    } catch (error: any) {
      console.error('Admin fetch error:', error);
      if (error.response?.status === 403) {
        toast.error('Admin access required');
      } else {
        toast.error('Failed to load admin data');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;

    try {
      await api.delete(`/admin/users/${userId}`);
      toast.success('User deleted successfully');
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete user');
    }
  };

  const handleUpdateUser = async (userId: string, updates: any) => {
    try {
      await api.put(`/admin/users/${userId}`, updates);
      toast.success('User updated successfully');
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update user');
    }
  };

  const filteredUsers = users.filter(user =>
    user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.last_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading && !stats) {
    return (
      <div className="loading-screen">
        Loading...
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Admin Panel</h1>
          <p>Manage users, monitor system, and view analytics</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem', borderBottom: '1px solid var(--border-color)' }}>
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`btn ${activeTab === 'dashboard' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ borderRadius: 0, borderBottom: activeTab === 'dashboard' ? '2px solid var(--text-primary)' : '2px solid transparent', marginBottom: '-1px' }}
        >
          Dashboard
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`btn ${activeTab === 'users' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ borderRadius: 0, borderBottom: activeTab === 'users' ? '2px solid var(--text-primary)' : '2px solid transparent', marginBottom: '-1px' }}
        >
          Users
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`btn ${activeTab === 'logs' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ borderRadius: 0, borderBottom: activeTab === 'logs' ? '2px solid var(--text-primary)' : '2px solid transparent', marginBottom: '-1px' }}
        >
          System Logs
        </button>
      </div>

        {/* Dashboard Tab */}
        {activeTab === 'dashboard' && stats && (
          <div>
            {/* Stats Cards */}
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon">
                  <Users size={24} />
                </div>
                <div className="stat-content">
                  <div className="stat-value">{stats.total_users}</div>
                  <div className="stat-label">Total Users</div>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon">
                  <Globe size={24} />
                </div>
                <div className="stat-content">
                  <div className="stat-value">{stats.total_websites}</div>
                  <div className="stat-label">Total Websites</div>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon">
                  <Search size={24} />
                </div>
                <div className="stat-content">
                  <div className="stat-value">{stats.total_keywords}</div>
                  <div className="stat-label">Total Keywords</div>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon">
                  <LinkIcon size={24} />
                </div>
                <div className="stat-content">
                  <div className="stat-value">{stats.total_backlinks}</div>
                  <div className="stat-label">Total Backlinks</div>
                </div>
              </div>
            </div>

            {/* Recent Users */}
            <div className="dashboard-section" style={{ marginTop: '2rem' }}>
              <h2>Recent Users</h2>
              {stats.recent_users && stats.recent_users.length > 0 ? (
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.recent_users.map((user: any) => (
                        <tr key={user.id}>
                          <td>{user.first_name} {user.last_name}</td>
                          <td>{user.email}</td>
                          <td>{new Date(user.created_at).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state">
                  <Users size={48} />
                  <p>No recent users</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div>
            {/* Search */}
            <div className="dashboard-section" style={{ marginBottom: '1.5rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <input
                  type="text"
                  placeholder="Search users by email or name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            {/* Users Table */}
            {filteredUsers.length > 0 ? (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Plan</th>
                      <th>Status</th>
                      <th>Joined</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((user) => (
                      <tr key={user.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{user.first_name} {user.last_name}</div>
                          <div className="text-muted">{user.email}</div>
                        </td>
                        <td>
                          <span className="rank-badge">{user.subscription_plan || 'free'}</span>
                        </td>
                        <td>
                          <span className="status-badge">{user.status || 'active'}</span>
                        </td>
                        <td>{new Date(user.created_at).toLocaleDateString()}</td>
                        <td>
                          <button
                            className="icon-btn danger"
                            onClick={() => handleDeleteUser(user.id)}
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">
                <Users size={48} />
                <p>No users found</p>
              </div>
            )}
          </div>
        )}

        {/* Logs Tab */}
        {activeTab === 'logs' && (
          <div className="dashboard-section">
            <h2>System Activity Logs</h2>
            {logs.length > 0 ? (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Action</th>
                      <th>Details</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log: any) => (
                      <tr key={log.id}>
                        <td>{log.action}</td>
                        <td>{log.details?.message || 'No details'}</td>
                        <td>{new Date(log.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">
                <Activity size={48} />
                <p>No logs available</p>
              </div>
            )}
          </div>
        )}
    </div>
  );
}
