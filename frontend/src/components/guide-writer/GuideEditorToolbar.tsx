import type { EditorMode } from './types'

interface Props {
  mode: EditorMode
  canPreview: boolean
  onTextMode: () => void
  onPreviewMode: () => void
  onDownloadMarkdown: () => void
  onReset: () => void
}

export default function GuideEditorToolbar({
  mode,
  canPreview,
  onTextMode,
  onPreviewMode,
  onDownloadMarkdown,
  onReset,
}: Props) {
  return (
    <div className="guide-editor-toolbar">
      <div className="guide-mode-switch" role="group" aria-label="Editor mode">
        <button
          className={
            mode === 'text'
              ? 'button button-primary'
              : 'button button-secondary'
          }
          type="button"
          aria-pressed={mode === 'text'}
          onClick={onTextMode}
        >
          Text
        </button>
        <button
          className={
            mode === 'preview'
              ? 'button button-primary'
              : 'button button-secondary'
          }
          type="button"
          aria-pressed={mode === 'preview'}
          disabled={!canPreview}
          title={canPreview ? undefined : 'Choose a topic before previewing.'}
          onClick={onPreviewMode}
        >
          Preview
        </button>
      </div>
      <div className="guide-editor-actions">
        <button
          className="button button-secondary"
          type="button"
          onClick={onDownloadMarkdown}
        >
          Download Markdown
        </button>
        <button
          className="button button-secondary"
          type="button"
          onClick={onReset}
        >
          Reset
        </button>
      </div>
    </div>
  )
}
