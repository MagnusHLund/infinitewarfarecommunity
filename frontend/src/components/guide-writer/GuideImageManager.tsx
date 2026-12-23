import { useRef, type ChangeEvent } from 'react'
import type { LocalImage } from './types'
import { imageMarkdown } from './guideWriterUtils'

interface Props {
  images: LocalImage[]
  onFilesSelected: (files: FileList | null) => void
  onDownloadMarkdown: (image: LocalImage) => void
  onDownloadMarkdownImage: (image: LocalImage) => void
}

export default function GuideImageManager({
  images,
  onFilesSelected,
  onDownloadMarkdown: onDownloadMarkdown,
  onDownloadMarkdownImage: onDownloadMarkdownImage,
}: Props) {
  const imageInput = useRef<HTMLInputElement>(null)

  function handleImageSelection(event: ChangeEvent<HTMLInputElement>) {
    onFilesSelected(event.currentTarget.files)
    event.currentTarget.value = ''
  }

  return (
    <>
      <button
        className="button button-secondary guide-image-picker"
        type="button"
        onClick={() => imageInput.current?.click()}
      >
        Add images
      </button>
      <input
        ref={imageInput}
        id="guide-images"
        className="guide-image-input"
        type="file"
        accept="image/*"
        multiple
        aria-hidden="true"
        tabIndex={-1}
        onChange={handleImageSelection}
      />
      <p className="guide-editor-help">
        Add multiple images at once or select more files later. Replace
        “Description of image” in each Markdown snippet with a brief description
        of what the image shows.
      </p>
      {images.length > 0 && (
        <section className="guide-image-previews" aria-label="Added images">
          {images.map((image) => (
            <article className="guide-image-preview" key={image.name}>
              <img src={image.url} alt={`Preview of ${image.name}`} />
              <div className="guide-image-preview-details">
                <strong>{image.name}</strong>
                <code>{imageMarkdown(image)}</code>
                <button
                  className="button button-secondary"
                  type="button"
                  aria-label={`Download Markdown for ${image.name}`}
                  onClick={() => onDownloadMarkdown(image)}
                >
                  Download Markdown
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  aria-label={`Download Markdown for ${image.name}`}
                  onClick={() => onDownloadMarkdownImage(image)}
                >
                  Download image Markdown
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </>
  )
}
