import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './fx/sound';
import { startLoop } from './store';
import { App } from './ui/App';
import './styles/app.css';

startLoop();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
