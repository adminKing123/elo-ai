import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LegacySetupRedirect from './components/LegacySetupRedirect'
import EmoPage from './pages/EmoPage'
import SetupAiPage from './pages/SetupAiPage'
import SetupMcpPage from './pages/SetupMcpPage'
import SetupTtsPage from './pages/SetupTtsPage'
import { getIncompleteSetupPath, isFullyConfigured } from './utils/configStorage'

function RootRedirect() {
  if (isFullyConfigured()) {
    return <Navigate to="/emo" replace />
  }

  return <Navigate to={getIncompleteSetupPath()} replace />
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/setup/ai" element={<SetupAiPage />} />
        <Route path="/setup/mcp" element={<SetupMcpPage />} />
        <Route path="/setup/tts" element={<SetupTtsPage />} />
        <Route path="/setup/gemini" element={<LegacySetupRedirect to="/setup/ai" />} />
        <Route path="/setup/elevenlabs" element={<LegacySetupRedirect to="/setup/tts" />} />
        <Route path="/emo" element={<EmoPage />} />
        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
