import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROUTES } from '../utils/constants';

const Landing: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-container">
          <div className="landing-nav">
            <div className="landing-logo">AutoSEO</div>
            <div className="landing-nav-links">
              {isAuthenticated ? (
                <Link to={ROUTES.DASHBOARD} className="landing-btn landing-btn-primary">
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link to={ROUTES.LOGIN} className="landing-link">
                    Login
                  </Link>
                  <Link to={ROUTES.REGISTER} className="landing-btn landing-btn-primary">
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="landing-main">
        <section className="landing-hero">
          <div className="landing-container">
            <h1 className="landing-hero-title">SEO Management Platform</h1>
            <p className="landing-hero-subtitle">
              Track keywords, monitor backlinks, audit websites, and automate SEO tasks in one place.
            </p>
            {!isAuthenticated && (
              <div className="landing-hero-actions">
                <Link to={ROUTES.REGISTER} className="landing-btn landing-btn-large landing-btn-primary">
                  Start Free Trial
                </Link>
                <Link to={ROUTES.LOGIN} className="landing-btn landing-btn-large landing-btn-secondary">
                  Sign In
                </Link>
              </div>
            )}
          </div>
        </section>

        <section className="landing-features">
          <div className="landing-container">
            <h2 className="landing-section-title">Features</h2>
            <div className="landing-features-grid">
              <div className="landing-feature-card">
                <h3>Website Management</h3>
                <p>Add and manage multiple websites. Track their performance and connect with CMS platforms.</p>
              </div>
              <div className="landing-feature-card">
                <h3>SEO Audits</h3>
                <p>Run comprehensive SEO audits to identify issues and opportunities for improvement.</p>
              </div>
              <div className="landing-feature-card">
                <h3>Keyword Tracking</h3>
                <p>Monitor keyword rankings and track changes over time to measure your SEO progress.</p>
              </div>
              <div className="landing-feature-card">
                <h3>Backlink Monitoring</h3>
                <p>Keep track of your backlinks and monitor new links to your websites.</p>
              </div>
              <div className="landing-feature-card">
                <h3>Analytics Dashboard</h3>
                <p>View comprehensive analytics and reports to understand your SEO performance.</p>
              </div>
              <div className="landing-feature-card">
                <h3>Automation</h3>
                <p>Automate repetitive SEO tasks to save time and improve efficiency.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-cta">
          <div className="landing-container">
            <h2 className="landing-section-title">Ready to Get Started?</h2>
            <p className="landing-cta-text">
              Join today and start improving your SEO performance.
            </p>
            {!isAuthenticated && (
              <Link to={ROUTES.REGISTER} className="landing-btn landing-btn-large landing-btn-primary">
                Create Account
              </Link>
            )}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container">
          <p>AutoSEO Platform. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
