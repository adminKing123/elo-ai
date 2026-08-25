import {
  ELEVENLABS_VOICE_OPTIONS,
  formatElevenLabsVoiceLabel,
} from '../constants/elevenLabsVoices'
import SetupInput from './SetupInput'

function TtsFields({ form, idPrefix = '' }) {
  const prefix = idPrefix ? `${idPrefix}-` : ''

  return (
    <>
      <div className="setup-field">
        <label htmlFor={`${prefix}elevenlabs-api-key`}>ElevenLabs API Key</label>
        <SetupInput
          id={`${prefix}elevenlabs-api-key`}
          value={form.apiKey}
          onChange={(event) => form.setApiKey(event.target.value)}
          placeholder="sk_..."
          autoComplete="off"
          initiallyHidden
          required
          disabled={form.loading}
        />
      </div>

      <div className="setup-field">
        <label htmlFor={`${prefix}elevenlabs-voice`}>Voice</label>
        <select
          id={`${prefix}elevenlabs-voice`}
          className="setup-select"
          value={form.voiceChoice}
          onChange={(event) => form.setVoiceChoice(event.target.value)}
          disabled={form.loading}
        >
          {ELEVENLABS_VOICE_OPTIONS.map((option) => (
            <option key={option.voiceId} value={option.voiceId}>
              {formatElevenLabsVoiceLabel(option)}
            </option>
          ))}
        </select>
        <p className="setup-field-hint">{form.selectedVoice.blurb}</p>
      </div>

      {form.showCustomVoiceField && (
        <div className="setup-field">
          <label htmlFor={`${prefix}elevenlabs-custom-voice-id`}>Custom Voice ID</label>
          <SetupInput
            id={`${prefix}elevenlabs-custom-voice-id`}
            value={form.customVoiceId}
            onChange={(event) => form.setCustomVoiceId(event.target.value)}
            placeholder="e.g. 21m00Tcm4TlvDq8ikWAM"
            autoComplete="off"
            spellCheck={false}
            required
            disabled={form.loading}
          />
          <p className="setup-field-hint">
            Paste the voice ID from your{' '}
            <a href="https://elevenlabs.io/app/voice-library" target="_blank" rel="noreferrer">
              ElevenLabs voice library
            </a>
            .
          </p>
        </div>
      )}
    </>
  )
}

export default TtsFields
