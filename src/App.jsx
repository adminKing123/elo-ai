import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import EmoPage from './pages/EmoPage'
import SetupElevenLabsPage from './pages/SetupElevenLabsPage'
import SetupGeminiPage from './pages/SetupGeminiPage'
import { hasActiveAiKey, isFullyConfigured } from './utils/configStorage'

function RootRedirect() {
  if (isFullyConfigured()) {
    return <Navigate to="/emo" replace />
  }

  if (hasActiveAiKey()) {
    return <Navigate to="/setup/elevenlabs" replace />
  }

  return <Navigate to="/setup/gemini" replace />
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/setup/gemini" element={<SetupGeminiPage />} />
        <Route path="/setup/elevenlabs" element={<SetupElevenLabsPage />} />
        <Route path="/emo" element={<EmoPage />} />
        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
