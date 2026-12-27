import { useEffect, useRef, useState } from "react";
import "./App.css";
import { authConfigured, providerReady, resendSignupConfirmation, restoreSession, signIn, signInWithProvider, signOut, signUp } from "./auth.js";

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const API_URL = configuredApiUrl
  ? (/^https?:\/\//i.test(configuredApiUrl) ? configuredApiUrl : `https://${configuredApiUrl}`).replace(/\/$/, "")
  : "/api";
const ROLES = [
  "Data Analyst",
  "Data Scientist",
  "Python Developer",
  "Machine Learning Engineer",
];

function Icon({ name, size = 18 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
    focusable: "false",
  };

  if (name === "arrow") {
    return <svg {...common}><path d="M5 12h13M12 5l7 7-7 7" /></svg>;
  }
  if (name === "menu") {
    return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
  }
  if (name === "close") {
    return <svg {...common}><path d="m6 6 12 12M18 6 6 18" /></svg>;
  }
  if (name === "file") {
    return <svg {...common}><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z" /><path d="M13 3v7h7M8 14h8M8 17h6" /></svg>;
  }
  if (name === "check") {
    return <svg {...common}><path d="m5 12 4 4L19 6" /></svg>;
  }
  return null;
}

function Brand() {
  return (
    <a className="brand" href="/" aria-label="Resulense home">
      <span className="brand-mark" aria-hidden="true">R</span>
      <span className="brand-name">resulense</span>
    </a>
  );
}

function Header({ page = "home", session, onSignOut }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Brand />
        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? "close" : "menu"} size={21} />
        </button>
        <nav
          className={`primary-nav ${menuOpen ? "is-open" : ""}`}
          id="primary-navigation"
          aria-label="Primary navigation"
        >
          <a href="/#how-it-works" onClick={closeMenu}>How it works</a>
          <a href="/#analyzer" onClick={closeMenu}>Resume review</a>
          {page !== "privacy" && <a href="/privacy" onClick={closeMenu}>Privacy</a>}
          {session ? (
            <>
              <span className="account-label">{session.user?.email || "Signed in"}</span>
              <button className="nav-signout" type="button" onClick={() => { closeMenu(); onSignOut?.(); }}>Sign out</button>
              <a className="nav-action" href="/#analyzer" onClick={closeMenu}>Start a review <Icon name="arrow" size={16} /></a>
            </>
          ) : (
            <a className="nav-action" href="/login?next=%2F%23analyzer" onClick={closeMenu}>Sign in to review <Icon name="arrow" size={16} /></a>
          )}
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand-block">
          <Brand />
          <p>Local resume review for clearer next steps.</p>
        </div>
        <nav className="footer-nav" aria-label="Footer navigation">
          <a href="/#analyzer">Resume review</a>
          <a href="/privacy">Privacy policy</a>
          <a href="/terms">Terms and conditions</a>
        </nav>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Resulense</span>
        <span>Uploaded resumes are processed for analysis and are not saved to an account.</span>
      </div>
    </footer>
  );
}

function PageShell({ children, page, session, onSignOut }) {
  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Header page={page} session={session} onSignOut={onSignOut} />
      {children}
      <Footer />
    </div>
  );
}

