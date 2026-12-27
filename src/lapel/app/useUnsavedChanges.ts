import { useEffect } from 'react'

export function useUnsavedChanges(dirty: boolean, question: string) {
  useEffect(() => {
    if (!dirty) return

    // Some mobile browsers skip beforeunload. Ask on same-tab links too,
    // leaving the browser to follow the link if the user agrees.
    let confirmed = false
    function follow(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element && event.target.closest('a[href]')
      if (!link || link.hasAttribute('target') || link.hasAttribute('download')) return
      confirmed = window.confirm(question)
      if (!confirmed) event.preventDefault()
    }

    function unload(event: BeforeUnloadEvent) {
      if (confirmed) {
        confirmed = false
        return
      }
      event.preventDefault()
      event.returnValue = true
    }

    document.addEventListener('click', follow)
    window.addEventListener('beforeunload', unload)
    return () => {
      document.removeEventListener('click', follow)
      window.removeEventListener('beforeunload', unload)
    }
  }, [dirty, question])
}
