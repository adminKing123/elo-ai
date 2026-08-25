import { AI_PROVIDER_OPTIONS } from '../constants/aiProviders'
import {
  CUSTOM_GEMINI_MODEL,
  GEMINI_MODEL_OPTIONS,
} from '../constants/geminiModels'
import { CUSTOM_GROQ_MODEL, GROQ_MODEL_OPTIONS } from '../constants/groqModels'
import SetupInput from './SetupInput'

function AiProviderFields({ form, idPrefix = '' }) {
  const prefix = idPrefix ? `${idPrefix}-` : ''

  return (
    <>
      <div className="setup-field">
        <label htmlFor={`${prefix}ai-provider`}>AI Provider</label>
        <select
          id={`${prefix}ai-provider`}
          className="setup-select"
          value={form.provider}
          onChange={(event) => form.setProvider(event.target.value)}
          disabled={form.loading}
        >
          {AI_PROVIDER_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        <p className="setup-field-hint">{form.providerHint}</p>
      </div>

      {form.isGemini ? (
        <>
          <div className="setup-field">
            <label htmlFor={`${prefix}gemini-api-key`}>Google Gemini API Key</label>
            <SetupInput
              id={`${prefix}gemini-api-key`}
              value={form.geminiApiKey}
              onChange={(event) => form.setGeminiApiKey(event.target.value)}
              placeholder="AIza..."
              autoComplete="off"
              initiallyHidden
              required
              disabled={form.loading}
            />
          </div>

          <div className="setup-field">
            <label htmlFor={`${prefix}gemini-model`}>Gemini Model</label>
            <select
              id={`${prefix}gemini-model`}
              className="setup-select"
              value={form.geminiModelChoice}
              onChange={(event) => form.setGeminiModelChoice(event.target.value)}
              disabled={form.loading}
            >
              {GEMINI_MODEL_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="setup-field-hint">{form.selectedGeminiOption.hint}</p>
          </div>

          {form.geminiModelChoice === CUSTOM_GEMINI_MODEL && (
            <div className="setup-field">
              <label htmlFor={`${prefix}gemini-custom-model`}>Custom Model ID</label>
              <SetupInput
                id={`${prefix}gemini-custom-model`}
                value={form.geminiCustomModelId}
                onChange={(event) => form.setGeminiCustomModelId(event.target.value)}
                placeholder="gemini-2.5-flash"
                autoComplete="off"
                spellCheck={false}
                required
                disabled={form.loading}
              />
            </div>
          )}
        </>
      ) : (
        <>
          <div className="setup-field">
            <label htmlFor={`${prefix}groq-api-key`}>Groq API Key</label>
            <SetupInput
              id={`${prefix}groq-api-key`}
              value={form.groqApiKey}
              onChange={(event) => form.setGroqApiKey(event.target.value)}
              placeholder="gsk_..."
              autoComplete="off"
              initiallyHidden
              required
              disabled={form.loading}
            />
          </div>

          <div className="setup-field">
            <label htmlFor={`${prefix}groq-model`}>Groq Model</label>
            <select
              id={`${prefix}groq-model`}
              className="setup-select"
              value={form.groqModelChoice}
              onChange={(event) => form.setGroqModelChoice(event.target.value)}
              disabled={form.loading}
            >
              {GROQ_MODEL_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="setup-field-hint">{form.selectedGroqOption.hint}</p>
          </div>

          {form.groqModelChoice === CUSTOM_GROQ_MODEL && (
            <div className="setup-field">
              <label htmlFor={`${prefix}groq-custom-model`}>Custom Model ID</label>
              <SetupInput
                id={`${prefix}groq-custom-model`}
                value={form.groqCustomModelId}
                onChange={(event) => form.setGroqCustomModelId(event.target.value)}
                placeholder="openai/gpt-oss-120b"
                autoComplete="off"
                spellCheck={false}
                required
                disabled={form.loading}
              />
            </div>
          )}
        </>
      )}
    </>
  )
}

export default AiProviderFields
