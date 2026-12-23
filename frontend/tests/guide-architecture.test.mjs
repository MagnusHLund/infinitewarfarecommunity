import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendRoot = fileURLToPath(new URL('.', import.meta.url))
const articlesRoot = path.join(frontendRoot, 'src/content/articles')
const distRoot = path.join(frontendRoot, 'dist')
const templatesRoot = path.resolve(frontendRoot, '../.github/ISSUE_TEMPLATE')

function parseIssueFormFields(source) {
  const matches = [
    ...source.matchAll(
      /^  - type: ([\w-]+)\r?\n([\s\S]*?)(?=^  - type: |^$)/gm,
    ),
  ]

  return matches.map((match) => {
    const field = match[2]

    return {
      type: match[1],
      id: field.match(/^    id: (.+)$/m)?.[1],
      label: field.match(/^      label: (.+)$/m)?.[1],
      required: field.match(/^      required: (true|false)$/m)?.[1],
    }
  })
}

const submissionTemplate = await readFile(
  path.join(templatesRoot, 'article-submission.yml'),
  'utf8',
)
const updateTemplate = await readFile(
  path.join(templatesRoot, 'guide-update.yml'),
  'utf8',
)
const publishedGuides = guides

const submissionFields = parseIssueFormFields(submissionTemplate)

assert.deepEqual(submissionFields, [
  {
    type: 'upload',
    id: 'guide_markdown',
    label: 'Complete guide Markdown',
    required: 'true',
  },
  {
    type: 'upload',
    id: 'guide_images',
    label: 'Guide images',
    required: 'false',
  },
  {
    type: 'checkboxes',
    id: 'publishing',
    label: 'Publishing permission',
    required: undefined,
  },
])

assert.match(submissionTemplate, /^title: '\[Guide submission\]: '/m)
assert.match(
  submissionTemplate,
  /Use the guide title for the GitHub issue title above/,
)
assert.match(
  submissionTemplate,
  /Make sure the image filenames match the references in your Markdown/,
)
assert.doesNotMatch(submissionTemplate, /dillinger\.io/)

const updateFields = parseIssueFormFields(updateTemplate)

assert.deepEqual(updateFields, [
  {
    type: 'input',
    id: 'existing_guide',
    label: 'Link to the existing guide',
    required: 'true',
  },
  {
    type: 'upload',
    id: 'updated_guide_markdown',
    label: 'Complete updated guide Markdown',
    required: 'true',
  },
  {
    type: 'upload',
    id: 'guide_images',
    label: 'Guide images',
    required: 'false',
  },
  {
    type: 'checkboxes',
    id: 'publishing',
    label: 'Publishing permission',
    required: undefined,
  },
])

assert.match(updateTemplate, /^title: '\[Guide update\]: '/m)
assert.match(
  updateTemplate,
  /Make sure the image filenames match the references in your Markdown/,
)