function LegalPage({ type }) {
  const isPrivacy = type === "privacy";
  const title = isPrivacy ? "Privacy policy" : "Terms and conditions";
  return (
    <PageShell page={type}>
      <main className="legal-page" id="main-content">
        <a className="back-link" href="/">Resulense home</a>
        <p className="eyebrow"><span className="eyebrow-mark" /> PROJECT INFORMATION</p>
        <h1>{title}</h1>
        <p className="legal-intro">
          {isPrivacy
            ? "What Resulense processes when you review a resume."
            : "Terms for using the Resulense resume review tool."}
        </p>

        {isPrivacy ? (
          <div className="legal-content">
            <section>
              <h2>Resume files</h2>
              <p>The app sends an uploaded file to the Resulense API for text extraction and analysis. Resulense does not save uploaded files or analysis results in an account or database.</p>
            </section>
            <section>
              <h2>Grammar review</h2>
              <p>Grammar review is optional. Basic checks run on the API server. If a remote LanguageTool service is configured, extracted resume text is sent there only when you select the grammar option. The remote provider’s privacy terms then apply.</p>
            </section>
            <section>
              <h2>Information collected</h2>
              <p>When sign-in is configured, Supabase handles account credentials and sign-in metadata. Your browser stores an authentication session so you stay signed in. Resume files and analysis results are not saved to an account or database.</p>
            </section>
            <section>
              <h2>Questions</h2>
              <p>For questions about Resulense, contact the project owner through the channel where you received this app.</p>
            </section>
          </div>
        ) : (
          <div className="legal-content">
            <section>
              <h2>What the app does</h2>
              <p>Resulense extracts text from PDF and DOCX resumes and compares it with a configured keyword list for the selected role. It also provides basic document checks and optional grammar suggestions.</p>
            </section>
            <section>
              <h2>Use of results</h2>
              <p>Keyword matches and writing suggestions are guidance. They do not predict a specific applicant tracking system decision, guarantee an interview, or replace your own review.</p>
            </section>
            <section>
              <h2>Your documents</h2>
              <p>Only upload a document you are allowed to use. Check every suggestion before changing your resume. Automated checks can miss errors or suggest wording that does not fit your experience.</p>
            </section>
            <section>
              <h2>Availability</h2>
              <p>Sign-in is required before analysis. The app and its supporting services may be unavailable during maintenance or service interruptions. No employment outcome or uninterrupted availability is promised.</p>
            </section>
          </div>
        )}
        <p className="legal-updated">Updated {new Date().getFullYear()}</p>
      </main>
    </PageShell>
  );
}

function NotFoundPage() {
  return (
    <PageShell page="not-found">
      <main className="not-found-page" id="main-content">
        <p className="eyebrow"><span className="eyebrow-mark" /> PAGE NOT FOUND</p>
        <h1>This page is not here.</h1>
        <p>Check the address, or return to the resume review.</p>
        <a className="button button-primary" href="/">
          Back to Resulense <Icon name="arrow" size={17} />
        </a>
      </main>
    </PageShell>
  );
}

