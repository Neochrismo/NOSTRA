import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import {AuthProvider} from './context/AuthContext.jsx'
import { HelmetProvider } from 'react-helmet-async';

// Static SEO belongs to the original HTML response. React 19 owns live metadata
// after startup; remove the bootstrap tags to avoid duplicate canonicals/robots.
document.head.querySelectorAll('[data-rh="true"]').forEach(node=>node.remove());
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HelmetProvider>
    <AuthProvider>
    <BrowserRouter>
      <App />
    </BrowserRouter>
    </AuthProvider>
    </HelmetProvider>
  </StrictMode>,
)
