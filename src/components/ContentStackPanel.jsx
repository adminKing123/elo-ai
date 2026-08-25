import { useEffect, useRef } from 'react'
import { getContentTypeLabel } from '../constants/contentTypes'
import ContentRenderer from './content/ContentRenderer'
import './ContentStackPanel.css'

function ContentStackPanel({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
}) {
  const tabBarRef = useRef(null)
  const tabRefs = useRef(new Map())

  const activeTab = tabs.find((tab) => tab.id === activeTabId) || tabs[tabs.length - 1]

  useEffect(() => {
    if (!activeTab?.id) return
    const node = tabRefs.current.get(activeTab.id)
    node?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
  }, [activeTab?.id])

  if (!tabs.length) return null

  const handleCloseTab = (event, tabId) => {
    event.stopPropagation()
    onCloseTab(tabId)
  }

  return (
    <aside className="content-stack-panel" aria-label="Elo content editor">
      <div className="content-tab-bar-wrap">
        <div className="content-tab-bar" ref={tabBarRef} role="tablist" aria-label="Open content tabs">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab?.id
            return (
              <div
                key={tab.id}
                ref={(node) => {
                  if (node) tabRefs.current.set(tab.id, node)
                  else tabRefs.current.delete(tab.id)
                }}
                className={`content-tab ${isActive ? 'active' : ''}`}
                role="tab"
                aria-selected={isActive}
              >
                <button
                  type="button"
                  className="content-tab-label"
                  onClick={() => onSelectTab(tab.id)}
                  title={tab.title}
                >
                  <span className="content-tab-type-badge">{getContentTypeLabel(tab.type).slice(0, 3)}</span>
                  <span className="content-tab-title">{tab.title}</span>
                </button>
                <button
                  type="button"
                  className="content-tab-close"
                  onClick={(event) => handleCloseTab(event, tab.id)}
                  aria-label={`Close ${tab.title}`}
                  tabIndex={-1}
                >
                  ×
                </button>
              </div>
            )
          })}
        </div>
      </div>

      <div className="content-tab-viewport" role="tabpanel" aria-label={activeTab?.title}>
        <ContentRenderer tab={activeTab} />
      </div>
    </aside>
  )
}

export default ContentStackPanel