function LoginPage({ onAuthenticated }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [confirmationNeeded, setConfirmationNeeded] = useState(false);
  const [error, setError] = useState(new URLSearchParams(window.location.search).has("error") ? "Sign-in did not complete. Try again or check the OAuth provider configuration." : "");
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setConfirmationNeeded(false);
    setBusy(true);
    try {
      if (mode === "signin") {
        const session = await signIn(email.trim(), password);
        onAuthenticated(session);
      } else {
        const result = await signUp(email.trim(), password);
        if (result.access_token) onAuthenticated(result);
        else setMessage("Check your email to confirm your account, then sign in here.");
      }
    } catch (authError) {
      const authMessage = authError.message || "Sign-in failed. Please try again.";
      setError(authMessage);
      setConfirmationNeeded(mode === "signin" && /confirm|verified/i.test(authMessage));
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    setResending(true);
    setError("");
    try {
      await resendSignupConfirmation(email.trim());
      setMessage("A new confirmation email was sent. Open the newest link in this browser.");
      setConfirmationNeeded(false);
    } catch (authError) {
      setError(authError.message || "Could not resend the confirmation email.");
    } finally {
      setResending(false);
    }
  }

  async function providerSignIn(provider) {
    setError("");
    try {
      signInWithProvider(provider);
    } catch (authError) {
      setError(authError.message);
    }
  }

  return (
    <PageShell page="login">
      <main className="auth-page" id="main-content">
        <section className="auth-card" aria-labelledby="auth-title">
          <p className="eyebrow"><span className="eyebrow-mark" /> YOUR RESUME WORKSPACE</p>
          <h1 id="auth-title">{mode === "signin" ? "Sign in to Resulense." : "Create your account."}</h1>
          <p className="auth-intro">Sign in before reviewing a resume. Your uploaded file is processed for the review and is not saved to an account.</p>
          {!authConfigured && <div className="form-message form-error" role="status">Sign-in needs Supabase project settings. Add them to <code>frontend/.env.local</code> and configure the backend before using accounts.</div>}
          <div className="oauth-actions">
            <button className="button button-secondary oauth-button" type="button" disabled={!authConfigured || !providerReady("google") || busy} onClick={() => providerSignIn("google")}>Continue with Google</button>
            <button className="button button-secondary oauth-button" type="button" disabled={!authConfigured || !providerReady("github") || busy} onClick={() => providerSignIn("github")}>Continue with GitHub</button>
          </div>
          {(!providerReady("google") || !providerReady("github")) && authConfigured && <p className="provider-setup-note">Email sign-in is available. Google and GitHub need OAuth credentials in Supabase before those options can be enabled.</p>}
          <div className="auth-divider"><span>or use email</span></div>
          <form className="auth-form" onSubmit={submit}>
            <label className="field-label" htmlFor="auth-email">Email</label>
            <input className="auth-input" id="auth-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
            <label className="field-label" htmlFor="auth-password">Password</label>
            <input className="auth-input" id="auth-password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
            {error && <div className="form-message form-error" role="alert">{error}</div>}
            {message && <div className="form-message form-success" role="status">{message}</div>}
            {confirmationNeeded && <button className="text-button auth-resend" type="button" disabled={resending || !email.trim()} onClick={resendConfirmation}>{resending ? "Sending confirmation email" : "Resend confirmation email"}</button>}
            <button className="button button-primary auth-submit" type="submit" disabled={!authConfigured || busy}>
              {busy ? "Please wait" : mode === "signin" ? "Sign in" : "Create account"}
              {!busy && <Icon name="arrow" size={17} />}
            </button>
          </form>
          <p className="auth-switch">
            {mode === "signin" ? "New to Resulense?" : "Already have an account?"}{" "}
            <button type="button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); setMessage(""); }}>
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>
          <p className="auth-legal">By continuing, you agree to the <a href="/terms">Terms and conditions</a> and acknowledge the <a href="/privacy">Privacy policy</a>.</p>
        </section>
      </main>
    </PageShell>
  );
}

