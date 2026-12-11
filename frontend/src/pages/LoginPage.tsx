import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Compass,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  X,
  BookOpen,
  Mail,
} from 'lucide-react';
import { AgenticConstellation } from '../components/auth/AgenticConstellation';

type AuthMode = 'login' | 'signup' | 'forgot';
type InfoModalType = 'docs' | 'support' | 'terms' | 'privacy' | null;

export const AUTH_USER_STORAGE_KEY = 'repopilot_auth_user';

const GitHubOctocatIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
);

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGithubLoading, setIsGithubLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModalType>(null);

  const validateEmail = (value: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  };

  const completeAuthentication = (userPayload: {
    name: string;
    handle: string;
    email: string;
    provider: 'email' | 'github';
  }) => {
    try {
      localStorage.setItem(
        AUTH_USER_STORAGE_KEY,
        JSON.stringify({
          ...userPayload,
          authenticatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
    navigate('/overview');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !validateEmail(trimmedEmail)) {
      setFormError('Please enter a valid work email address (e.g. name@company.com).');
      return;
    }

    if (mode === 'forgot') {
      setIsSubmitting(true);
      setTimeout(() => {
        setIsSubmitting(false);
        setResetSent(true);
      }, 650);
      return;
    }

    if (mode === 'signup' && !fullName.trim()) {
      setFormError('Please enter your full name to create your workspace.');
      return;
    }

    if (!password.trim()) {
      setFormError('Please enter your password.');
      return;
    }

    if (mode === 'signup' && password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      const localPart = trimmedEmail.split('@')[0] || 'engineer';
      const displayName =
        mode === 'signup' && fullName.trim()
          ? fullName.trim()
          : localPart
              .split(/[._-]/)
              .filter(Boolean)
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(' ') || 'RepoPilot Lead';

      completeAuthentication({
        name: displayName,
        handle: `@${localPart.toLowerCase()}`,
        email: trimmedEmail,
        provider: 'email',
      });
    }, 700);
  };

  const handleGitHubOAuth = () => {
    if (isSubmitting || isGithubLoading) return;
    setFormError(null);
    setIsGithubLoading(true);
    setTimeout(() => {
      setIsGithubLoading(false);
      completeAuthentication({
        name: 'RepoPilot Lead',
        handle: '@github-dev',
        email: 'dev@github.com',
        provider: 'github',
      });
    }, 750);
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setFormError(null);
    setResetSent(false);
  };

  const cardSubtitle =
    mode === 'signup'
      ? 'Create your workspace account'
      : mode === 'forgot'
      ? 'Reset your workspace password'
      : 'Log in to your workspace';

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-white flex flex-col font-sans selection:bg-[#A3FF33] selection:text-[#0B0C0E] relative overflow-x-hidden">
      {/* Top Minimal Navigation Bar */}
      <header className="h-16 w-full px-6 sm:px-10 flex items-center justify-between border-b border-white/[0.04] bg-[#0B0C0E]/80 backdrop-blur-md z-20 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/overview')}
          className="flex items-center gap-2.5 text-white hover:opacity-90 transition-opacity cursor-pointer"
          aria-label="Go to RepoPilot Overview"
        >
          <span className="w-7 h-7 rounded-full bg-[#151812] border border-[#A3FF33]/40 flex items-center justify-center text-[#A3FF33]">
            <Compass className="w-4 h-4" />
          </span>
          <span className="text-[16px] font-semibold tracking-tight font-heading">
            RepoPilot
          </span>
        </button>

        <nav className="flex items-center gap-2.5 text-[13px] text-[#8E929B]">
          <button
            type="button"
            onClick={() => setInfoModal('docs')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Documentation
          </button>
          <span className="text-[#343741]">/</span>
          <button
            type="button"
            onClick={() => setInfoModal('support')}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Contact Support
          </button>
        </nav>
      </header>

      {/* Main Split-Screen Container */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-64px)]">
        {/* LEFT COLUMN — Brand Showcase & Interactive Constellation */}
        <section
          className="hidden lg:flex lg:w-1/2 relative flex-col items-center justify-center px-10 py-12 overflow-hidden border-r border-white/[0.04]"
          style={{
            background:
              'radial-gradient(circle at 42% 24%, rgba(36, 50, 20, 0.42) 0%, #13180F 34%, #0B0C0E 78%)',
          }}
        >
          {/* Faint Perspective Grid Floor at Bottom */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] opacity-45"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(163, 255, 51, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(163, 255, 51, 0.08) 1px, transparent 1px)',
              backgroundSize: '44px 44px',
              transform: 'perspective(540px) rotateX(62deg) scale(1.35)',
              transformOrigin: 'bottom center',
              maskImage: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 92%)',
              WebkitMaskImage:
                'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 92%)',
            }}
          />

          {/* Centered Brand Stack */}
          <div className="relative z-10 w-full max-w-[540px] flex flex-col items-center text-center">
            {/* 56px Glowing Electric Lime Emblem */}
            <div
              className="w-14 h-14 rounded-full bg-[#A3FF33] flex items-center justify-center text-[#0B0C0E] mb-6"
              style={{
                boxShadow: '0 0 40px rgba(163, 255, 51, 0.35)',
              }}
            >
              <Compass className="w-7 h-7 stroke-[2.25]" />
            </div>

            {/* Hero Title */}
            <h1 className="font-heading text-[38px] xl:text-[42px] font-bold uppercase tracking-[0.04em] text-white leading-none">
              REPOPILOT
            </h1>

            {/* Subtitle */}
            <p className="text-[15px] text-[#8E929B] mt-3 font-normal tracking-wide">
              Your intelligent development workspace.
            </p>

            {/* Interactive Agentic Constellation */}
            <AgenticConstellation />
          </div>
        </section>

        {/* RIGHT COLUMN — Auth Card */}
        <section className="w-full lg:w-1/2 bg-[#0B0C0E] flex flex-col items-center justify-center px-5 py-10 sm:px-10 relative">
          {/* Compact Mobile Brand Header (shown only when left panel hidden) */}
          <div className="flex lg:hidden flex-col items-center text-center mb-7">
            <div
              className="w-12 h-12 rounded-full bg-[#A3FF33] flex items-center justify-center text-[#0B0C0E] mb-3"
              style={{ boxShadow: '0 0 32px rgba(163, 255, 51, 0.32)' }}
            >
              <Compass className="w-6 h-6 stroke-[2.25]" />
            </div>
            <h1 className="font-heading text-2xl font-bold uppercase tracking-[0.04em] text-white">
              REPOPILOT
            </h1>
            <p className="text-xs text-[#8E929B] mt-1">
              Your intelligent development workspace.
            </p>
          </div>

          {/* Login Card */}
          <div className="w-full max-w-[420px] rounded-[16px] bg-[#141518] border border-[#22242A] p-7 sm:p-9 shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
            {/* 1. Card Header */}
            <div className="flex items-center gap-3.5 mb-7">
              <div className="w-10 h-10 rounded-full bg-[#A3FF33] flex items-center justify-center text-[#0B0C0E] font-heading font-extrabold text-sm tracking-tight shrink-0 shadow-[0_0_20px_rgba(163,255,51,0.22)]">
                RP
              </div>
              <div className="min-w-0">
                <h2 className="font-heading text-[18px] font-bold uppercase tracking-[0.03em] text-white leading-tight">
                  REPOPILOT
                </h2>
                <p className="text-[13px] text-[#8E929B] mt-0.5 truncate">
                  {cardSubtitle}
                </p>
              </div>
            </div>

            {mode === 'forgot' ? (
              /* Forgot Password Inline View */
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {resetSent ? (
                  <div className="p-4 rounded-[12px] bg-[#A3FF33]/10 border border-[#A3FF33]/30 text-xs text-zinc-200 space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-[#A3FF33]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Reset instructions sent</span>
                    </div>
                    <p className="text-[#8E929B] leading-relaxed">
                      If an account exists for <strong className="text-white">{email.trim()}</strong>, check your inbox for a workspace recovery link.
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="text-xs text-[#8E929B] leading-relaxed">
                      Enter the work email associated with your RepoPilot workspace and we&apos;ll send you a reset link.
                    </p>

                    {formError && (
                      <div
                        role="alert"
                        className="p-3 rounded-[8px] bg-[#FF4D4D]/10 border border-[#FF4D4D]/30 text-[#FF9900] text-xs flex items-start gap-2"
                      >
                        <AlertCircle className="w-4 h-4 text-[#FF4D4D] shrink-0 mt-0.5" />
                        <span>{formError}</span>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="reset-email"
                        className="block text-[12px] font-medium text-[#D1D5DB] mb-1.5"
                      >
                        Work Email
                      </label>
                      <input
                        id="reset-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@company.com"
                        className="w-full h-[42px] px-3.5 rounded-[8px] bg-[#1A1C21] border border-[#2A2D35] text-sm text-white placeholder-[#5A5E66] focus:outline-none focus:border-[#A3FF33] focus:ring-2 focus:ring-[#A3FF33]/20 transition-all"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full h-[44px] mt-2 rounded-[8px] bg-[#A3FF33] hover:bg-[#B4FF5C] hover:shadow-[0_0_24px_rgba(163,255,51,0.3)] active:scale-[0.99] text-[#0B0C0E] font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60 cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending Reset Link...</span>
                        </>
                      ) : (
                        <span>Send Reset Instructions</span>
                      )}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full pt-2 inline-flex items-center justify-center gap-1.5 text-xs text-[#8E929B] hover:text-[#A3FF33] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Log In</span>
                </button>
              </form>
            ) : (
              /* Login / Sign Up View */
              <>
                {/* 2. Primary GitHub OAuth Button */}
                <button
                  type="button"
                  onClick={handleGitHubOAuth}
                  disabled={isSubmitting || isGithubLoading}
                  className="w-full h-[44px] rounded-[8px] bg-[#1C1E24] hover:bg-[#24272F] border border-[#2C2F38] hover:border-[#3E424E] text-[14px] font-medium text-white flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-60"
                >
                  {isGithubLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#A3FF33]" />
                      <span>Connecting GitHub...</span>
                    </>
                  ) : (
                    <>
                      <GitHubOctocatIcon className="w-4 h-4 text-white" />
                      <span>Continue with GitHub</span>
                    </>
                  )}
                </button>

                {/* 3. Divider */}
                <div className="relative my-6 flex items-center justify-center">
                  <div className="w-full border-t border-[#22242A]" />
                  <span className="px-3 bg-[#141518] text-[12px] text-[#6E727B] whitespace-nowrap">
                    {mode === 'signup' ? 'or sign up with email' : 'or log in with email'}
                  </span>
                </div>

                {/* 4. Email & Password Form */}
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  {formError && (
                    <div
                      role="alert"
                      className="p-3 rounded-[8px] bg-[#FF4D4D]/10 border border-[#FF4D4D]/30 text-[#FF9900] text-xs flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 text-[#FF4D4D] shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {mode === 'signup' && (
                    <div>
                      <label
                        htmlFor="auth-fullname"
                        className="block text-[12px] font-medium text-[#D1D5DB] mb-1.5"
                      >
                        Full Name
                      </label>
                      <input
                        id="auth-fullname"
                        type="text"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Alex Morgan"
                        className="w-full h-[42px] px-3.5 rounded-[8px] bg-[#1A1C21] border border-[#2A2D35] text-sm text-white placeholder-[#5A5E66] focus:outline-none focus:border-[#A3FF33] focus:ring-2 focus:ring-[#A3FF33]/20 transition-all"
                      />
                    </div>
                  )}

                  {/* Work Email */}
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-[12px] font-medium text-[#D1D5DB] mb-1.5"
                    >
                      Work Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full h-[42px] px-3.5 rounded-[8px] bg-[#1A1C21] border border-[#2A2D35] text-sm text-white placeholder-[#5A5E66] focus:outline-none focus:border-[#A3FF33] focus:ring-2 focus:ring-[#A3FF33]/20 transition-all"
                    />
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="text-[12px] font-medium text-[#D1D5DB]"
                      >
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[12px] text-[#8E929B] hover:text-[#A3FF33] transition-colors cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>

                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full h-[42px] pl-3.5 pr-10 rounded-[8px] bg-[#1A1C21] border border-[#2A2D35] text-sm text-white placeholder-[#5A5E66] focus:outline-none focus:border-[#A3FF33] focus:ring-2 focus:ring-[#A3FF33]/20 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E727B] hover:text-zinc-200 transition-colors cursor-pointer p-0.5"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Primary Submit CTA */}
                  <button
                    type="submit"
                    disabled={isSubmitting || isGithubLoading}
                    className="w-full h-[44px] mt-2 rounded-[8px] bg-[#A3FF33] hover:bg-[#B4FF5C] hover:shadow-[0_0_24px_rgba(163,255,51,0.3)] active:scale-[0.99] text-[#0B0C0E] font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#0B0C0E]" />
                        <span>Authenticating...</span>
                      </>
                    ) : (
                      <span>{mode === 'signup' ? 'Create Account' : 'Log In'}</span>
                    )}
                  </button>
                </form>

                {/* 5. Card Footer */}
                <div className="mt-6 text-center space-y-2.5">
                  <p className="text-[13px] text-[#8E929B]">
                    {mode === 'signup' ? 'Already have an account?' : "Don't have an account?"}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode(mode === 'signup' ? 'login' : 'signup')}
                      className="text-[#A3FF33] font-medium hover:underline underline-offset-2 cursor-pointer"
                    >
                      {mode === 'signup' ? 'Log in' : 'Sign up'}
                    </button>
                  </p>

                  <p className="text-[11px] text-[#5A5E66]">
                    <button
                      type="button"
                      onClick={() => setInfoModal('terms')}
                      className="hover:text-zinc-400 transition-colors cursor-pointer"
                    >
                      Terms of Service
                    </button>
                    <span className="mx-1.5">•</span>
                    <button
                      type="button"
                      onClick={() => setInfoModal('privacy')}
                      className="hover:text-zinc-400 transition-colors cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                  </p>
                </div>
              </>
            )}
          </div>
        </section>
      </main>

      {/* Lightweight Info Modal for Documentation / Support / Legal */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="w-full max-w-md rounded-[16px] bg-[#141518] border border-[#24262B] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {infoModal === 'support' ? (
                  <Mail className="w-4 h-4 text-[#A3FF33]" />
                ) : (
                  <BookOpen className="w-4 h-4 text-[#A3FF33]" />
                )}
                <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-white">
                  {infoModal === 'docs'
                    ? 'RepoPilot Documentation'
                    : infoModal === 'support'
                    ? 'Contact Workspace Support'
                    : infoModal === 'terms'
                    ? 'Terms of Service'
                    : 'Privacy Policy'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#8E929B] leading-relaxed">
              {infoModal === 'docs' &&
                'RepoPilot provides local repository ingestion, ChromaDB hybrid RAG search, automated diff review, and human-approved autonomous code patches.'}
              {infoModal === 'support' &&
                'For local setup troubleshooting, verify FastAPI (port 8000), Express (port 5000), and Vite (port 5173) are running, or reach out to your workspace administrator.'}
              {infoModal === 'terms' &&
                'RepoPilot enforces human-in-the-loop approval before applying any generated patches or modifying repository files.'}
              {infoModal === 'privacy' &&
                'Source code repositories and ChromaDB vector embeddings stay within your configured local workspace storage.'}
            </p>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="px-4 py-1.5 rounded-[8px] bg-[#1C1E24] hover:bg-[#24272F] border border-[#2C2F38] text-xs font-medium text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
