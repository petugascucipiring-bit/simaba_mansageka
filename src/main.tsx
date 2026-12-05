import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {
  applyThemeToDocument,
  readSavedColorMode,
  readSavedDynamicPalette,
} from './lib/theme';

applyThemeToDocument(readSavedColorMode(), readSavedDynamicPalette());

createRoot(document.getElementById('root')!).render(<App />);