function HomePage({ session, onSignOut }) {
  const [role, setRole] = useState(ROLES[0]);
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState(null);
  const [backendStatus, setBackendStatus] = useState("checking");
  const [grammarOptIn, setGrammarOptIn] = useState(false);
  const fileInput = useRef(null);

  useEffect(() => {
    let active = true;
    let controller;

    const checkBackend = async () => {
      controller?.abort();
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4000);
      try {
        const response = await fetch(`${API_URL}/health`, { signal: controller.signal });
        if (!response.ok) throw new Error("Backend health check failed.");
        const data = await response.json();
        if (active) {
          setBackendStatus(data.app === "Resulense" && data.status === "healthy" ? "connected" : "disconnected");
        }
      } catch {
        if (active) setBackendStatus("disconnected");
      } finally {
        window.clearTimeout(timeout);
      }
    };

    void checkBackend();
    const retryTimer = window.setInterval(checkBackend, 5000);
    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(retryTimer);
    };
  }, []);

  function selectFile(selectedFile) {
    setError("");
    setNotice("");
    setResult(null);
    if (!selectedFile) return;

    if (!/\.(pdf|docx)$/i.test(selectedFile.name)) {
      setFile(null);
      setError("Choose a PDF or DOCX file.");
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      setFile(null);
      setError("This file is larger than 5 MB. Choose a smaller resume.");
      return;
    }
    setFile(selectedFile);
    setNotice(`${selectedFile.name} is ready for review.`);
  }

  async function analyzeResume(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setResult(null);
    if (!file) {
      setError("Choose your resume file before starting the review.");
      return;
    }
    if (backendStatus !== "connected") {
      setError("The analysis service is unavailable. Try again in a moment.");
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 45000);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("job_role", role);
      formData.append("check_grammar", String(grammarOptIn));
      const response = await fetch(`${API_URL}/resume/analyze`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: formData,
        signal: controller.signal,
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("The analysis service returned an unreadable response. Try again shortly.");
      }
      if (!response.ok) throw new Error(data.detail || "Resume review failed. Try again.");
      if (!data.analysis) throw new Error("The backend did not return analysis results. Try again.");

      setBackendStatus("connected");
      setResult(data);
      setNotice(`Review complete for ${data.filename || file.name}.`);
      window.setTimeout(() => document.getElementById("results")?.scrollIntoView(), 50);
    } catch (requestError) {
      if (requestError.name === "AbortError") {
        setError("The review took too long. Try a text based PDF or DOCX, or turn off grammar review.");
      } else if (requestError.name === "TypeError" || requestError.message === "Failed to fetch") {
        setBackendStatus("disconnected");
        setError("Could not connect to the analysis service. Try again in a moment.");
      } else {
        setError(requestError.message || "Something went wrong. Try again.");
      }
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  }

  function resetReview() {
    setFile(null);
    setResult(null);
    setError("");
    setNotice("");
    document.getElementById("analyzer")?.scrollIntoView();
  }

  const analysis = result?.analysis;
  const grammar = result?.grammar;
  const score = Math.min(100, Math.max(0, Number(analysis?.match_score ?? 0)));

  return (
    <PageShell session={session} onSignOut={onSignOut}>
      <main id="main-content">
        <section className="hero section-wrap" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-mark" /> RESUME REVIEW</p>
            <h1 id="hero-title">Make your resume easier to read by hiring systems.</h1>
            <p className="hero-description">
              Compare extracted resume text with a selected role. See matched keywords,
              possible gaps, document checks, and optional writing suggestions.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#analyzer">Review a resume <Icon name="arrow" size={17} /></a>
              <a className="quiet-link" href="#how-it-works">See the steps</a>
            </div>
            <p className="hero-note">PDF and DOCX files up to 5 MB. Files are processed for this review and are not saved to an account.</p>
          </div>

          <div className="overview-panel" aria-label="Review steps">
            <div className="overview-topline">
              <span className="mono-label">REVIEW FLOW</span>
              <span className="local-indicator"><span /> PRIVATE REVIEW</span>
            </div>
            <div className="overview-step">
              <span className="step-index">01</span>
              <div><strong>Extract text</strong><p>Read text from your PDF or DOCX.</p></div>
            </div>
            <div className="overview-step">
              <span className="step-index">02</span>
              <div><strong>Compare the role</strong><p>Check for configured skills and sections.</p></div>
            </div>
            <div className="overview-step">
              <span className="step-index">03</span>
              <div><strong>Review suggestions</strong><p>Use the results to decide what to edit.</p></div>
            </div>
            <div className="overview-rule" />
            <p className="overview-footnote">A keyword match is one signal, not an ATS verdict.</p>
          </div>
        </section>

        <section className="process-section section-wrap" id="how-it-works" aria-labelledby="process-title">
          <div className="section-heading">
            <p className="eyebrow"><span className="eyebrow-mark" /> HOW IT WORKS</p>
            <h2 id="process-title">A clear review, in three steps.</h2>
          </div>
          <div className="process-grid">
            <article className="process-card">
              <span className="process-number">01 / FILE</span>
              <h3>Choose a resume</h3>
              <p>Upload a text based PDF or DOCX file. The app does not keep it in a database.</p>
            </article>
            <article className="process-card">
              <span className="process-number">02 / ROLE</span>
              <h3>Select a target role</h3>
              <p>Resulense compares the extracted text with its configured role keyword list.</p>
            </article>
            <article className="process-card">
              <span className="process-number">03 / REVIEW</span>
              <h3>Decide what to change</h3>
              <p>Check matches, missing terms, basic structure, and optional grammar suggestions.</p>
            </article>
          </div>
        </section>

        <section className="analyzer-section section-wrap" id="analyzer" aria-labelledby="analyzer-title">
          <div className="analyzer-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-mark" /> RESUME WORKSPACE</p>
              <h2 id="analyzer-title">Review your resume.</h2>
              <p className="section-description">Choose a role and file to see what the extracted text contains.</p>
            </div>
            <div className={`backend-status backend-${backendStatus}`} role="status" aria-live="polite">
              <span className="status-indicator" />
              <span>
                <strong>{backendStatus === "checking" ? "Checking connection" : backendStatus === "connected" ? "Backend connected" : "Backend unavailable"}</strong>
                <small>{backendStatus === "connected" ? "Analysis service is ready" : backendStatus === "checking" ? "Connecting to the analysis service" : "Try again shortly"}</small>
              </span>
            </div>
          </div>

          <div className="workspace-grid">
            <aside className="workspace-brief">
              <span className="mono-label">WHAT YOU WILL SEE</span>
              <h3>Information you can act on.</h3>
              <ul className="brief-list">
                <li><Icon name="check" size={17} /> Role keyword matches</li>
                <li><Icon name="check" size={17} /> Potential keywords to review</li>
                <li><Icon name="check" size={17} /> Resume structure checks</li>
                <li><Icon name="check" size={17} /> Optional writing suggestions</li>
              </ul>
              <p className="brief-note">The score reflects keyword coverage only. It does not predict how a specific ATS will rank your resume.</p>
            </aside>

            {session ? <form className="upload-panel" onSubmit={analyzeResume}>
              <div className="panel-heading">
                <div>
                  <span className="mono-label">NEW REVIEW</span>
                  <h3>Resume details</h3>
                </div>
                <Icon name="file" size={20} />
              </div>

              <label className="field-label" htmlFor="job-role">Target role</label>
              <select id="job-role" className="role-select" value={role} onChange={(event) => setRole(event.target.value)}>
                {ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>

              <div className="upload-label-row">
                <label className="field-label" htmlFor="resume-file">Resume file</label>
                <span className="file-limit">PDF OR DOCX · 5 MB MAX</span>
              </div>
              <div
                className={`drop-zone ${dragging ? "is-dragging" : ""} ${file ? "has-file" : ""}`}
                onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  selectFile(event.dataTransfer.files?.[0]);
                }}
              >
                <input
                  ref={fileInput}
                  id="resume-file"
                  className="visually-hidden"
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(event) => {
                    selectFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <Icon name="file" size={24} />
                {file ? (
                  <>
                    <strong className="file-name">{file.name}</strong>
                    <span className="drop-hint">{(file.size / 1024).toFixed(0)} KB · Ready</span>
                    <button className="text-button" type="button" onClick={() => { setFile(null); setResult(null); setNotice(""); setError(""); }}>Remove file</button>
                  </>
                ) : (
                  <>
                    <strong>Drop your resume here</strong>
                    <span className="drop-hint">or choose a file from your computer</span>
                    <button className="button button-secondary browse-button" type="button" onClick={() => fileInput.current?.click()}>Choose file</button>
                  </>
                )}
              </div>

              <label className="grammar-option">
                <input type="checkbox" checked={grammarOptIn} onChange={(event) => setGrammarOptIn(event.target.checked)} />
                <span>
                  <strong>Include grammar review</strong>
                  <small>Basic checks run locally. A configured remote LanguageTool service receives text only when selected.</small>
                </span>
              </label>

              {error && <div className="form-message form-error" role="alert">{error}</div>}
              {notice && <div className="form-message form-success" role="status" aria-live="polite">{notice}</div>}

              <button className="button button-primary submit-button" type="submit" disabled={loading || backendStatus !== "connected"}>
                {loading ? <><span className="loading-spinner" aria-hidden="true" /> Reviewing file</> : <>Analyze resume <Icon name="arrow" size={17} /></>}
              </button>
              <p className="privacy-hint">Your file is sent to the Resulense API for this review and is not saved to an account or database.</p>
            </form> : (
              <div className="upload-panel access-panel">
                <span className="mono-label">ACCOUNT REQUIRED</span>
                <h3>Sign in before you upload.</h3>
                <p>Your resume review starts after you sign in. Files are processed for analysis and are not saved to your account.</p>
                <a className="button button-primary" href="/login?next=%2F%23analyzer">Sign in or create an account <Icon name="arrow" size={17} /></a>
              </div>
            )}
          </div>
        </section>

        {result && analysis && (
          <section className="results-section section-wrap" id="results" aria-labelledby="results-title">
            <div className="results-heading">
              <div>
                <p className="eyebrow"><span className="eyebrow-mark" /> REVIEW COMPLETE</p>
                <h2 id="results-title">Your resume review.</h2>
                <p className="result-file-line">{result.filename || file?.name} <span>/</span> {analysis.job_role}</p>
              </div>
              <button className="button button-secondary" type="button" onClick={resetReview}>Start another review</button>
            </div>
            <div className="results-grid">
              <article className="result-card score-card">
                <span className="mono-label">KEYWORD COVERAGE</span>
                <div className="score-line"><strong>{score}%</strong><span>of configured role terms found</span></div>
                <div className="score-track" role="img" aria-label={`${score}% of configured role keywords found`}><span style={{ width: `${score}%` }} /></div>
                <p>This is a keyword comparison, not a prediction of an ATS decision.</p>
              </article>
              <article className="result-card">
                <span className="mono-label">FOUND IN TEXT</span>
                <h3>{analysis.matched_skills?.length ?? 0} matched terms</h3>
                <div className="skill-list">
                  {analysis.matched_skills?.length
                    ? analysis.matched_skills.map((skill) => <span className="skill-item" key={skill}><Icon name="check" size={14} /> {skill}</span>)
                    : <p>No configured role terms were found.</p>}
                </div>
              </article>
              <article className="result-card">
                <span className="mono-label">REVIEW AGAINST ROLE</span>
                <h3>{analysis.missing_skills?.length ?? 0} terms not found</h3>
                <div className="skill-list">
                  {analysis.missing_skills?.length
                    ? analysis.missing_skills.map((skill) => <span className="skill-item skill-missing" key={skill}>{skill}</span>)
                    : <p>All configured role terms were found.</p>}
                </div>
                <p className="result-note">A missing term does not mean you lack that skill. Add it only if it reflects your experience.</p>
              </article>
              <article className="result-card stats-card">
                <span className="mono-label">DOCUMENT TEXT</span>
                <dl className="document-stats">
                  <div><dt>Words</dt><dd>{analysis.word_count ?? "Not available"}</dd></div>
                  <div><dt>Characters</dt><dd>{analysis.character_count ?? "Not available"}</dd></div>
                </dl>
              </article>
              <article className="result-card content-check-card">
                <span className="mono-label">BASIC CONTENT CHECKS</span>
                <h3>Structure and clarity</h3>
                <p className="result-note">These checks look for common resume elements. They are not a test of a specific ATS.</p>
                <div className="content-check-list">
                  {analysis.content_checks?.map((check) => (
                    <div className="content-check-row" key={check.label}>
                      <span className={`content-check-icon ${check.passed ? "is-passed" : ""}`} aria-hidden="true">{check.passed ? <Icon name="check" size={14} /> : "!"}</span>
                      <span><strong>{check.label}</strong><small>{check.detail}</small></span>
                    </div>
                  ))}
                </div>
              </article>
            </div>

            <section className="grammar-section" aria-labelledby="grammar-title">
              <div className="grammar-heading">
                <div>
                  <p className="eyebrow"><span className="eyebrow-mark" /> WRITING QUALITY</p>
                  <h3 id="grammar-title">Grammar review</h3>
                  <p>Suggestions are for review. Nothing in your file is changed automatically.</p>
                </div>
                {grammar?.status === "completed" && <div className="grammar-count"><strong>{grammar.issue_count ?? grammar.issues?.length ?? 0}</strong><span>potential {Number(grammar.issue_count ?? grammar.issues?.length ?? 0) === 1 ? "issue" : "issues"}</span></div>}
              </div>
              {!grammar || grammar.status === "unavailable" || grammar.status === "not_requested" ? (
                <div className="grammar-state" role="status">
                  <strong>{grammar?.status === "not_requested" ? "Grammar review skipped" : "Grammar review unavailable"}</strong>
                  <p>{grammar?.message || "No grammar result was returned. Keyword analysis is still available."}</p>
                </div>
              ) : (
                <>
                  <div className="grammar-state" role="status">
                    <strong>{grammar.engine === "basic_local" ? (grammar.issue_count ? "Basic local checks found suggestions" : "Basic local checks are complete") : grammar.issue_count ? "Review the suggestions below" : "No issues were flagged"}</strong>
                    <p>{grammar.message || "Grammar review completed."}</p>
                    {grammar.checked_characters != null && <small>Checked {grammar.checked_characters.toLocaleString()} characters{grammar.truncated ? ". Text was shortened for this check." : "."}</small>}
                  </div>
                  {grammar.issues?.length ? (
                    <div className="grammar-issues">
                      {grammar.issues.map((issue, index) => (
                        <article className="grammar-issue" key={`${issue.offset ?? index}-${index}`}>
                          <div className="grammar-issue-topline"><span className="mono-label">{issue.category || "Writing suggestion"}</span>{issue.original_text && <code className="grammar-original">{issue.original_text}</code>}</div>
                          <p className="grammar-message">{issue.message || issue.short_message || "Review this phrase."}</p>
                          {issue.context && <p className="grammar-context">{issue.context}</p>}
                          {!!issue.suggestions?.length && <div className="grammar-suggestions"><span>Suggestions</span>{issue.suggestions.map((suggestion, suggestionIndex) => <span className="suggestion-chip" key={`${suggestion}-${suggestionIndex}`}>{suggestion}</span>)}</div>}
                        </article>
                      ))}
                    </div>
                  ) : <p className="grammar-empty">No suggestions were found by the selected grammar checker.</p>}
                </>
              )}
              <p className="grammar-disclaimer">Basic checks have limited coverage. Review your resume yourself and verify each suggestion.</p>
            </section>
          </section>
        )}
      </main>
    </PageShell>
  );
}

