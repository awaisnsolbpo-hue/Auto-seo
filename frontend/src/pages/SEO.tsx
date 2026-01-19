import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Search, Play, FileText } from 'lucide-react';

interface Website {
  id: string;
  name: string;
  url: string;
}

interface AuditResult {
  id: string;
  websiteId: string;
  score: number;
  status: string;
  createdAt: string;
}

const SEO: React.FC = () => {
  const [websites, setWebsites] = useState<Website[]>([]);
  const [selectedWebsite, setSelectedWebsite] = useState<string>('');
  const [auditResults, setAuditResults] = useState<AuditResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    fetchWebsites();
  }, []);

  useEffect(() => {
    if (selectedWebsite) {
      fetchAuditResults();
    }
  }, [selectedWebsite]);

  const fetchWebsites = async () => {
    try {
      const response = await api.get('/websites');
      setWebsites(response.data);
      if (response.data.length > 0) {
        setSelectedWebsite(response.data[0].id);
      }
    } catch (error) {
      console.error('Failed to fetch websites:', error);
    }
  };

  const fetchAuditResults = async () => {
    if (!selectedWebsite) return;
    setLoading(true);
    try {
      const response = await api.get(`/seo/audit/${selectedWebsite}/results`);
      setAuditResults(response.data || []);
    } catch (error) {
      console.error('Failed to fetch audit results:', error);
    } finally {
      setLoading(false);
    }
  };

  const runAudit = async () => {
    if (!selectedWebsite) return;
    setRunning(true);
    try {
      await api.post(`/seo/audit/${selectedWebsite}`);
      setTimeout(() => {
        fetchAuditResults();
        setRunning(false);
      }, 2000);
    } catch (error) {
      console.error('Failed to run audit:', error);
      setRunning(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>SEO Audit</h1>
          <p>Run SEO audits and view results</p>
        </div>
        {selectedWebsite && (
          <button
            className="btn btn-primary"
            onClick={runAudit}
            disabled={running}
          >
            <Play size={20} />
            {running ? 'Running...' : 'Run Audit'}
          </button>
        )}
      </div>

      <div className="seo-content">
        <div className="form-group">
          <label>Select Website</label>
          <select
            value={selectedWebsite}
            onChange={(e) => setSelectedWebsite(e.target.value)}
            className="form-select"
          >
            <option value="">Select a website</option>
            {websites.map((website) => (
              <option key={website.id} value={website.id}>
                {website.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="loading">Loading audit results...</div>
        ) : auditResults.length === 0 ? (
          <div className="empty-state">
            <Search size={48} />
            <p>No audit results yet</p>
            <p className="text-muted">Run an audit to see results</p>
          </div>
        ) : (
          <div className="audit-results">
            {auditResults.map((audit) => (
              <div key={audit.id} className="audit-card">
                <div className="audit-header">
                  <FileText size={20} />
                  <div>
                    <div className="audit-date">
                      {new Date(audit.createdAt).toLocaleString()}
                    </div>
                    <div className="audit-status">{audit.status}</div>
                  </div>
                </div>
                <div className="audit-score">
                  Score: <strong>{audit.score}/100</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SEO;
