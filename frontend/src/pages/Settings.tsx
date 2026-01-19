import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { User, Lock, Bell, Key, Mail } from 'lucide-react';

interface ProfileData {
  firstName: string;
  lastName: string;
  email: string;
  timezone: string;
  language: string;
  bio: string;
  avatar?: string;
  emailVerified?: boolean;
}

interface NotificationPreference {
  type: string;
  emailEnabled: boolean;
  inAppEnabled: boolean;
  pushEnabled: boolean;
  threshold?: number;
}

const Settings: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [notificationPrefs, setNotificationPrefs] = useState<Record<string, NotificationPreference>>({});
  const [apiKeys, setApiKeys] = useState<any[]>([]);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const { register, handleSubmit, formState: { errors }, reset } = useForm<ProfileData>();

  useEffect(() => {
    loadProfile();
    loadNotificationPreferences();
    loadApiKeys();
  }, []);

  const loadProfile = async () => {
    try {
      const response = await api.get('/users/profile');
      setProfile(response.data);
      reset(response.data);
    } catch (error: any) {
      toast.error('Failed to load profile');
    }
  };

  const loadNotificationPreferences = async () => {
    try {
      const response = await api.get('/users/notification-preferences');
      setNotificationPrefs(response.data);
    } catch (error: any) {
      toast.error('Failed to load notification preferences');
    }
  };

  const loadApiKeys = async () => {
    try {
      const response = await api.get('/users/api-keys');
      setApiKeys(response.data);
    } catch (error: any) {
      toast.error('Failed to load API keys');
    }
  };

  const onProfileSubmit = async (data: ProfileData) => {
    setLoading(true);
    try {
      await api.put('/users/profile', data);
      toast.success('Profile updated successfully');
      loadProfile();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('avatar', file);

    try {
      await api.post('/users/profile/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Avatar updated successfully');
      loadProfile();
    } catch (error: any) {
      toast.error('Failed to upload avatar');
    }
  };

  const handlePasswordChange = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      await api.post('/users/change-password', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      toast.success('Password changed successfully');
      setShowPasswordForm(false);
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  const handleNotificationToggle = async (type: string, field: 'emailEnabled' | 'inAppEnabled' | 'pushEnabled') => {
    const updated = {
      ...notificationPrefs,
      [type]: {
        ...notificationPrefs[type],
        [field]: !notificationPrefs[type][field],
      },
    };
    setNotificationPrefs(updated);

    try {
      await api.put('/users/notification-preferences', {
        preferences: Object.values(updated),
      });
      toast.success('Notification preferences updated');
    } catch (error: any) {
      toast.error('Failed to update preferences');
      loadNotificationPreferences();
    }
  };

  const handleAddApiKey = async (serviceName: string, apiKey: string) => {
    try {
      await api.post('/users/api-keys', { serviceName, apiKey });
      toast.success('API key added successfully');
      loadApiKeys();
    } catch (error: any) {
      toast.error('Failed to add API key');
    }
  };

  const handleDeleteApiKey = async (serviceName: string) => {
    if (!confirm('Are you sure you want to delete this API key?')) return;

    try {
      await api.delete(`/users/api-keys/${serviceName}`);
      toast.success('API key deleted');
      loadApiKeys();
    } catch (error: any) {
      toast.error('Failed to delete API key');
    }
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'password', label: 'Password', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'api-keys', label: 'API Keys', icon: Key },
    { id: 'email', label: 'Email Verification', icon: Mail },
  ];

  return (
    <div className="settings-page">
      <div className="settings-header">
        <h1>Settings</h1>
        <p>Manage your account settings and preferences</p>
      </div>

      <div className="settings-tabs">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <tab.icon size={20} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="settings-content">
        {activeTab === 'profile' && (
          <div className="settings-section">
            <h2>Profile Information</h2>
            <form onSubmit={handleSubmit(onProfileSubmit)}>
              <div className="avatar-section">
                <div className="avatar-preview">
                  {profile?.avatar ? (
                    <img src={profile.avatar} alt="Avatar" />
                  ) : (
                    <div className="avatar-placeholder">
                      {user?.firstName?.[0]}{user?.lastName?.[0]}
                    </div>
                  )}
                </div>
                <label className="upload-button">
                  <input type="file" accept="image/*" onChange={handleAvatarUpload} />
                  Change Avatar
                </label>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label>First Name</label>
                  <input
                    type="text"
                    {...register('firstName', { required: 'First name is required' })}
                  />
                  {errors.firstName && <span className="error">{errors.firstName.message}</span>}
                </div>

                <div className="form-group">
                  <label>Last Name</label>
                  <input
                    type="text"
                    {...register('lastName', { required: 'Last name is required' })}
                  />
                  {errors.lastName && <span className="error">{errors.lastName.message}</span>}
                </div>

                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    {...register('email', { required: 'Email is required' })}
                  />
                  {errors.email && <span className="error">{errors.email.message}</span>}
                </div>

                <div className="form-group">
                  <label>Timezone</label>
                  <select {...register('timezone')}>
                    <option value="UTC">UTC</option>
                    <option value="America/New_York">Eastern Time</option>
                    <option value="America/Chicago">Central Time</option>
                    <option value="America/Denver">Mountain Time</option>
                    <option value="America/Los_Angeles">Pacific Time</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Language</label>
                  <select {...register('language')}>
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                    <option value="de">German</option>
                  </select>
                </div>

                <div className="form-group full-width">
                  <label>Bio</label>
                  <textarea
                    {...register('bio')}
                    rows={4}
                    placeholder="Tell us about yourself..."
                  />
                </div>
              </div>

              <button type="submit" className="primary-button" disabled={loading}>
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        )}

        {activeTab === 'password' && (
          <div className="settings-section">
            <h2>Change Password</h2>
            <div className="password-form">
              <div className="form-group">
                <label>Current Password</label>
                <input
                  type="password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>New Password</label>
                <input
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                />
                <small>Must be at least 8 characters with uppercase, lowercase, number, and special character</small>
              </div>

              <div className="form-group">
                <label>Confirm New Password</label>
                <input
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                />
              </div>

              <button onClick={handlePasswordChange} className="primary-button" disabled={loading}>
                {loading ? 'Changing...' : 'Change Password'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="settings-section">
            <h2>Notification Preferences</h2>
            <div className="notification-groups">
              <div className="notification-group">
                <h3>SEO</h3>
                {Object.entries(notificationPrefs)
                  .filter(([type]) => type.includes('seo') || type.includes('audit') || type.includes('keyword') || type.includes('backlink'))
                  .map(([type, pref]) => (
                    <div key={type} className="notification-item">
                      <div className="notification-info">
                        <strong>{type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</strong>
                        <small>Get notified about {type.replace(/_/g, ' ')}</small>
                      </div>
                      <div className="notification-toggles">
                        <label>
                          <input
                            type="checkbox"
                            checked={pref.emailEnabled}
                            onChange={() => handleNotificationToggle(type, 'emailEnabled')}
                          />
                          Email
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={pref.inAppEnabled}
                            onChange={() => handleNotificationToggle(type, 'inAppEnabled')}
                          />
                          In-App
                        </label>
                      </div>
                    </div>
                  ))}
              </div>

              <div className="notification-group">
                <h3>Reports</h3>
                {Object.entries(notificationPrefs)
                  .filter(([type]) => type.includes('report'))
                  .map(([type, pref]) => (
                    <div key={type} className="notification-item">
                      <div className="notification-info">
                        <strong>{type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</strong>
                      </div>
                      <div className="notification-toggles">
                        <label>
                          <input
                            type="checkbox"
                            checked={pref.emailEnabled}
                            onChange={() => handleNotificationToggle(type, 'emailEnabled')}
                          />
                          Email
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={pref.inAppEnabled}
                            onChange={() => handleNotificationToggle(type, 'inAppEnabled')}
                          />
                          In-App
                        </label>
                      </div>
                    </div>
                  ))}
              </div>

              <div className="notification-group">
                <h3>Security</h3>
                {Object.entries(notificationPrefs)
                  .filter(([type]) => type.includes('security') || type.includes('automation'))
                  .map(([type, pref]) => (
                    <div key={type} className="notification-item">
                      <div className="notification-info">
                        <strong>{type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</strong>
                      </div>
                      <div className="notification-toggles">
                        <label>
                          <input
                            type="checkbox"
                            checked={pref.emailEnabled}
                            onChange={() => handleNotificationToggle(type, 'emailEnabled')}
                          />
                          Email
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={pref.inAppEnabled}
                            onChange={() => handleNotificationToggle(type, 'inAppEnabled')}
                          />
                          In-App
                        </label>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'api-keys' && (
          <div className="settings-section">
            <h2>API Keys</h2>
            <div className="api-keys-list">
              {apiKeys.map(key => (
                <div key={key.id} className="api-key-item">
                  <div className="api-key-info">
                    <strong>{key.serviceName}</strong>
                    <span className="masked-key">{key.maskedKey}</span>
                    {key.lastUsedAt && (
                      <small>Last used: {new Date(key.lastUsedAt).toLocaleDateString()}</small>
                    )}
                  </div>
                  <div className="api-key-actions">
                    <button onClick={() => api.post(`/users/api-keys/${key.serviceName}/test`)}>
                      Test
                    </button>
                    <button onClick={() => handleDeleteApiKey(key.serviceName)} className="danger">
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="add-api-key">
              <h3>Add New API Key</h3>
              <AddApiKeyForm onAdd={handleAddApiKey} />
            </div>
          </div>
        )}

        {activeTab === 'email' && (
          <div className="settings-section">
            <h2>Email Verification</h2>
            {profile?.emailVerified ? (
              <div className="verified-badge">
                <Mail size={24} />
                <div>
                  <strong>Email Verified</strong>
                  <p>Your email address has been verified.</p>
                </div>
              </div>
            ) : (
              <div className="verification-prompt">
                <p>Your email address has not been verified.</p>
                <button
                  onClick={async () => {
                    try {
                      await api.post('/auth/send-verification', { userId: user?.id });
                      toast.success('Verification email sent!');
                    } catch (error: any) {
                      toast.error('Failed to send verification email');
                    }
                  }}
                  className="primary-button"
                >
                  Send Verification Email
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const AddApiKeyForm: React.FC<{ onAdd: (service: string, key: string) => void }> = ({ onAdd }) => {
  const [service, setService] = useState('');
  const [key, setKey] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (service && key) {
      onAdd(service, key);
      setService('');
      setKey('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="api-key-form">
      <select value={service} onChange={(e) => setService(e.target.value)} required>
        <option value="">Select Service</option>
        <option value="openai">OpenAI</option>
        <option value="google_pagespeed">Google PageSpeed Insights</option>
        <option value="google_search_console">Google Search Console</option>
        <option value="meta">Meta (Facebook/Instagram)</option>
        <option value="twitter">Twitter/X</option>
        <option value="linkedin">LinkedIn</option>
      </select>
      <input
        type="text"
        placeholder="API Key"
        value={key}
        onChange={(e) => setKey(e.target.value)}
        required
      />
      <button type="submit" className="primary-button">Add Key</button>
    </form>
  );
};

export default Settings;
