import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import './styles.css';
import {
  ReducedMotionProvider,
  readStoredReducedMotionMode,
} from './lib/prefersReducedMotion.js';

const rootElement = document.getElementById('root');

function appendText(parent, tag, text, style) {
  const node = document.createElement(tag);
  if (style) node.setAttribute('style', style);
  node.textContent = text;
  parent.appendChild(node);
  return node;
}

function renderBootstrapError(error) {
  const message = String(error?.message || error || 'Unknown startup error');
  const stack = import.meta.env.DEV ? String(error?.stack || '') : '';
  if (!rootElement) return;
  console.error('[bootstrap] Failed to load app', error);
  rootElement.replaceChildren();
  const page = document.createElement('div');
  page.setAttribute('style', 'min-height:100vh;background:#0b1233;color:#f8fafc;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;');
  const card = document.createElement('div');
  card.setAttribute('style', 'max-width:760px;width:100%;border:1px solid rgba(255,255,255,0.18);background:rgba(0,0,0,0.35);border-radius:18px;padding:20px;text-align:left;');
  appendText(card, 'h1', 'App failed to start', 'margin:0 0 10px 0;font-size:22px;');
  appendText(card, 'p', 'A runtime error occurred while loading the game.', 'margin:0 0 12px 0;opacity:0.9;');
  appendText(
    card,
    'pre',
    stack ? `${message}\n\n${stack}` : message,
    'white-space:pre-wrap;word-break:break-word;background:rgba(2,6,23,0.85);padding:12px;border-radius:12px;border:1px solid rgba(255,255,255,0.1);font-size:12px;line-height:1.4;',
  );
  const button = appendText(card, 'button', 'Reload', 'margin-top:12px;border:1px solid rgba(255,255,255,0.3);background:#facc15;color:#111827;border-radius:10px;padding:10px 14px;font-weight:700;cursor:pointer;');
  button.type = 'button';
  button.addEventListener('click', () => window.location.reload());
  page.appendChild(card);
  rootElement.appendChild(page);
}

function MotionPreference({ children }) {
  const [mode, setMode] = useState(() => readStoredReducedMotionMode());
  useEffect(() => {
    const onChange = () => setMode(readStoredReducedMotionMode());
    window.addEventListener('pof-reduced-motion', onChange);
    return () => window.removeEventListener('pof-reduced-motion', onChange);
  }, []);
  const reducedMotion = mode === 'on' ? 'always' : mode === 'off' ? 'never' : 'user';
  const override = mode === 'on' ? true : mode === 'off' ? false : undefined;
  return (
    <ReducedMotionProvider override={override}>
      <MotionConfig reducedMotion={reducedMotion}>{children}</MotionConfig>
    </ReducedMotionProvider>
  );
}

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error('[RootErrorBoundary] Render crash', error);
  }

  render() {
    if (this.state.error) {
      const error = this.state.error;
      const message = String(error?.message || error || 'Unknown render error');
      const stack = import.meta.env.DEV ? String(error?.stack || '') : '';
      return (
        <div style={{ minHeight: '100vh', background: '#0b1233', color: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, fontFamily: 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif' }}>
          <div style={{ maxWidth: 760, width: '100%', border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(0,0,0,0.35)', borderRadius: 18, padding: 20, textAlign: 'left' }}>
            <h1 style={{ margin: '0 0 10px 0', fontSize: 22 }}>UI render failed</h1>
            <p style={{ margin: '0 0 12px 0', opacity: 0.9 }}>A runtime error occurred while rendering the app.</p>
            <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: 'rgba(2,6,23,0.85)', padding: 12, borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)', fontSize: 12, lineHeight: 1.4 }}>{message}{stack ? `\n\n${stack}` : ''}</pre>
            <button onClick={() => window.location.reload()} style={{ marginTop: 12, border: '1px solid rgba(255,255,255,0.3)', background: '#facc15', color: '#111827', borderRadius: 10, padding: '10px 14px', fontWeight: 700, cursor: 'pointer' }}>
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

async function bootstrap() {
  try {
    const { installSafeAreaInsets, bindNativeSafeAreaInsetListener } = await import(
      './lib/safeAreaInsets.js'
    );
    installSafeAreaInsets();
    bindNativeSafeAreaInsetListener();
    const { installDiagnosticsLogCapture } = await import('./lib/diagnosticsLog.js');
    installDiagnosticsLogCapture();
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).get("pofDevPreview") === "boxonfire") {
      const { default: BoxOnFireDevPreview } = await import("./features/rounds/boxOnFire/BoxOnFireDevPreview.jsx");
      const view = new URLSearchParams(window.location.search).get("view") || "reveal-truth";
      ReactDOM.createRoot(rootElement).render(<BoxOnFireDevPreview view={view} />);
      return;
    }
    const { AuthProvider } = await import('./auth/AuthProvider.jsx');
    const { HostCommentaryProvider } = await import('./context/HostCommentaryContext.js');
    const { default: App } = await import('./App.jsx');
    if (!rootElement) throw new Error('Root element #root not found');
    ReactDOM.createRoot(rootElement).render(
      <React.StrictMode>
        <RootErrorBoundary>
          <MotionPreference>
            <AuthProvider>
              <HostCommentaryProvider>
                <App />
              </HostCommentaryProvider>
            </AuthProvider>
          </MotionPreference>
        </RootErrorBoundary>
      </React.StrictMode>,
    );
  } catch (error) {
    console.error('[bootstrap] Failed to load app', error);
    renderBootstrapError(error);
  }
}

bootstrap();
