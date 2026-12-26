import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ia-writer-quattro/latin-400.css';
import '@fontsource/ia-writer-quattro/latin-500.css';
import '@fontsource/ia-writer-quattro/latin-600.css';
import '@fontsource/ia-writer-quattro/latin-700.css';
import { App } from './components/App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
