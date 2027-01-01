import { createRoot } from 'react-dom/client'
import '@auspices/iris/styles.css'
import './styles.css'
import App from './App'

import { applyTheme, readTheme } from './util/theme'

applyTheme(readTheme())
createRoot(document.getElementById('root')!).render(<App />)
