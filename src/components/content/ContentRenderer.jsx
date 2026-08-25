import { getContentTypeLabel } from '../../constants/contentTypes'

function formatJsonBody(body) {
  try {
    return JSON.stringify(JSON.parse(body), null, 2)
  } catch {
    return body
  }
}

function renderMarkdown(body) {
  const lines = body.split('\n')
  return lines.map((line, index) => {
    if (/^#{1,3}\s/.test(line)) {
      return (
        <p key={index} className="content-md-heading">
          {line.replace(/^#{1,3}\s/, '')}
        </p>
      )
    }
    if (/^[-*]\s/.test(line)) {
      return (
        <p key={index} className="content-md-bullet">
          {line.replace(/^[-*]\s/, '• ')}
        </p>
      )
    }
    return (
      <p key={index} className="content-md-line">
        {line || '\u00A0'}
      </p>
    )
  })
}

function ContentRenderer({ tab }) {
  if (!tab) {
    return <p className="content-empty">Select a tab to view content.</p>
  }

  const typeLabel = getContentTypeLabel(tab.type)

  switch (tab.type) {
    case 'code':
      return (
        <div className="content-block content-block-code">
          <div className="content-block-meta">
            <span>{typeLabel}</span>
            {tab.language ? <span>{tab.language}</span> : null}
          </div>
          <pre>
            <code>{tab.body}</code>
          </pre>
        </div>
      )

    case 'json':
      return (
        <div className="content-block content-block-json">
          <div className="content-block-meta">
            <span>{typeLabel}</span>
          </div>
          <pre>
            <code>{formatJsonBody(tab.body)}</code>
          </pre>
        </div>
      )

    case 'markdown':
      return (
        <div className="content-block content-block-markdown">
          <div className="content-block-meta">
            <span>{typeLabel}</span>
          </div>
          <div className="content-markdown">{renderMarkdown(tab.body)}</div>
        </div>
      )

    case 'web':
      return (
        <div className="content-block content-block-web">
          <div className="content-block-meta">
            <span>{typeLabel}</span>
          </div>
          <pre className="content-web-body">{tab.body}</pre>
          {tab.meta?.webSources?.length ? (
            <ul className="content-web-links">
              {tab.meta.webSources.map((source) => (
                <li key={source.uri || source.title}>
                  {source.uri ? (
                    <a href={source.uri} target="_blank" rel="noreferrer">
                      {source.title || source.uri}
                    </a>
                  ) : (
                    source.title
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )

    case 'image':
      return (
        <div className="content-block content-block-image">
          <div className="content-block-meta">
            <span>{typeLabel}</span>
          </div>
          <img src={tab.body} alt={tab.title} className="content-image" />
        </div>
      )

    default:
      return (
        <div className="content-block content-block-text">
          <div className="content-block-meta">
            <span>{typeLabel}</span>
          </div>
          <pre className="content-text-body">{tab.body}</pre>
        </div>
      )
  }
}

export default ContentRenderer
