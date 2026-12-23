import { useEffect, useMemo, useRef, useState } from 'react'
import { setupGuideLightbox } from '../scripts/guide-lightbox'
import { setupGuideToc } from '../scripts/guide-toc'
import GuideEditorToolbar from './guide-writer/GuideEditorToolbar'
import GuideTextEditor from './guide-writer/GuideTextEditor'
import { createGuidePreviewDocument } from './guide-writer/guidePreview'
import {
  importGuideFiles,
  type ImportedGuide,
} from './guide-writer/guideImport'
import {
  defaultMetadata,
  guideCategories,
  guideStorageKeys,
  type GuideMetadata,
  type LocalImage,
} from './guide-writer/types'
import {
  downloadMarkdown,
  formatGuideMarkdown,
  imageMarkdown,
  readImage,
} from './guide-writer/guideWriterUtils'
import {
  clearLocalImages,
  loadLocalImages,
  saveLocalImages,
} from './guide-writer/localImageStorage'

interface RelatedGuide {
  id: string
  title: string
}

interface Props {
  relatedGuideOptions: RelatedGuide[]
}

function mergeImages(existing: LocalImage[], updates: LocalImage[]) {
  const imagesByName = new Map(existing.map((image) => [image.name, image]))
  for (const image of updates) imagesByName.set(image.name, image)
  return [...imagesByName.values()]
}

