import React, { useState, useEffect } from 'react';
import { Calendar, MessageSquare, BarChart3, Plus, Link as LinkIcon, Clock, CheckCircle, XCircle } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

const Social: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'calendar' | 'posts' | 'analytics' | 'accounts'>('calendar');
  const [accounts, setAccounts] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [showPostModal, setShowPostModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);

  useEffect(() => {
    if (activeTab === 'accounts') {
      fetchAccounts();
    } else if (activeTab === 'posts') {
      fetchPosts();
    } else if (activeTab === 'analytics') {
      fetchAnalytics();
    }
  }, [activeTab]);

  const fetchAccounts = async () => {
    try {
      const response = await api.get('/social/accounts');
      setAccounts(response.data);
    } catch (error) {
      console.error('Failed to fetch accounts:', error);
    }
  };

  const fetchPosts = async () => {
    try {
      const response = await api.get('/social/posts');
      setPosts(response.data);
    } catch (error) {
      console.error('Failed to fetch posts:', error);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const response = await api.get('/social/analytics');
      setAnalytics(response.data);
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
    }
  };


  const tabs = [
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'posts', label: 'Posts', icon: MessageSquare },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'accounts', label: 'Accounts', icon: LinkIcon },
  ];

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Social Media</h1>
          <p>Manage your social media presence</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowPostModal(true)}>
          <Plus size={20} />
          Create Post
        </button>
      </div>

      <div className="social-tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              className={`social-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id as any)}
            >
              <Icon size={20} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="social-content">
        {activeTab === 'calendar' && (
          <div className="calendar-view">
            <div className="calendar-header">
              <h2>Content Calendar</h2>
              <div className="view-selector">
                <button className="view-btn active">Month</button>
                <button className="view-btn">Week</button>
                <button className="view-btn">Day</button>
              </div>
            </div>
            <div className="calendar-placeholder">
              <Calendar size={48} />
              <p>Calendar view coming soon</p>
              <p className="text-muted">Schedule and manage your social media posts</p>
            </div>
          </div>
        )}

        {activeTab === 'posts' && (
          <div className="posts-view">
            <div className="posts-list">
              {posts.length === 0 ? (
                <div className="empty-state">
                  <MessageSquare size={48} />
                  <p>No posts yet</p>
                  <button className="btn btn-primary" onClick={() => setShowPostModal(true)}>
                    Create Your First Post
                  </button>
                </div>
              ) : (
                posts.map((post) => (
                  <div key={post.id} className="post-card">
                    <div className="post-header">
                      <div className="post-platforms">
                        {post.platforms.map((platform: string) => (
                          <span key={platform} className="platform-badge">
                            {platform}
                          </span>
                        ))}
                      </div>
                      <div className={`post-status ${post.status}`}>
                        {post.status === 'posted' ? (
                          <CheckCircle size={16} />
                        ) : post.status === 'failed' ? (
                          <XCircle size={16} />
                        ) : (
                          <Clock size={16} />
                        )}
                        <span>{post.status}</span>
                      </div>
                    </div>
                    <div className="post-content">{post.content}</div>
                    <div className="post-footer">
                      <span className="post-date">
                        {post.scheduled_for
                          ? `Scheduled: ${format(new Date(post.scheduled_for), 'MMM dd, yyyy h:mm a')}`
                          : post.posted_at
                          ? `Posted: ${format(new Date(post.posted_at), 'MMM dd, yyyy h:mm a')}`
                          : 'Draft'}
                      </span>
                      {post.engagement_metrics && (
                        <div className="post-engagement">
                          <span>Likes: {post.engagement_metrics.likes || 0}</span>
                          <span>Comments: {post.engagement_metrics.comments || 0}</span>
                          <span>Shares: {post.engagement_metrics.shares || 0}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="analytics-view">
            {analytics ? (
              <div className="analytics-grid">
                <div className="analytics-card">
                  <h3>Total Posts</h3>
                  <div className="analytics-value">{analytics.totalPosts}</div>
                </div>
                <div className="analytics-card">
                  <h3>Total Engagement</h3>
                  <div className="analytics-value">{analytics.totalEngagement}</div>
                </div>
                <div className="analytics-card">
                  <h3>Avg Engagement</h3>
                  <div className="analytics-value">{analytics.avgEngagement}</div>
                </div>
                {analytics.bestPost && (
                  <div className="analytics-card full-width">
                    <h3>Best Performing Post</h3>
                    <div className="best-post">
                      <p>{analytics.bestPost.content}</p>
                      <div className="post-stats">
                        <span>Likes: {analytics.bestPost.engagement_metrics?.likes || 0}</span>
                        <span>Comments: {analytics.bestPost.engagement_metrics?.comments || 0}</span>
                        <span>Shares: {analytics.bestPost.engagement_metrics?.shares || 0}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="empty-state">
                <BarChart3 size={48} />
                <p>No analytics data yet</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'accounts' && (
          <div className="accounts-view">
            <div className="accounts-header">
              <h2>Connected Accounts</h2>
              <button className="btn btn-primary" onClick={() => setShowConnectModal(true)}>
                <Plus size={20} />
                Connect Account
              </button>
            </div>
            <div className="accounts-grid">
              {accounts.length === 0 ? (
                <div className="empty-state">
                  <LinkIcon size={48} />
                  <p>No accounts connected</p>
                  <button className="btn btn-primary" onClick={() => setShowConnectModal(true)}>
                    Connect Your First Account
                  </button>
                </div>
              ) : (
                accounts.map((account) => (
                  <div key={account.id} className="account-card">
                    <div className="account-info">
                      <h3>{account.platform}</h3>
                      <p>{account.profileData?.name || account.profileData?.username}</p>
                    </div>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => api.delete(`/social/accounts/${account.id}`).then(fetchAccounts)}
                    >
                      Disconnect
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create Post Modal */}
      {showPostModal && (
        <CreatePostModal
          onClose={() => setShowPostModal(false)}
          onSuccess={() => {
            setShowPostModal(false);
            fetchPosts();
          }}
        />
      )}

      {/* Connect Account Modal */}
      {showConnectModal && (
        <ConnectAccountModal
          onClose={() => setShowConnectModal(false)}
          onSuccess={() => {
            setShowConnectModal(false);
            fetchAccounts();
          }}
        />
      )}
    </div>
  );
};

const CreatePostModal: React.FC<{ onClose: () => void; onSuccess: () => void }> = ({ onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    platforms: [] as string[],
    content: '',
    scheduledFor: '',
  });
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const response = await api.post('/social/generate', {
        platform: 'twitter',
        contentType: 'seo_tip',
        tone: 'professional',
        length: 'medium',
        includeCTA: true,
        hashtagStrategy: 'niche',
        emojiUsage: 'minimal',
      });
      setFormData({ ...formData, content: response.data.generatedText });
      toast.success('Content generated!');
    } catch (error) {
      toast.error('Failed to generate content');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/social/posts', formData);
      toast.success('Post created!');
      onSuccess();
    } catch (error) {
      toast.error('Failed to create post');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content large" onClick={(e) => e.stopPropagation()}>
        <h2>Create Post</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Platforms</label>
            <div className="platform-checkboxes">
              {['facebook', 'twitter', 'linkedin', 'instagram'].map((platform) => (
                <label key={platform}>
                  <input
                    type="checkbox"
                    checked={formData.platforms.includes(platform)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setFormData({ ...formData, platforms: [...formData.platforms, platform] });
                      } else {
                        setFormData({ ...formData, platforms: formData.platforms.filter((p) => p !== platform) });
                      }
                    }}
                  />
                  {platform}
                </label>
              ))}
            </div>
          </div>
          <div className="form-group">
            <div className="form-header">
              <label>Content</label>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleGenerate} disabled={generating}>
                {generating ? 'Generating...' : 'Generate with AI'}
              </button>
            </div>
            <textarea
              value={formData.content}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              rows={6}
              required
              placeholder="Write your post content..."
            />
            <small>{formData.content.length} characters</small>
          </div>
          <div className="form-group">
            <label>Schedule (optional)</label>
            <input
              type="datetime-local"
              value={formData.scheduledFor}
              onChange={(e) => setFormData({ ...formData, scheduledFor: e.target.value })}
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {formData.scheduledFor ? 'Schedule' : 'Post Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ConnectAccountModal: React.FC<{ onClose: () => void; onSuccess: () => void }> = ({ onClose, onSuccess }) => {
  const [platforms, setPlatforms] = useState<any[]>([]);
  const [connecting, setConnecting] = useState<string | null>(null);

  useEffect(() => {
    api.get('/social/platforms').then((res) => setPlatforms(res.data));
  }, []);

  const handleConnect = async (platformId: string) => {
    try {
      setConnecting(platformId);
      const response = await api.post(`/social/accounts/connect/${platformId}`);
      
      if (response.data.auth_url) {
        // Redirect to OAuth
        window.location.href = response.data.auth_url;
      } else {
        toast.error('Failed to get OAuth URL');
        setConnecting(null);
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to connect account');
      setConnecting(null);
    }
  };

  // Check for OAuth callback success/error
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const connected = urlParams.get('connected');
    const success = urlParams.get('success');
    const error = urlParams.get('error');

    if (connected && success === 'true') {
      toast.success(`${connected} connected successfully!`);
      onSuccess();
      // Clean URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (error) {
      toast.error(`Connection failed: ${decodeURIComponent(error)}`);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h2>Connect Social Account</h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          Connect your social media accounts to schedule and publish posts
        </p>
        <div className="platforms-grid">
          {platforms.map((platform) => (
            <button
              key={platform.id}
              className="platform-card"
              onClick={() => handleConnect(platform.id)}
              disabled={connecting === platform.id}
            >
              <div className="platform-icon">
                {platform.name[0]}
              </div>
              <span>{platform.name}</span>
              {connecting === platform.id && (
                <div style={{ marginTop: '0.5rem' }}>
                  <div className="loading" style={{ width: '16px', height: '16px', margin: '0 auto' }}></div>
                </div>
              )}
            </button>
          ))}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default Social;
