import { AlertCircle, CheckCircle2, Loader2, Lock, ShieldCheck } from 'lucide-react';

interface LoginPageProps {
  modelName: string;
  isSigningIn: boolean;
  error: string | null;
  onSignIn: () => void;
}

function GoogleIcon() {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function LoginPage({
  modelName,
  isSigningIn,
  error,
  onSignIn,
}: LoginPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <span
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            BriefReady 4.1
          </span>
          <p className="hidden sm:block text-xs font-medium text-slate-500 whitespace-nowrap">
            AI proposes. Code verifies. Human decides.
          </p>
        </div>
      </header>
      <div className="accent-rule" aria-hidden="true" />

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid w-full max-w-4xl gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          {/* Editorial introduction */}
          <div className="hero-gradient rounded-2xl border border-brand-100 p-7 sm:p-8 space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-teal-700">
                Clear Scope. Confident Start.
              </p>
              <h1
                className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Turn a messy client message into a verified project brief
              </h1>
              <p className="text-base leading-relaxed text-slate-600">
                Analyse short, informal, or mixed Tamil–English client requests with quote-level verification before you quote or commit.
              </p>
            </div>

            <ul className="space-y-3 border-t border-slate-200 pt-6 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span>Every Confirmed item must match an exact quote from the original request.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span>Build editable 12-section briefs and prioritised client questions without guessing.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span>Client requests remain in memory for your active session only and are never saved.</span>
              </li>
            </ul>
          </div>

          {/* Compulsory sign-in card */}
          <section
            aria-labelledby="login-card-heading"
            className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm space-y-6"
          >
            <div className="space-y-2">
              <h2
                id="login-card-heading"
                className="text-xl font-bold tracking-tight text-slate-900"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Sign in to continue
              </h2>
              <p className="text-sm text-slate-600">
                Sign in with your Google account to access the BriefReady workspace, project brief builder, and verification suite.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <p>{error}</p>
              </div>
            )}

            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-[10px] border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50 hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSigningIn ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin text-blue-700" aria-hidden="true" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <GoogleIcon />
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <p className="text-xs leading-relaxed text-slate-500">
              Your Google account is required to protect the analysis service. Pasted client messages are processed for your current session only and are not stored.
            </p>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Session-only client requests. Human review required before scope is final.</p>
          <p className="font-mono text-slate-700">
            Model: <span className="font-medium text-slate-900">{modelName}</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
