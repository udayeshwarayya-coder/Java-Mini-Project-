import React, { useState } from 'react';
import { X, Lock } from 'lucide-react';
import type { AuthStatus } from '../types';

interface AdminAuthModalProps {
  isOpen: boolean;
  authStatus: AuthStatus;
  onClose: () => void;
  onSuccess: (token: string, username: string) => void;
}

export const AdminAuthModal: React.FC<AdminAuthModalProps> = ({
  isOpen,
  authStatus,
  onClose,
  onSuccess,
}) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const isSetup = authStatus.needsSetup;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (isSetup && password.length < 6) {
      setError('Choose a password with at least 6 characters.');
      return;
    }
    if (isSetup && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isSetup ? '/api/auth/setup' : '/api/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await response.json()) as { token?: string; username?: string; error?: string };
      if (!response.ok || !data.token || !data.username) {
        setError(data.error || 'Sign-in failed. Check your credentials.');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onSuccess(data.token, data.username);
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E2DDD3] bg-white p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#78716C]">
              {isSetup ? 'First-Run Admin Setup' : 'Protected Management Access'}
            </p>
            <h2
              id="auth-modal-title"
              className="mt-1 font-serif text-2xl font-semibold text-[#1C1917]"
            >
              {isSetup ? 'Claim Admin Account' : 'Admin Sign In'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in dialog"
            className="rounded-lg p-2 text-[#57534E] transition-colors hover:bg-[#F1EDE5] hover:text-[#1C1917]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
          {isSetup
            ? 'No ADMIN_PASSWORD environment variable is set yet. Choose an admin password below to unlock adding, editing, and deleting reports in this session.'
            : 'Sign in to add, edit, delete activities, and upload report photographs (max 4 MB total per submission).'}
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#B91C1C]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="admin-username" className="block text-sm font-medium text-[#1C1917]">
              Username
            </label>
            <input
              id="admin-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#F8F6F1] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-medium text-[#1C1917]">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSetup ? 'new-password' : 'current-password'}
              required
              className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#F8F6F1] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20"
            />
          </div>

          {isSetup && (
            <div>
              <label htmlFor="admin-confirm" className="block text-sm font-medium text-[#1C1917]">
                Confirm Password
              </label>
              <input
                id="admin-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
                className="mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#F8F6F1] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap rounded-lg border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F1EDE5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#172E6E] disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              {submitting ? 'Verifying...' : isSetup ? 'Create & Sign In' : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
