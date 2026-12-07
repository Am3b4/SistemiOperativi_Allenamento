import { render } from 'preact';
import { initA11y } from './ui/a11y';
import { App } from './ui/App';
import { initTheme } from './ui/theme';
import './ui/fonts.css';
import './ui/styles.css';
import './ui/components.css';

initTheme();
initA11y();
render(<App />, document.getElementById('app')!);
