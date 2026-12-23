type LightboxTrigger = HTMLAnchorElement | HTMLImageElement

interface LightboxSlide {
  src: string
  alt: string
  title: string
  caption: string
  group: string
}

let lightboxId = 0

export function setupGuideLightbox(
  root: Document | HTMLElement = document,
) {
  for (const image of root.querySelectorAll<HTMLImageElement>('img')) {
    image.loading = 'lazy'
    image.decoding = 'async'
  }

  const markedElements = root.querySelectorAll<HTMLElement>(
    '[data-guide-lightbox]',
  )
  const triggers: LightboxTrigger[] = []

  for (const element of markedElements) {
    if (element instanceof HTMLAnchorElement && element.hasAttribute('href')) {
      triggers.push(element)
    } else if (
      element instanceof HTMLImageElement &&
      element.hasAttribute('src')
    ) {
      triggers.push(element)
    } else {
      console.error(
        'Guide lightbox triggers must be image links or images with a source.',
        element,
      )
    }
  }

  if (!triggers.length) return

  const slides: LightboxSlide[] = []
  const slideByTrigger = new Map<LightboxTrigger, LightboxSlide>()
  const slideByKey = new Map<string, LightboxSlide>()

  for (const trigger of triggers) {
    const src =
      trigger instanceof HTMLImageElement
        ? trigger.currentSrc || trigger.src
        : trigger.href
    const title = trigger.dataset.lightboxTitle?.trim() ?? ''
    const caption = trigger.dataset.lightboxCaption?.trim() ?? ''
    const imageAlt =
      trigger instanceof HTMLImageElement
        ? trigger.alt
        : trigger.querySelector('img')?.alt
    const alt =
      trigger.dataset.lightboxAlt?.trim() ||
      imageAlt?.trim() ||
      caption ||
      trigger.textContent?.trim() ||
      ''
    const group = trigger.dataset.lightboxGroup?.trim() || 'guide'

    if (!alt) {
      console.error(
        'Guide lightbox triggers need descriptive alt text, a caption, or link text.',
        trigger,
      )
    }

    const key = JSON.stringify([group, src, title, caption, alt])
    let slide = slideByKey.get(key)
    if (!slide) {
      slide = { src, alt, title, caption, group }
      slides.push(slide)
      slideByKey.set(key, slide)
    }
    slideByTrigger.set(trigger, slide)
  }

  const dialog = document.createElement('dialog')
  dialog.className = 'guide-lightbox-dialog'
  dialog.setAttribute('aria-label', 'Guide image viewer')
  dialog.innerHTML = `
    <div class="guide-lightbox-panel">
      <button class="guide-lightbox-close" type="button" aria-label="Close image viewer"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 5 14 14M19 5 5 19" /></svg></button>
      <div class="guide-lightbox-heading">
        <h2 data-lightbox-title></h2>
      </div>
      <div class="guide-lightbox-stage">
        <button class="guide-lightbox-navigation guide-lightbox-previous" type="button" aria-label="Previous image"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m15 5-7 7 7 7" /></svg></button>
        <img class="guide-lightbox-image" alt="">
        <button class="guide-lightbox-navigation guide-lightbox-next" type="button" aria-label="Next image"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 5 7 7-7 7" /></svg></button>
      </div>
      <div class="guide-lightbox-caption">
        <p data-lightbox-caption></p>
        <span class="guide-lightbox-position" data-lightbox-position></span>
      </div>
    </div>
  `

  const titleElement = dialog.querySelector<HTMLElement>(
    '[data-lightbox-title]',
  )
  const headingElement = dialog.querySelector<HTMLElement>(
    '.guide-lightbox-heading',
  )
  const captionElement = dialog.querySelector<HTMLElement>(
    '[data-lightbox-caption]',
  )
  const positionElement = dialog.querySelector<HTMLElement>(
    '[data-lightbox-position]',
  )
  const imageElement = dialog.querySelector<HTMLImageElement>(
    '.guide-lightbox-image',
  )
  const previousButton = dialog.querySelector<HTMLButtonElement>(
    '.guide-lightbox-previous',
  )
  const nextButton =
    dialog.querySelector<HTMLButtonElement>('.guide-lightbox-next')
  const closeButton =
    dialog.querySelector<HTMLButtonElement>('.guide-lightbox-close')

  if (
    !titleElement ||
    !headingElement ||
    !captionElement ||
    !positionElement ||
    !imageElement ||
    !previousButton ||
    !nextButton ||
    !closeButton
  ) {
    throw new Error('Could not initialize the guide lightbox controls.')
  }
  const title = titleElement
  const heading = headingElement
  const caption = captionElement
  const position = positionElement
  const image = imageElement
  const previous = previousButton
  const next = nextButton
  const close = closeButton

  const id = `guide-lightbox-${++lightboxId}`
  title.id = `${id}-title`
  caption.id = `${id}-caption`

  const groups = new Map<string, LightboxSlide[]>()
  for (const slide of slides) {
    const group = groups.get(slide.group) ?? []
    group.push(slide)
    groups.set(slide.group, group)
  }

  let activeGroup: LightboxSlide[] = []
  let activeIndex = 0

  function updateControlPosition() {
    if (!dialog.open) {
      dialog.style.removeProperty('--lightbox-control-inset')
      dialog.style.removeProperty('--lightbox-close-top')
      return
    }

    if (window.matchMedia('(min-width: 1024px)').matches) {
      const imageWidth = image.getBoundingClientRect().width
      if (imageWidth) {
        const inset = Math.max(
          0,
          (document.documentElement.clientWidth - imageWidth) / 4 - 24,
        )
        dialog.style.setProperty('--lightbox-control-inset', `${inset}px`)
      } else {
        dialog.style.removeProperty('--lightbox-control-inset')
      }
    } else {
      dialog.style.removeProperty('--lightbox-control-inset')
    }

    dialog.style.removeProperty('--lightbox-close-top')
    const defaultTop = Number.parseFloat(getComputedStyle(close).top)
    const headingTop = heading.hidden
      ? Number.POSITIVE_INFINITY
      : heading.getBoundingClientRect().top
    const maxTop = headingTop - close.getBoundingClientRect().height - 12
    const closeTop = Math.max(8, Math.min(defaultTop, maxTop))
    dialog.style.setProperty('--lightbox-close-top', `${closeTop}px`)
  }

  function showSlide(slide: LightboxSlide) {
    activeGroup = groups.get(slide.group) ?? []
    activeIndex = activeGroup.indexOf(slide)
    image.src = slide.src
    image.alt = slide.alt
    title.textContent = slide.title
    heading.hidden = !slide.title
    caption.textContent = slide.caption
    caption.hidden = !slide.caption

    if (slide.title) {
      dialog.setAttribute('aria-labelledby', title.id)
      dialog.removeAttribute('aria-label')
    } else {
      dialog.removeAttribute('aria-labelledby')
      dialog.setAttribute('aria-label', 'Guide image viewer')
    }

    if (slide.caption) dialog.setAttribute('aria-describedby', caption.id)
    else dialog.removeAttribute('aria-describedby')

    const hasMultipleImages = activeGroup.length > 1
    previous.hidden = !hasMultipleImages
    next.hidden = !hasMultipleImages
    position.textContent = hasMultipleImages
      ? `${activeIndex + 1} / ${activeGroup.length}`
      : ''
    position.hidden = !hasMultipleImages

    if (!dialog.open) dialog.showModal()
    requestAnimationFrame(updateControlPosition)
  }

  function moveSlide(direction: -1 | 1) {
    if (!activeGroup.length) return
    activeIndex =
      (activeIndex + direction + activeGroup.length) % activeGroup.length
    showSlide(activeGroup[activeIndex])
  }

  function onPrevious() {
    moveSlide(-1)
  }

  function onNext() {
    moveSlide(1)
  }

  function onClose() {
    dialog.close()
  }

  function onDialogClick(event: MouseEvent) {
    if (event.target === dialog) dialog.close()
  }

  function onDialogKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      moveSlide(-1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      moveSlide(1)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      dialog.close()
    }
  }

  previous.addEventListener('click', onPrevious)
  next.addEventListener('click', onNext)
  close.addEventListener('click', onClose)
  image.addEventListener('load', updateControlPosition)
  window.addEventListener('resize', updateControlPosition)
  dialog.addEventListener('click', onDialogClick)
  dialog.addEventListener('keydown', onDialogKeydown)
  document.body.append(dialog)

  const originalAttributes = new Map<
    LightboxTrigger,
    Map<string, string | null>
  >()
  const restoreAttributes: Array<() => void> = []

  for (const trigger of triggers) {
    const slide = slideByTrigger.get(trigger)
    if (!slide) continue
    const activeSlide = slide

    const attributes = new Map<string, string | null>()
    for (const name of ['role', 'tabindex', 'aria-haspopup']) {
      attributes.set(name, trigger.getAttribute(name))
    }
    originalAttributes.set(trigger, attributes)
    trigger.setAttribute('aria-haspopup', 'dialog')

    if (trigger instanceof HTMLImageElement) {
      trigger.setAttribute('role', 'button')
      trigger.tabIndex = 0
    }

    function onTriggerClick(event: Event) {
      if (trigger instanceof HTMLAnchorElement) event.preventDefault()
      showSlide(activeSlide)
    }

    trigger.addEventListener('click', onTriggerClick)
    restoreAttributes.push(() => {
      trigger.removeEventListener('click', onTriggerClick)
      const original = originalAttributes.get(trigger)
      if (!original) return
      for (const [name, value] of original) {
        if (value === null) trigger.removeAttribute(name)
        else trigger.setAttribute(name, value)
      }
    })

    if (trigger instanceof HTMLImageElement) {
      function onImageKeydown(event: KeyboardEvent) {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        showSlide(activeSlide)
      }

      trigger.addEventListener('keydown', onImageKeydown)
      restoreAttributes.push(() =>
        trigger.removeEventListener('keydown', onImageKeydown),
      )
    }
  }

  return () => {
    for (const restore of restoreAttributes) restore()
    previous.removeEventListener('click', onPrevious)
    next.removeEventListener('click', onNext)
    close.removeEventListener('click', onClose)
    image.removeEventListener('load', updateControlPosition)
    window.removeEventListener('resize', updateControlPosition)
    dialog.removeEventListener('click', onDialogClick)
    dialog.removeEventListener('keydown', onDialogKeydown)
    if (dialog.open) dialog.close()
    dialog.remove()
  }
}
