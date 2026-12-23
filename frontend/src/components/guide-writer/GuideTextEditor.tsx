import GuideImageManager from './GuideImageManager'
import GuideImportButton from './GuideImportButton'
import type { GuideMetadata, LocalImage } from './types'
import { guideCategories } from './types'

interface Props {
  metadata: GuideMetadata
  markdown: string
  images: LocalImage[]
  onMetadataChange: (field: keyof GuideMetadata, value: string) => void
  onMarkdownChange: (value: string) => void
  onImageFilesSelected: (files: FileList | null) => void
  onDownloadMarkdownImage: (image: LocalImage) => void
  onGuideFilesSelected: (files: FileList | null) => void
}

export default function GuideTextEditor({
  metadata,
  markdown,
  images,
  onMetadataChange,
  onMarkdownChange,
  onImageFilesSelected,
  onDownloadMarkdownImage,
  onGuideFilesSelected,
}: Props) {
  return (
    <div className="guide-editor-text">
      <div className="guide-metadata-grid">
        <label>
          Guide title
          <input
            type="text"
            required
            minLength={12}
            maxLength={70}
            value={metadata.title}
            onChange={(event) =>
              onMetadataChange('title', event.currentTarget.value)
            }
            placeholder="A clear title for the guide"
          />
        </label>
        <label>
          Topic
          <select
            required
            value={metadata.category}
            onChange={(event) =>
              onMetadataChange('category', event.currentTarget.value)
            }
          >
            <option value="" disabled>
              Select a topic
            </option>
            {guideCategories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
          {!metadata.category && (
            <span className="guide-field-help">
              Choose a topic to enable preview.
            </span>
          )}
        </label>
        <label>
          Summary
          <textarea
            rows={3}
            required
            minLength={50}
            maxLength={160}
            value={metadata.description}
            onChange={(event) =>
              onMetadataChange('description', event.currentTarget.value)
            }
            placeholder="In one or two sentences, explain what readers will learn."
          />
        </label>
        <label className="guide-byline-field">
          Byline
          <input
            className="guide-byline-input"
            type="text"
            required
            minLength={2}
            value={metadata.author}
            onChange={(event) =>
              onMetadataChange('author', event.currentTarget.value)
            }
            placeholder="Your name or community handle"
          />
        </label>
        <label>
          Tags
          <textarea
            rows={2}
            required
            value={metadata.tags}
            onChange={(event) =>
              onMetadataChange('tags', event.currentTarget.value)
            }
            placeholder="Zombies, community, co-op"
          />
          <span className="guide-field-help">
            Use up to 5 distinct, relevant tags. Extra tags are omitted when
            downloading.
          </span>
        </label>
        <label>
          Related guides (optional)
          <textarea
            rows={2}
            value={metadata.relatedArticles}
            onChange={(event) =>
              onMetadataChange('relatedArticles', event.currentTarget.value)
            }
            placeholder="why-join-our-discord-server"
          />
          <span className="guide-field-help">
            Enter published guide IDs, separated by commas or new lines.
          </span>
        </label>
      </div>
      <div className="guide-markdown-heading">
        <label className="guide-markdown-label" htmlFor="guide-markdown">
          Guide Markdown
        </label>
        <GuideImportButton onFilesSelected={onGuideFilesSelected} />
      </div>
      <div className="guide-markdown-help" id="guide-markdown-help">
        <p className="guide-field-help">
          HTML and CSS styling are supported in Markdown and appear in the
          preview.
        </p>
        <p className="guide-field-help">
          Import one .md file and any image files it references. Importing
          replaces the current guide after confirmation.
        </p>
      </div>
      <textarea
        id="guide-markdown"
        className="guide-markdown"
        required
        aria-describedby="guide-markdown-help"
        value={markdown}
        onChange={(event) => onMarkdownChange(event.currentTarget.value)}
        placeholder={
          'Start with a short introduction.\n\n## Before you start\n\nList any requirements or prerequisites.\n\n## Steps\n\n1. Explain the first step.\n2. Explain what to do next.'
        }
        spellCheck
      />
      <GuideImageManager
        images={images}
        onFilesSelected={onImageFilesSelected}
        onDownloadMarkdown={onDownloadMarkdownImage}
        onDownloadMarkdownImage={onDownloadMarkdownImage}
      />
      <p className="guide-editor-help">
        Your guide, details, and images are saved in this browser. Images are
        only used for preview, so attach them separately when submitting.
      </p>
    </div>
  )
}
