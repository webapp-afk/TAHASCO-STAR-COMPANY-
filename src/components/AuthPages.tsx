import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, KeyRound, ArrowLeft, CheckCircle2, AlertCircle, Lock, Mail } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { validatePasswordResetToken } from '../utils/erpLogic';
import { BRAND_BANNER_SRC } from '../constants/branding';
import type { PasswordResetToken } from '../types/erp';

type AuthScreen = 'login' | 'forgot' | 'reset';

export function AuthPages() {
  const { db, login, requestPasswordReset, completePasswordReset } = useErp();

  const initialResetToken = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('resetToken') ?? '';
  }, []);

  const [screen, setScreen] = useState<AuthScreen>(initialResetToken ? 'reset' : 'login');

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loginError, setLoginError] = useState('');

  // Forgot password state
  const [resetEmail, setResetEmail] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [issuedToken, setIssuedToken] = useState<PasswordResetToken | null>(null);

  // Reset password state
  const [tokenInput, setTokenInput] = useState(initialResetToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState(false);

  const tokenStatus = useMemo(() => {
    if (!tokenInput.trim()) return null;
    return validatePasswordResetToken(db.passwordResetTokens, tokenInput);
  }, [db.passwordResetTokens, tokenInput]);

  useEffect(() => {
    if (initialResetToken) {
      setScreen('reset');
      setTokenInput(initialResetToken);
    }
  }, [initialResetToken]);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const res = login(identifier, password, rememberMe);
    if (res.ok === false) {
      setLoginError(res.error);
    }
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    setIssuedToken(null);
    const res = requestPasswordReset(resetEmail);
    if (res.ok === false) {
      setForgotError(res.error);
      return;
    }
    setIssuedToken(res.token);
  };

  const handleOpenResetLink = (token: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('resetToken', token);
    window.history.replaceState({}, '', url.toString());
    setTokenInput(token);
    setResetError('');
    setResetSuccess(false);
    setScreen('reset');
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    if (newPassword !== confirmPassword) {
      setResetError('Passwords do not match.');
      return;
    }
    const res = completePasswordReset(tokenInput, newPassword);
    if (res.ok === false) {
      setResetError(res.error);
      return;
    }
    setResetSuccess(true);
    const url = new URL(window.location.href);
    url.searchParams.delete('resetToken');
    window.history.replaceState({}, '', url.toString());
  };

  const heroImage = db.settings.logoDataUrl || BRAND_BANNER_SRC;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Left Brand Showcase Column */}
        <div className="lg:w-[54%] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col items-center justify-center p-6 sm:p-10 lg:p-14">
          <div className="w-full max-w-2xl">
            <img
              src={heroImage}
              alt={`${db.settings.companyName} — Build Better. Live Stronger.`}
              referrerPolicy="no-referrer"
              className="w-full h-auto max-h-[460px] object-contain mx-auto"
            />
          </div>
          <p className="mt-6 text-center text-sm sm:text-base text-slate-600 max-w-lg leading-relaxed">
            Inventory, Point of Sale, Customer Receipts &amp; Monthly Revenue Control for building materials and construction supplies.
          </p>
        </div>

        {/* Right Auth Form Column */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-7 sm:p-8 shadow-sm">
          {screen === 'login' && (
            <>
              <div>
                <p className="text-xs font-semibold text-[#EA580C]">
                  {db.settings.companyName}
                </p>
                <h1 className="mt-1 text-2xl font-display font-bold text-[#0A2259]">
                  Sign in to workspace
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Enter your account credentials to continue.
                </p>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="login-identifier" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Email or username
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Enter your email or username"
                    required
                    className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0A2259] focus:outline-none focus:ring-2 focus:ring-[#0A2259]/20"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotError('');
                        setIssuedToken(null);
                        setScreen('forgot');
                      }}
                      className="text-xs font-medium text-[#EA580C] hover:text-[#C2410C] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      required
                      className="w-full h-11 rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0A2259] focus:outline-none focus:ring-2 focus:ring-[#0A2259]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#0A2259] focus:ring-[#0A2259]"
                    />
                    <span>Remember me on this terminal</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-lg bg-[#0A2259] hover:bg-[#081B47] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Sign In
                </button>
              </form>
            </>
          )}

          {screen === 'forgot' && (
            <>
              <button
                type="button"
                onClick={() => setScreen('login')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-4 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to sign in
              </button>

              <h1 className="text-2xl font-display font-bold text-[#0A2259]">
                Reset your password
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Enter your registered email address to generate a time-limited password reset link.
              </p>

              {forgotError && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{forgotError}</span>
                </div>
              )}

              <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="forgot-email"
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="name@company.com"
                      required
                      className="w-full h-11 rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 focus:border-[#0A2259] focus:outline-none focus:ring-2 focus:ring-[#0A2259]/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-lg bg-[#0A2259] hover:bg-[#081B47] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Send Reset Link
                </button>
              </form>

              {issuedToken && (
                <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 space-y-3">
                  <div className="flex items-start gap-2 text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                    <div className="text-sm">
                      <p className="font-semibold">Password reset link dispatched</p>
                      <p className="text-xs text-emerald-700 mt-0.5">
                        A 30-minute single-use reset token was generated for {issuedToken.email}.
                      </p>
                    </div>
                  </div>
                  <div className="rounded bg-white border border-emerald-200 p-2.5 text-xs font-mono text-slate-700 break-all">
                    Token: {issuedToken.token}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenResetLink(issuedToken.token)}
                    className="w-full h-10 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Open Reset Link &amp; Set New Password
                  </button>
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-slate-200 text-center">
                <button
                  type="button"
                  onClick={() => setScreen('reset')}
                  className="text-xs font-medium text-[#0A2259] hover:underline cursor-pointer"
                >
                  Already have a reset token? Enter it here
                </button>
              </div>
            </>
          )}

          {screen === 'reset' && (
            <>
              <button
                type="button"
                onClick={() => {
                  const url = new URL(window.location.href);
                  url.searchParams.delete('resetToken');
                  window.history.replaceState({}, '', url.toString());
                  setScreen('login');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-4 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to sign in
              </button>

              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-[#EA580C]" />
                <h1 className="text-2xl font-display font-bold text-[#0A2259]">
                  Create new password
                </h1>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Reset links expire after 30 minutes and can only be used once.
              </p>

              {resetSuccess ? (
                <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-5 space-y-4">
                  <div className="flex items-start gap-2.5 text-emerald-800">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold">Password updated successfully</p>
                      <p className="text-xs text-emerald-700 mt-1">
                        You can now sign in with your new password.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setResetSuccess(false);
                      setPassword('');
                      setScreen('login');
                    }}
                    className="w-full h-10 rounded-lg bg-[#0A2259] hover:bg-[#081B47] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Return to Sign In
                  </button>
                </div>
              ) : (
                <>
                  {tokenInput.trim() && tokenStatus && tokenStatus.valid === false && (
                    <div
                      role="alert"
                      className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
                    >
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{tokenStatus.reason}</span>
                    </div>
                  )}

                  {resetError && (
                    <div
                      role="alert"
                      className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
                    >
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{resetError}</span>
                    </div>
                  )}

                  <form onSubmit={handleResetSubmit} className="mt-6 space-y-4">
                    <div>
                      <label htmlFor="reset-token" className="block text-sm font-medium text-slate-700 mb-1.5">
                        Reset Token
                      </label>
                      <input
                        id="reset-token"
                        type="text"
                        value={tokenInput}
                        onChange={(e) => setTokenInput(e.target.value)}
                        placeholder="rst_..."
                        required
                        className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-xs text-slate-900 focus:border-[#0A2259] focus:outline-none focus:ring-2 focus:ring-[#0A2259]/20"
                      />
                    </div>

                    <div>
                      <label htmlFor="reset-new-pw" className="block text-sm font-medium text-slate-700 mb-1.5">
                        New Password (min. 6 characters)
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="reset-new-pw"
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Enter new password"
                          minLength={6}
                          required
                          className="w-full h-11 rounded-lg border border-slate-300 bg-white pl-10 pr-11 text-sm text-slate-900 focus:border-[#0A2259] focus:outline-none focus:ring-2 focus:ring-[#0A2259]/20"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reset-confirm-pw" className="block text-sm font-medium text-slate-700 mb-1.5">
                        Confirm New Password
                      </label>
                      <input
                        id="reset-confirm-pw"
                        type={showNewPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        minLength={6}
                        required
                        className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#0A2259] focus:outline-none focus:ring-2 focus:ring-[#0A2259]/20"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={Boolean(tokenStatus && tokenStatus.valid === false)}
                      className="w-full h-11 rounded-lg bg-[#0A2259] hover:bg-[#081B47] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Save New Password
                    </button>
                  </form>
                </>
              )}
            </>
          )}
          </div>
        </div>
      </div>

      {/* Page Bottom Footer: Head Office & Contact Details */}
      <footer className="bg-[#0A2259] text-white px-6 py-5 sm:px-10 lg:px-14 border-t-4 border-[#EA580C]">
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-medium text-orange-300">Head Office</p>
            <p className="mt-1 font-medium text-white">{db.settings.address}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-medium text-orange-300">Contact</p>
            <p className="mt-1 font-medium text-white">{db.settings.phone}</p>
            <p className="text-slate-200">{db.settings.email}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
