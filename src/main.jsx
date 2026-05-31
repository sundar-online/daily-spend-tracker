import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ 
          padding: 24, 
          background: '#0d0d0f', 
          color: '#f87171', 
          fontFamily: 'system-ui, -apple-system, sans-serif', 
          border: '2px solid #ef4444', 
          borderRadius: 12, 
          margin: '20px auto', 
          maxWidth: 600, 
          boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
          boxSizing: 'border-box'
        }}>
          <h3 style={{ marginTop: 0, color: '#ef4444', fontSize: 20, fontWeight: 800 }}>⚠️ Rendering Error</h3>
          <p style={{ margin: '8px 0', color: '#e5e7eb' }}><strong>Message:</strong> {this.state.error?.message || String(this.state.error)}</p>
          <pre style={{ 
            whiteSpace: 'pre-wrap', 
            background: '#16161a', 
            padding: 12, 
            borderRadius: 8, 
            color: '#d1d5db', 
            fontSize: 12, 
            fontFamily: 'monospace', 
            overflowX: 'auto', 
            border: '1px solid #27272a', 
            marginTop: 16 
          }}>
            {this.state.error?.stack || 'No stack trace available'}
          </pre>
          <button onClick={() => window.location.reload()} style={{ 
            marginTop: 16, 
            padding: '10px 20px', 
            backgroundColor: '#ef4444', 
            color: 'white', 
            border: 'none', 
            borderRadius: 8, 
            cursor: 'pointer', 
            fontWeight: 'bold', 
            fontSize: 14 
          }}>
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

