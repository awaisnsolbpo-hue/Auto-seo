import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Plus, TrendingUp, Edit, Trash2 } from 'lucide-react';

interface Keyword {
  id: string;
  keyword: string;
  websiteId: string;
  currentRank: number | null;
  targetRank: number;
  createdAt: string;
}

const Keywords: React.FC = () => {
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [websites, setWebsites] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    keyword: '',
    websiteId: '',
    targetRank: 1,
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [keywordsRes, websitesRes] = await Promise.all([
        api.get('/keywords'),
        api.get('/websites'),
      ]);
      setKeywords(keywordsRes.data);
      setWebsites(websitesRes.data);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/keywords/${editingId}`, formData);
      } else {
        await api.post('/keywords', formData);
      }
      setShowModal(false);
      setFormData({ keyword: '', websiteId: '', targetRank: 1 });
      setEditingId(null);
      fetchData();
    } catch (error) {
      console.error('Failed to save keyword:', error);
    }
  };

  const handleEdit = (keyword: Keyword) => {
    setFormData({
      keyword: keyword.keyword,
      websiteId: keyword.websiteId,
      targetRank: keyword.targetRank,
    });
    setEditingId(keyword.id);
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this keyword?')) {
      try {
        await api.delete(`/keywords/${id}`);
        fetchData();
      } catch (error) {
        console.error('Failed to delete keyword:', error);
      }
    }
  };

  const getWebsiteName = (websiteId: string) => {
    const website = websites.find((w) => w.id === websiteId);
    return website?.name || 'Unknown';
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Keywords</h1>
          <p>Track and manage your keywords</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={20} />
          Add Keyword
        </button>
      </div>

      {loading ? (
        <div className="loading">Loading...</div>
      ) : keywords.length === 0 ? (
        <div className="empty-state">
          <TrendingUp size={48} />
          <p>No keywords added yet</p>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            Add Your First Keyword
          </button>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Keyword</th>
                <th>Website</th>
                <th>Current Rank</th>
                <th>Target Rank</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {keywords.map((keyword) => (
                <tr key={keyword.id}>
                  <td>
                    <strong>{keyword.keyword}</strong>
                  </td>
                  <td>{getWebsiteName(keyword.websiteId)}</td>
                  <td>
                    {keyword.currentRank ? (
                      <span className="rank-badge">{keyword.currentRank}</span>
                    ) : (
                      <span className="text-muted">Not tracked</span>
                    )}
                  </td>
                  <td>
                    <span className="rank-badge target">{keyword.targetRank}</span>
                  </td>
                  <td>
                    <div className="table-actions">
                      <button
                        className="icon-btn"
                        onClick={() => handleEdit(keyword)}
                        title="Edit"
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        className="icon-btn danger"
                        onClick={() => handleDelete(keyword.id)}
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>{editingId ? 'Edit Keyword' : 'Add Keyword'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Keyword</label>
                <input
                  type="text"
                  value={formData.keyword}
                  onChange={(e) => setFormData({ ...formData, keyword: e.target.value })}
                  required
                  placeholder="Enter keyword"
                />
              </div>
              <div className="form-group">
                <label>Website</label>
                <select
                  value={formData.websiteId}
                  onChange={(e) => setFormData({ ...formData, websiteId: e.target.value })}
                  required
                  className="form-select"
                >
                  <option value="">Select website</option>
                  {websites.map((website) => (
                    <option key={website.id} value={website.id}>
                      {website.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Target Rank</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={formData.targetRank}
                  onChange={(e) =>
                    setFormData({ ...formData, targetRank: parseInt(e.target.value) })
                  }
                  required
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowModal(false);
                    setFormData({ keyword: '', websiteId: '', targetRank: 1 });
                    setEditingId(null);
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingId ? 'Update' : 'Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Keywords;
