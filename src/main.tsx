import { StrictMode } from 'react';
import '@fontsource-variable/commissioner';
import '@fontsource-variable/piazzolla';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { tidyAddress } from './pwa/update';

tidyAddress();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
