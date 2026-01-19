import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Plus, Globe, Edit, Trash2, Link as LinkIcon, CheckCircle, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface Website {
  id: string;
  url: string;
  name: string;
  createdAt: string;
  cms_type?: string;
  metadata?: any;
}

const Websites: React.FC = () => {
  const [websites, setWebsites] = useState<Website[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showCmsModal, setShowCmsModal] = useState(false);
  const [selectedWebsite, setSelectedWebsite] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: '', url: '' });
  const [cmsFormData, setCmsFormData] = useState({
    cmsType: 'wordpress',
    baseUrl: '',
    username: '',
    password: '',
    shopDomain: '',
    accessToken: '',
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    fetchWebsites();
  }, []);

  const fetchWebsites = async () => {
    try {
      const response = await api.get('/websites');
      setWebsites(response.data);
    } catch (error) {
      console.error('Failed to fetch websites:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/websites/${editingId}`, formData);
      } else {
        await api.post('/websites', formData);
      }
      setShowModal(false);
      setFormData({ name: '', url: '' });
      setEditingId(null);
      fetchWebsites();
    } catch (error) {
      console.error('Failed to save website:', error);
    }
  };

  const handleEdit = (website: Website) => {
    setFormData({ name: website.name, url: website.url });
    setEditingId(website.id);
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this website?')) {
      try {
        await api.delete(`/websites/${id}`);
        fetchWebsites();
      } catch (error) {
        console.error('Failed to delete website:', error);
      }
    }
  };

  const handleConnectCMS = (websiteId: string) => {
    setSelectedWebsite(websiteId);
    setShowCmsModal(true);
  };

  const handleCmsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWebsite) return;

    try {
      if (cmsFormData.cmsType === 'wordpress') {
        await api.post('/cms/wordpress/connect', {
          websiteId: selectedWebsite,
          baseUrl: cmsFormData.baseUrl,
          username: cmsFormData.username,
          password: cmsFormData.password,
        });
        toast.success('WordPress connected successfully!');
      } else if (cmsFormData.cmsType === 'shopify') {
        await api.post('/cms/shopify/connect', {
          websiteId: selectedWebsite,
          shopDomain: cmsFormData.shopDomain,
          accessToken: cmsFormData.accessToken,
        });
        toast.success('Shopify connected successfully!');
      }
      setShowCmsModal(false);
      setCmsFormData({
        cmsType: 'wordpress',
        baseUrl: '',
        username: '',
        password: '',
        shopDomain: '',
        accessToken: '',
      });
      fetchWebsites();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to connect CMS');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Websites</h1>
          <p>Manage your tracked websites</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={20} />
          Add Website
        </button>
      </div>

      {loading ? (
        <div className="loading">Loading...</div>
      ) : websites.length === 0 ? (
        <div className="empty-state">
          <Globe size={48} />
          <p>No websites added yet</p>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            Add Your First Website
          </button>
        </div>
      ) : (
        <div className="automation-grid">
          {websites.map((website) => (
            <div key={website.id} className="automation-card">
              <div className="automation-header">
                <div className="automation-icon">
                  <Globe size={24} />
                </div>
                <div className="automation-info">
                  <h3>{website.name}</h3>
                  {website.cms_type ? (
                    <span className="status-badge active">
                      <CheckCircle size={12} style={{ marginRight: '0.25rem', display: 'inline' }} />
                      {website.cms_type}
                    </span>
                  ) : (
                    <span className="status-badge inactive">No CMS</span>
                  )}
                </div>
              </div>
              <div className="automation-details">
                <div className="detail-item">
                  <span className="detail-label">URL:</span>
                  <a 
                    href={website.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    style={{ color: 'var(--primary-light)', textDecoration: 'none' }}
                  >
                    {website.url}
                  </a>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Created:</span>
                  <span>{new Date(website.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="automation-actions">
                {!website.cms_type && (
                  <button
                    className="btn btn-sm btn-secondary"
                    onClick={() => handleConnectCMS(website.id)}
                  >
                    <LinkIcon size={16} />
                    Connect CMS
                  </button>
                )}
                <button
                  className="icon-btn"
                  onClick={() => handleEdit(website)}
                  title="Edit"
                >
                  <Edit size={16} />
                </button>
                <button
                  className="icon-btn danger"
                  onClick={() => handleDelete(website.id)}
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
            <h2>{editingId ? 'Edit Website' : 'Add Website'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  placeholder="Website name"
                />
              </div>
              <div className="form-group">
                <label>URL</label>
                <input
                  type="url"
                  value={formData.url}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  required
                  placeholder="https://example.com"
                />
                <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  Avoid Cloudflare-protected sites (like chatgpt.com). Test with: example.com, wikipedia.org
                </p>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowModal(false);
                    setFormData({ name: '', url: '' });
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

      {/* CMS Connection Modal */}
      {showCmsModal && (
        <div className="modal-overlay" onClick={() => setShowCmsModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Connect CMS</h2>
            <form onSubmit={handleCmsSubmit}>
              <div className="form-group">
                <label>CMS Type</label>
                <select
                  value={cmsFormData.cmsType}
                  onChange={(e) => setCmsFormData({ ...cmsFormData, cmsType: e.target.value })}
                  className="form-select"
                >
                  <option value="wordpress">WordPress</option>
                  <option value="shopify">Shopify</option>
                </select>
              </div>

              {cmsFormData.cmsType === 'wordpress' && (
                <>
                  <div className="form-group">
                    <label>WordPress URL</label>
                    <input
                      type="url"
                      value={cmsFormData.baseUrl}
                      onChange={(e) => setCmsFormData({ ...cmsFormData, baseUrl: e.target.value })}
                      required
                      placeholder="https://yoursite.com"
                    />
                  </div>
                  <div className="form-group">
                    <label>Username</label>
                    <input
                      type="text"
                      value={cmsFormData.username}
                      onChange={(e) => setCmsFormData({ ...cmsFormData, username: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Application Password</label>
                    <input
                      type="password"
                      value={cmsFormData.password}
                      onChange={(e) => setCmsFormData({ ...cmsFormData, password: e.target.value })}
                      required
                      placeholder="Generate in WordPress → Users → Application Passwords"
                    />
                  </div>
                </>
              )}

              {cmsFormData.cmsType === 'shopify' && (
                <>
                  <div className="form-group">
                    <label>Shop Domain</label>
                    <input
                      type="text"
                      value={cmsFormData.shopDomain}
                      onChange={(e) => setCmsFormData({ ...cmsFormData, shopDomain: e.target.value })}
                      required
                      placeholder="your-shop (without .myshopify.com)"
                    />
                  </div>
                  <div className="form-group">
                    <label>Admin API Access Token</label>
                    <input
                      type="password"
                      value={cmsFormData.accessToken}
                      onChange={(e) => setCmsFormData({ ...cmsFormData, accessToken: e.target.value })}
                      required
                      placeholder="From Settings → Apps → Private apps"
                    />
                  </div>
                </>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowCmsModal(false);
                    setSelectedWebsite(null);
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Connect
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Websites;
