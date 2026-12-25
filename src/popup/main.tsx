import { createRoot } from 'react-dom/client';
import '../ui/theme.css';
import { Popup } from './Popup';

if (new URLSearchParams(location.search).get('view') === 'panel') document.body.classList.add('panel');
createRoot(document.getElementById('root')!).render(<Popup />);
