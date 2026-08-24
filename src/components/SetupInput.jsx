import { useState } from 'react'

function SetupInput({
  id,
  value,
  onChange,
  initiallyHidden = false,
  className = '',
  disabled = false,
  ...inputProps
}) {
  const [hidden, setHidden] = useState(initiallyHidden)

  return (
    <div className={`setup-input-wrap ${className}`.trim()}>
      <input
        id={id}
        type={hidden ? 'password' : 'text'}
        value={value}
        onChange={onChange}
        disabled={disabled}
        {...inputProps}
      />
      <button
        type="button"
        className="setup-input-toggle"
        onClick={() => setHidden((current) => !current)}
        aria-label={hidden ? 'Show value' : 'Hide value'}
        aria-pressed={!hidden}
        disabled={disabled}
      >
        {hidden ? 'SHOW' : 'HIDE'}
      </button>
    </div>
  )
}

export default SetupInput
