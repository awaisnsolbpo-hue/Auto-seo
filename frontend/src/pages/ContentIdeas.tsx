import React, { useState, useEffect } from 'react';
import { Lightbulb, Sparkles, Copy, RefreshCw } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';

interface ContentIdea {
  title: string;
  description: string;
  contentType: string;
  suggestedPlatforms: string[];
  estimatedEngagement: string;
}

const ContentIdeas: React.FC = () => {
  const [ideas, setIdeas] = useState<ContentIdea[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    contentType: 'social',
    topic: '',
    count: 10,
  });
  const [, setWebsites] = useState<any[]>([]);

  useEffect(() => {
    fetchWebsites();
  }, []);

  const fetchWebsites = async () => {
    try {
      const response = await api.get('/websites');
      setWebsites(response.data);
    } catch (error) {
      console.error('Failed to fetch websites:', error);
    }
  };

  const generateIdeas = async () => {
    setLoading(true);
    try {
      const response = await api.post('/content/ideas', filters);
      setIdeas(response.data);
      toast.success(`Generated ${response.data.length} content ideas!`);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to generate ideas');
    } finally {
      setLoading(false);
    }
  };

  const copyIdea = (idea: ContentIdea) => {
    const text = `${idea.title}\n\n${idea.description}`;
    navigator.clipboard.writeText(text);
    toast.success('Idea copied to clipboard!');
  };


  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Content Ideas</h1>
          <p>AI-powered content suggestions for your social media and blog</p>
        </div>
        <button className="btn btn-primary" onClick={generateIdeas} disabled={loading}>
          <Sparkles size={20} />
          {loading ? 'Generating...' : 'Generate Ideas'}
        </button>
      </div>

      <div className="ideas-filters">
        <div className="filter-group">
          <label>Content Type</label>
          <select
            value={filters.contentType}
            onChange={(e) => setFilters({ ...filters, contentType: e.target.value })}
            className="form-select"
          >
            <option value="social">Social Media</option>
            <option value="blog">Blog Post</option>
          </select>
        </div>
        <div className="filter-group">
          <label>Topic (optional)</label>
          <input
            type="text"
            value={filters.topic}
            onChange={(e) => setFilters({ ...filters, topic: e.target.value })}
            placeholder="e.g., SEO tips, keyword research"
            className="form-select"
          />
        </div>
        <div className="filter-group">
          <label>Number of Ideas</label>
          <select
            value={filters.count}
            onChange={(e) => setFilters({ ...filters, count: parseInt(e.target.value) })}
            className="form-select"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={15}>15</option>
            <option value={20}>20</option>
          </select>
        </div>
      </div>

      {ideas.length === 0 ? (
        <div className="empty-ideas">
          <Lightbulb size={64} />
          <h2>Ready to Generate Ideas?</h2>
          <p>Click "Generate Ideas" to get AI-powered content suggestions based on your preferences</p>
          <button className="btn btn-primary" onClick={generateIdeas} disabled={loading}>
            <Sparkles size={20} />
            {loading ? 'Generating...' : 'Generate Ideas'}
          </button>
        </div>
      ) : (
        <div className="ideas-grid">
          {ideas.map((idea, index) => (
            <div key={index} className="idea-card">
              <div className="idea-header">
                <h3>{idea.title}</h3>
                <div className="idea-actions">
                  <button className="icon-btn" onClick={() => copyIdea(idea)} title="Copy">
                    <Copy size={16} />
                  </button>
                </div>
              </div>
              <p className="idea-description">{idea.description}</p>
              <div className="idea-footer">
                <div className="idea-platforms">
                  {idea.suggestedPlatforms.map((platform) => (
                    <span key={platform} className="platform-tag">
                      {platform}
                    </span>
                  ))}
                </div>
                <div className="engagement-badge">
                  {idea.estimatedEngagement} engagement
                </div>
              </div>
              <div className="idea-type-badge">{idea.contentType}</div>
            </div>
          ))}
        </div>
      )}

      {ideas.length > 0 && (
        <div className="ideas-actions">
          <button className="btn btn-secondary" onClick={generateIdeas} disabled={loading}>
            <RefreshCw size={18} />
            Generate More
          </button>
        </div>
      )}
    </div>
  );
};

export default ContentIdeas;