function App() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;
    restoreSession().then((restored) => {
      if (!active) return;
      setSession(restored);
      if (path === "/auth/callback") {
        window.location.replace(restored ? "/#analyzer" : "/login?error=oauth");
      }
    }).finally(() => {
      if (active) setAuthLoading(false);
    });
    return () => { active = false; };
  }, [path]);

  async function handleSignOut() {
    await signOut(session);
    setSession(null);
    window.location.assign("/");
  }

  function handleAuthenticated(nextSession) {
    setSession(nextSession);
    const requested = new URLSearchParams(window.location.search).get("next");
    const next = requested?.startsWith("/") && !requested.startsWith("//") ? requested : "/#analyzer";
    window.location.assign(next);
  }

  useEffect(() => {
    const pageName = path === "/privacy" ? "Privacy policy" : path === "/terms" ? "Terms and conditions" : path === "/login" ? "Sign in" : path === "/" || path === "/index.html" || path === "/auth/callback" ? "Resume review" : "Page not found";
    const descriptions = {
      "/": "Review your resume against a target role, check key sections, and get practical writing suggestions in one focused workspace.",
              "/privacy": "Read how Resulense handles resume files, analysis, and optional grammar checks.",
      "/terms": "Review the terms for using the Resulense resume review tool.",
      "/login": "Sign in or create a Resulense account before reviewing a resume.",
    };
    document.title = `${pageName} | Resulense`;
    let description = document.querySelector('meta[name="description"]');
    if (!description) {
      description = document.createElement("meta");
      description.name = "description";
      document.head.append(description);
    }
    description.content = descriptions[path] || "This Resulense page could not be found.";
  }, [path]);

  if (path === "/privacy") return <LegalPage type="privacy" />;
  if (path === "/terms") return <LegalPage type="terms" />;
  if (path !== "/" && path !== "/index.html" && path !== "/login" && path !== "/auth/callback") return <NotFoundPage />;
  if (authLoading) return <PageShell page="login"><main className="auth-page" id="main-content"><p className="auth-loading" role="status">Checking sign-in…</p></main></PageShell>;
  if (path === "/login" || (path === "/auth/callback" && !session)) return <LoginPage onAuthenticated={handleAuthenticated} />;
  return <HomePage session={session} onSignOut={handleSignOut} />;
}

export default App;
