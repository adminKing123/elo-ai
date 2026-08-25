import {
  AI_PROVIDER_GEMINI,
  AI_PROVIDER_GROQ,
  normalizeAiProviderId,
} from '../../constants/aiProviders'
import {
  getActiveAiApiKey,
  getAiProviderId,
} from '../configStorage'
import { GeminiProvider } from './GeminiProvider'
import { GroqProvider } from './GroqProvider'

const PROVIDERS = {
  [AI_PROVIDER_GEMINI]: GeminiProvider,
  [AI_PROVIDER_GROQ]: GroqProvider,
}

export class EloAiClient {
  constructor(providerId = getAiProviderId()) {
    const normalized = normalizeAiProviderId(providerId)
    const ProviderClass = PROVIDERS[normalized] || GeminiProvider
    this.providerId = normalized
    this.provider = new ProviderClass()
  }

  get providerLabel() {
    return this.providerId === AI_PROVIDER_GROQ ? 'Groq' : 'Gemini'
  }

  getDisplayName() {
    return this.provider.getDisplayName()
  }

  supportsWebSearch() {
    return this.provider.supportsWebSearch()
  }

  getApiKey() {
    return getActiveAiApiKey()
  }

  async generateReply({ history, memory, userText, signal }) {
    return this.provider.generateReply({
      apiKey: this.getApiKey(),
      history,
      memory,
      userText,
      signal,
    })
  }
}

export function createEloAiClient(providerId) {
  return new EloAiClient(providerId)
}

export function getAvailableProviders() {
  return Object.entries(PROVIDERS).map(([id, ProviderClass]) => ({
    id,
    ProviderClass,
  }))
}
