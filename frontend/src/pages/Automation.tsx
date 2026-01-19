import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Plus, Zap, Play, Edit, Trash2 } from 'lucide-react';

interface Automation {
  id: string;
  name: string;
  type: string;
  schedule: string;
  is_active: boolean;
  last_run: string | null;
  created_at: string;
  runs?: any[];
}

const Automation: React.FC = () => {
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    type: 'seo_audit',
    schedule: 'daily',
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    fetchAutomations();
  }, []);

  const fetchAutomations = async () => {
    try {
      const response = await api.get('/automation');
      setAutomations(response.data);
    } catch (error) {
      console.error('Failed to fetch automations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: formData.name,
        type: formData.type,
        schedule: formData.schedule,
        config: {
          websiteId: null,
          alertOnScoreChange: true,
          scoreChangeThreshold: 5,
        },
        description: `${formData.type} automation - ${formData.schedule}`,
      };

      if (editingId) {
        await api.put(`/automation/${editingId}`, payload);
      } else {
        await api.post('/automation', payload);
      }
      setShowModal(false);
      setFormData({ name: '', type: 'seo_audit', schedule: 'daily' });
      setEditingId(null);
      fetchAutomations();
    } catch (error: any) {
      console.error('Failed to save automation:', error);
      alert(error.response?.data?.message || 'Failed to save automation');
    }
  };

  const handleEdit = (automation: Automation) => {
    setFormData({
      name: automation.name,
      type: automation.type,
      schedule: automation.schedule,
    });
    setEditingId(automation.id);
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this automation?')) {
      try {
        await api.delete(`/automation/${id}`);
        fetchAutomations();
      } catch (error) {
        console.error('Failed to delete automation:', error);
      }
    }
  };

  const handleRun = async (id: string) => {
    try {
      await api.post(`/automation/${id}/run`);
      alert('Automation started!');
      fetchAutomations();
    } catch (error) {
      console.error('Failed to run automation:', error);
    }
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      'seo_audit': 'SEO Audit',
      'keyword_tracking': 'Keyword Tracking',
      'backlink_check': 'Backlink Check',
      'competitor_monitor': 'Competitor Monitor',
      'social_media_post': 'Social Media',
      'report_generation': 'Report Generation',
    };
    return labels[type] || type;
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Automation</h1>
          <p>Manage automated SEO tasks</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={20} />
          Create Automation
        </button>
      </div>

      {loading ? (
        <div className="loading">Loading...</div>
      ) : automations.length === 0 ? (
        <div className="empty-state">
          <Zap size={48} />
          <p>No automations created yet</p>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            Create Your First Automation
          </button>
        </div>
      ) : (
        <div className="automation-grid">
          {automations.map((automation) => (
            <div key={automation.id} className="automation-card">
              <div className="automation-header">
                <div className="automation-icon">
                  <Zap size={24} color="white" />
                </div>
                <div className="automation-info">
                  <h3>{automation.name}</h3>
                  <span className={`status-badge ${automation.is_active ? 'active' : 'inactive'}`}>
                    {automation.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
              <div className="automation-details">
                <div className="detail-item">
                  <span className="detail-label">Type:</span>
                  <span>{getTypeLabel(automation.type)}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Schedule:</span>
                  <span>{automation.schedule}</span>
                </div>
                {automation.last_run && (
                  <div className="detail-item">
                    <span className="detail-label">Last Run:</span>
                    <span>{new Date(automation.last_run).toLocaleString()}</span>
                  </div>
                )}
              </div>
              <div className="automation-actions">
                <button
                  className="btn btn-sm btn-secondary"
                  onClick={() => handleRun(automation.id)}
                  title="Run Now"
                >
                  <Play size={16} />
                  Run
                </button>
                <button
                  className="icon-btn"
                  onClick={() => handleEdit(automation)}
                  title="Edit"
                >
                  <Edit size={16} />
                </button>
                <button
                  className="icon-btn danger"
                  onClick={() => handleDelete(automation.id)}
                  title="Delete"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>{editingId ? 'Edit Automation' : 'Create Automation'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  placeholder="e.g., Daily SEO Audit"
                />
              </div>
              <div className="form-group">
                <label>Type</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  required
                  className="form-select"
                >
                  <option value="seo_audit">SEO Audit</option>
                  <option value="keyword_tracking">Keyword Tracking</option>
                  <option value="backlink_check">Backlink Monitoring</option>
                  <option value="competitor_monitor">Competitor Monitor</option>
                  <option value="report_generation">Report Generation</option>
                  <option value="social_media_post">Social Media Post</option>
                </select>
              </div>
              <div className="form-group">
                <label>Schedule</label>
                <select
                  value={formData.schedule}
                  onChange={(e) => setFormData({ ...formData, schedule: e.target.value })}
                  required
                  className="form-select"
                >
                  <option value="hourly">Hourly</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowModal(false);
                    setFormData({ name: '', type: 'seo_audit', schedule: 'daily' });
                    setEditingId(null);
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingId ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Automation;