export default function GuideWriter({ relatedGuideOptions }: Props) {
  const [mode, setMode] = useState<'text' | 'preview'>('text')
  const [markdown, setMarkdown] = useState('')
  const [metadata, setMetadata] = useState(defaultMetadata)
  const [images, setImages] = useState<LocalImage[]>([])
  const [message, setMessage] = useState('')
  const previewFrame = useRef<HTMLDivElement>(null)
  const imagesRef = useRef<LocalImage[]>([])
  const imageResetRevision = useRef(0)
  const imageWriteQueue = useRef<Promise<void>>(Promise.resolve())

  function restoreLocalImages() {
    const revision = imageResetRevision.current
    void loadLocalImages()
      .then((savedImages) => {
        if (revision !== imageResetRevision.current) return
        const restoredImages = mergeImages(savedImages, imagesRef.current)
        imagesRef.current = restoredImages
        setImages(restoredImages)
      })
      .catch(() => {
        if (revision === imageResetRevision.current) {
          setMessage('Your browser could not restore locally saved images.')
        }
      })
  }

  useEffect(() => {
    try {
      const savedMarkdown = window.localStorage.getItem(
        guideStorageKeys.markdown,
      )
      const previousMarkdown =
        savedMarkdown ??
        window.localStorage.getItem(guideStorageKeys.previousMarkdown)
      if (previousMarkdown !== null) setMarkdown(previousMarkdown)
      if (savedMarkdown === null && previousMarkdown !== null) {
        try {
          window.localStorage.setItem(
            guideStorageKeys.markdown,
            previousMarkdown,
          )
          window.localStorage.removeItem(guideStorageKeys.previousMarkdown)
        } catch {
          setMessage('Your browser could not update the saved guide.')
        }
      } else if (savedMarkdown !== null) {
        window.localStorage.removeItem(guideStorageKeys.previousMarkdown)
      }

      const currentMetadata = window.localStorage.getItem(
        guideStorageKeys.metadata,
      )
      const savedMetadata =
        currentMetadata ??
        window.localStorage.getItem(guideStorageKeys.previousMetadata) ??
        window.localStorage.getItem(guideStorageKeys.legacyMetadata)
      if (savedMetadata) {
        const parsed: unknown = JSON.parse(savedMetadata)
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Saved guide details are invalid.')
        }

        const saved = parsed as Record<string, unknown>
        const restored = { ...defaultMetadata }
        for (const key of Object.keys(
          defaultMetadata,
        ) as (keyof GuideMetadata)[]) {
          const value = saved[key]
          if (typeof value !== 'string') continue
          if (key === 'authorType') {
            if (value === 'Person' || value === 'Organization') {
              restored.authorType = value
            }
          } else {
            restored[key] = value
          }
        }
        if (!currentMetadata && restored.category === 'Community') {
          restored.category = ''
        }
        if (!guideCategories.includes(restored.category)) {
          restored.category = ''
        }
        setMetadata(restored)
      }
    } catch {
      setMessage('Your browser could not restore some saved guide details.')
    }
  }, [])

  useEffect(() => {
    restoreLocalImages()
  }, [])

  const previewDocument = useMemo(
    () =>
      createGuidePreviewDocument(
        metadata,
        markdown,
        images,
        relatedGuideOptions,
      ),
    [images, markdown, metadata, relatedGuideOptions],
  )

  useEffect(() => {
    if (mode !== 'preview' || !previewFrame.current) return
    return setupGuideToc(previewFrame.current)
  }, [mode, previewDocument])

  useEffect(() => {
    if (mode !== 'preview' || !previewFrame.current) return
    return setupGuideLightbox(previewFrame.current)
  }, [mode, previewDocument])

  function updateMarkdown(value: string) {
    setMarkdown(value)
    setMessage('')
    try {
      window.localStorage.setItem(guideStorageKeys.markdown, value)
    } catch {
      setMessage('Your browser could not save the guide locally.')
    }
  }

  function updateMetadata(field: keyof GuideMetadata, value: string) {
    const updated = { ...metadata, [field]: value }
    setMetadata(updated)
    setMessage('')
    try {
      window.localStorage.setItem(
        guideStorageKeys.metadata,
        JSON.stringify(updated),
      )
    } catch {
      setMessage('Your browser could not save the guide details locally.')
    }
  }

  async function updateImages(files: FileList | null) {
    const revision = imageResetRevision.current
    const imageFiles = Array.from(files ?? []).filter((file) =>
      file.type.startsWith('image/'),
    )
    if (!imageFiles.length) {
      setMessage('Choose one or more image files to preview.')
      return
    }

    let loadedImages: LocalImage[]
    try {
      loadedImages = await Promise.all(imageFiles.map(readImage))
    } catch {
      setMessage(
        'Could not read one or more image files. Try selecting them again.',
      )
      return
    }

    if (revision !== imageResetRevision.current) return

    const updatedImages = mergeImages(imagesRef.current, loadedImages)
    imagesRef.current = updatedImages
    setImages(updatedImages)

    const pendingWrite = imageWriteQueue.current.then(() =>
      saveLocalImages(updatedImages),
    )
    imageWriteQueue.current = pendingWrite.catch(() => {})
    try {
      await pendingWrite
      if (revision === imageResetRevision.current) setMessage('')
    } catch {
      if (revision === imageResetRevision.current) {
        setMessage(
          'Images were added for this session, but could not be saved in this browser.',
        )
      }
    }
  }

  async function importGuide(files: FileList | null) {
    const selectedFiles = Array.from(files ?? [])
    const operationRevision = imageResetRevision.current
    let importedGuide: ImportedGuide
    try {
      importedGuide = await importGuideFiles(selectedFiles)
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Could not import the selected guide.',
      )
      return
    }

    if (operationRevision !== imageResetRevision.current) return

    const hasExistingGuide =
      Boolean(
        metadata.title ||
        metadata.description ||
        metadata.category ||
        metadata.author ||
        metadata.tags ||
        metadata.relatedArticles ||
        markdown.trim(),
      ) || imagesRef.current.length > 0
    if (
      hasExistingGuide &&
      !window.confirm(
        'Importing this guide will replace your current guide and its images. Continue?',
      )
    ) {
      return
    }
    if (operationRevision !== imageResetRevision.current) return

    const revision = ++imageResetRevision.current
    setMarkdown(importedGuide.markdown)
    setMetadata(importedGuide.metadata)
    imagesRef.current = importedGuide.images
    setImages(importedGuide.images)
    setMessage('Guide imported.')

    try {
      window.localStorage.setItem(
        guideStorageKeys.markdown,
        importedGuide.markdown,
      )
      window.localStorage.setItem(
        guideStorageKeys.metadata,
        JSON.stringify(importedGuide.metadata),
      )
      window.localStorage.removeItem(guideStorageKeys.previousMarkdown)
    } catch {
      setMessage('Guide imported, but your browser could not save it locally.')
    }

    const pendingWrite = imageWriteQueue.current.then(() =>
      saveLocalImages(importedGuide.images),
    )
    imageWriteQueue.current = pendingWrite.catch(() => {})
    try {
      await pendingWrite
    } catch {
      if (revision === imageResetRevision.current) {
        setMessage('Guide imported, but its images could not be saved locally.')
      }
    }
  }

  async function downloadGuideMarkdown() {
    const guideTitle = metadata.title.trim() || 'preview-guide'
    if (!metadata.category) {
      setMessage('Choose a topic before downloading your guide.')
      return
    }
    if (metadata.title.trim().length < 12) {
      setMessage(
        'Add a guide title with at least 12 characters before downloading.',
      )
      return
    }
    if (metadata.description.trim().length < 50) {
      setMessage(
        'Add a summary with at least 50 characters before downloading.',
      )
      return
    }
    if (metadata.author.trim().length < 2) {
      setMessage('Add a byline with at least 2 characters before downloading.')
      return
    }
    if (!metadata.tags.split(/[,\n]/).some((tag) => tag.trim())) {
      setMessage('Add at least one relevant tag before downloading.')
      return
    }
    if (!markdown.trim()) {
      setMessage('Write your guide content before downloading.')
      return
    }

    try {
      const formattedMarkdown = formatGuideMarkdown(metadata, markdown)
      downloadMarkdown(formattedMarkdown, `${guideTitle}.md`)
      setMessage('Guide template and Markdown downloaded.')
    } catch {
      setMessage('Could not write the guide template and Markdown.')
    }
  }

  async function downloadImageMarkdown(image: LocalImage) {
    try {
      downloadMarkdown(imageMarkdown(image), `${image.name}.md`)
      setMessage(`Markdown for ${image.name} downloaded.`)
    } catch {
      setMessage(
        'Could not write the image Markdown. Select the snippet and copy it manually.',
      )
    }
  }

  async function resetGuide() {
    if (
      !window.confirm(
        'Are you sure you want to reset your guide? This will permanently clear your saved guide and details.',
      )
    ) {
      return
    }

    imageResetRevision.current += 1
    try {
      await imageWriteQueue.current
      await clearLocalImages()
      window.localStorage.removeItem(guideStorageKeys.markdown)
      window.localStorage.removeItem(guideStorageKeys.previousMarkdown)
      window.localStorage.removeItem(guideStorageKeys.metadata)
      window.localStorage.removeItem(guideStorageKeys.previousMetadata)
      window.localStorage.removeItem(guideStorageKeys.legacyMetadata)
    } catch {
      setMessage(
        'Your browser could not clear all saved guide data. Please try again.',
      )
      restoreLocalImages()
      return
    }

    setMarkdown('')
    setMetadata(defaultMetadata)
    imagesRef.current = []
    setImages([])
    setMessage('Your guide has been reset.')
  }

  function showTextMode() {
    setMode('text')
    window.scrollTo(0, 0)
  }

  function showPreviewMode() {
    if (!metadata.category) {
      setMessage('Choose a topic before previewing your guide.')
      return
    }
    setMode('preview')
    window.scrollTo(0, 0)
  }

  return (
    <section className="guide-editor" aria-label="Write and preview your guide">
      <GuideEditorToolbar
        mode={mode}
        canPreview={Boolean(metadata.category)}
        onTextMode={showTextMode}
        onPreviewMode={showPreviewMode}
        onDownloadMarkdown={() => void downloadGuideMarkdown()}
        onReset={resetGuide}
      />
      {mode === 'text' ? (
        <GuideTextEditor
          metadata={metadata}
          markdown={markdown}
          images={images}
          onMetadataChange={updateMetadata}
          onMarkdownChange={updateMarkdown}
          onImageFilesSelected={(files) => void updateImages(files)}
          onDownloadMarkdownImage={(image) => void downloadImageMarkdown(image)}
          onGuideFilesSelected={(files) => void importGuide(files)}
        />
      ) : (
        <div className="guide-preview-shell">
          <div
            className="guide-preview-frame"
            ref={previewFrame}
            dangerouslySetInnerHTML={{ __html: previewDocument }}
          />
        </div>
      )}
      <p className="guide-editor-message" aria-live="polite">
        {message}
      </p>
    </section>
  )
}
