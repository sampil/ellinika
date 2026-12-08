import { StrictMode } from 'react';
import '@fontsource-variable/commissioner';
import '@fontsource-variable/piazzolla';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
