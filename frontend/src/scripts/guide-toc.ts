export function setupGuideToc(root: ParentNode = document) {
  const headings = root.querySelectorAll<HTMLHeadingElement>(
    '.prose h2[id], .prose h3[id]',
  )
  const links = root.querySelectorAll<HTMLAnchorElement>(
    '.table-of-contents a[href^="#"]',
  )
  const tableOfContents =
    root.querySelector<HTMLElement>('.table-of-contents')
  const articleLayout = root.querySelector('.article-layout')

  if (!headings.length || !links.length || !tableOfContents || !articleLayout) {
    return
  }

  const toc = tableOfContents
  const layout = articleLayout
  let lastActiveId: string | undefined

  function keepActiveLinkVisible(link: HTMLAnchorElement) {
    const visibleHeight = toc.clientHeight
    if (!visibleHeight || toc.scrollHeight <= visibleHeight) return

    const tocBounds = toc.getBoundingClientRect()
    const visibleTop = tocBounds.top + toc.clientTop
    const visibleBottom = visibleTop + visibleHeight
    const safeMargin = visibleHeight * 0.15
    const linkBounds = link.getBoundingClientRect()

    if (
      linkBounds.top >= visibleTop + safeMargin &&
      linkBounds.bottom <= visibleBottom - safeMargin
    ) {
      return
    }

    const linkCenter =
      toc.scrollTop + linkBounds.top - visibleTop + linkBounds.height / 2
    const centeredScrollTop = linkCenter - visibleHeight / 2
    toc.scrollTo({
      top: Math.max(
        0,
        Math.min(toc.scrollHeight - visibleHeight, centeredScrollTop),
      ),
      behavior: 'smooth',
    })
  }

  function updateActiveSection() {
    const marker = window.scrollY + window.innerHeight * 0.35
    const layoutBounds = layout.getBoundingClientRect()
    const layoutTop = layoutBounds.top + window.scrollY
    const layoutBottom = layoutTop + layoutBounds.height
    let activeId: string | undefined

    if (marker >= layoutTop && marker <= layoutBottom) {
      for (const heading of headings) {
        const top = heading.getBoundingClientRect().top + window.scrollY
        if (top <= marker) activeId = heading.id
      }
    }

    let activeLink: HTMLAnchorElement | undefined
    for (const link of links) {
      const isActive = link.hash.slice(1) === activeId
      link.classList.toggle('is-active', isActive)
      if (isActive) {
        link.setAttribute('aria-current', 'location')
        activeLink = link
      } else {
        link.removeAttribute('aria-current')
      }
    }

    if (activeId !== lastActiveId) {
      lastActiveId = activeId
      if (activeLink) keepActiveLinkVisible(activeLink)
    }
  }

  updateActiveSection()
  window.addEventListener('scroll', updateActiveSection, { passive: true })
  window.addEventListener('resize', updateActiveSection, { passive: true })

  return () => {
    window.removeEventListener('scroll', updateActiveSection)
    window.removeEventListener('resize', updateActiveSection)
  }
}
