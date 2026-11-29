import {createRoot} from 'react-dom/client';
import { WorkspaceDisplayKeys } from './components/WorkspaceDisplay';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<><WorkspaceDisplayKeys /><App /></>);
