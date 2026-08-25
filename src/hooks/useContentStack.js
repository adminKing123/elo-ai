import { useCallback, useMemo, useState } from 'react'
import { MAX_CONTENT_TABS, normalizeContentTab } from '../utils/contentStack'

export function useContentStack() {
  const [tabs, setTabs] = useState([])
  const [activeTabId, setActiveTabId] = useState(null)

  const pushTabs = useCallback((items = []) => {
    const normalized = items.map((item) => normalizeContentTab(item)).filter(Boolean)
    if (!normalized.length) return

    const newestTab = normalized[normalized.length - 1]

    setTabs((prev) => {
      const next = [...prev, ...normalized]
      if (next.length <= MAX_CONTENT_TABS) return next
      const overflow = next.length - MAX_CONTENT_TABS
      return next.slice(overflow)
    })
    setActiveTabId(newestTab.id)
  }, [])

  const closeTab = useCallback((tabId) => {
    setTabs((prev) => {
      const index = prev.findIndex((tab) => tab.id === tabId)
      const next = prev.filter((tab) => tab.id !== tabId)

      setActiveTabId((current) => {
        if (current !== tabId) return current
        return next[index]?.id ?? next[index - 1]?.id ?? null
      })

      return next
    })
  }, [])

  const clearStack = useCallback(() => {
    setTabs([])
    setActiveTabId(null)
  }, [])

  const activeTab = useMemo(
    () => tabs.find((tab) => tab.id === activeTabId) || tabs[tabs.length - 1] || null,
    [tabs, activeTabId],
  )

  return {
    tabs,
    activeTab,
    activeTabId: activeTab?.id ?? null,
    hasTabs: tabs.length > 0,
    pushTabs,
    closeTab,
    clearStack,
    setActiveTabId,
  }
}
