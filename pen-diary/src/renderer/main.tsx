import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './ui.css';
import type { DiaryAPI } from '../shared/contracts';
declare global { interface Window { diary: DiaryAPI } }
createRoot(document.getElementById('root')!).render(<App/>);
