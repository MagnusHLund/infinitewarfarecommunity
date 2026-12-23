import type { GuideMetadata, LocalImage } from './types'

const maxTagCount = 5

export function readImage(file: File) {
  return new Promise<LocalImage>((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') {
        resolve({ name: file.name, url: reader.result })
      } else {
        reject(new Error(`Could not read ${file.name} as an image.`))
      }
    })
    reader.addEventListener('error', () => {
      reject(reader.error ?? new Error(`Could not read ${file.name}.`))
    })
    reader.readAsDataURL(file)
  })
}

export function imageMarkdown(image: LocalImage) {
  const path = encodeURIComponent(image.name).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  )
  return `![Description of image](./images/${path})`
}

function splitList(value: string) {
  return [
    ...new Set(
      value
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ]
}

function yamlString(value: string) {
  return JSON.stringify(value)
}

function yamlList(key: string, values: string[]) {
  return values.length
    ? `${key}:\n${values.map((value) => `  - ${yamlString(value)}`).join('\n')}`
    : `${key}: []`
}

export function formatGuideMarkdown(metadata: GuideMetadata, markdown: string) {
  return [
    '---',
    `title: ${yamlString(metadata.title)}`,
    `description: ${yamlString(metadata.description)}`,
    `category: ${yamlString(metadata.category)}`,
    `author: ${yamlString(metadata.author)}`,
    `authorType: '${metadata.authorType}'`,
    `pubDate: ${new Date().toISOString().slice(0, 10)}`,
    yamlList('tags', splitList(metadata.tags).slice(0, maxTagCount)),
    yamlList('relatedArticles', splitList(metadata.relatedArticles)),
    '---',
    '',
    markdown,
  ].join('\n')
}

export function downloadMarkdown(
  content: string,
  filename: string = 'guide.md',
): void {
  const blob = new Blob([content], {
    type: 'text/markdown;charset=utf-8',
  })

  const url = URL.createObjectURL(blob)

  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename

  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)

  URL.revokeObjectURL(url)
}
