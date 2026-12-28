import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ReactFlowProvider } from '@xyflow/react';
import './styles/themes.css';
import './styles/index.css';
import './styles/extra.css';
import App from './App';
import { applyTheme, storedThemeId } from './theme/themes';

// Re-apply the saved theme before first paint (the inline script in index.html avoids a flash; this also syncs browser chrome colour).
applyTheme(storedThemeId(), false);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ReactFlowProvider>
      <App />
    </ReactFlowProvider>
  </StrictMode>,
);
