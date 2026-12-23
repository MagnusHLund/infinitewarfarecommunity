import GithubSlugger from 'github-slugger'
import { marked } from 'marked'
import type { GuideMetadata, LocalImage, TocHeading } from './types'

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character]
  })
}

function rewriteLocalImages(html: string, images: LocalImage[]) {
  const imageUrls = new Map(images.map((image) => [image.name, image.url]))

  return html.replace(
    /(["'])((?:(?:\.\.\/)|\.\/)*images\/[^"']+)\1/g,
    (source, quote: string, path: string) => {
      let filename = path
      try {
        filename = decodeURIComponent(path)
      } catch {
        return source
      }

      filename = filename.split(/[?#]/, 1)[0].split('/').pop() ?? filename
      const localUrl = imageUrls.get(filename)
      return localUrl ? `${quote}${localUrl}${quote}` : source
    },
  )
}

function plainHeadingText(html: string) {
  return html
    .replace(/<[^>]*>/g, '')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
}

function buildArticle(markdown: string) {
  const headings: TocHeading[] = []
  const slugger = new GithubSlugger()
  let sectionNumber = 0
  let subsectionNumber = 0
  const renderer = new marked.Renderer()

  renderer.heading = function ({ tokens, depth }) {
    const content = this.parser.parseInline(tokens)
    const text = plainHeadingText(content)
    const slug = slugger.slug(text)
    if (depth === 2) {
      sectionNumber += 1
      subsectionNumber = 0
    } else if (depth === 3) {
      subsectionNumber += 1
    }

    if (depth <= 3) {
      headings.push({
        depth,
        text,
        slug,
        number:
          depth === 3
            ? subsectionNumber
            : depth === 2
              ? sectionNumber
              : undefined,
      })
    }

    return `<h${depth} id="${slug}">${content}</h${depth}>\n`
  }

  const html = marked.parse(markdown, {
    async: false,
    gfm: true,
    renderer,
  })

  return { headings, html }
}

export function createGuidePreviewDocument(
  metadata: GuideMetadata,
  markdown: string,
  images: LocalImage[],
  availableGuides: { id: string; title: string }[],
) {
  const { headings, html } = buildArticle(markdown)
  const previewHtml = rewriteLocalImages(html, images)
  const content = markdown.trim()
    ? previewHtml
    : '<p>Your formatted guide will appear here as you write.</p>'
  const title = escapeHtml(metadata.title.trim() || 'Your guide title')
  const description = escapeHtml(
    metadata.description.trim() ||
      'A short summary of what readers will learn in this guide.',
  )
  const author = escapeHtml(
    metadata.author.trim() || 'Your name or community handle',
  )
  const category = escapeHtml(metadata.category || 'Choose a topic')
  const publicationDate = new Date(
    `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`,
  )
  const publishedDate = publicationDate.toLocaleDateString('en', {
    dateStyle: 'long',
    timeZone: 'UTC',
  })
  const toc = `<nav class="table-of-contents" aria-label="On this page">
    <h2>On this page</h2>
    <ol>${headings
      .map(
        (
          heading,
        ) => `<li${heading.depth === 3 ? ' class="toc-nested"' : ''}${heading.number === undefined ? '' : ` value="${heading.number}"`}>
          <a href="#${escapeHtml(heading.slug)}">${escapeHtml(heading.text)}</a>
        </li>`,
      )
      .join('')}</ol>
  </nav>`
  const availableGuidesById = new Map(
    availableGuides.map((guide) => [guide.id, guide]),
  )
  const relatedGuides = [
    ...new Set(
      metadata.relatedArticles
        .split(/[,\n]/)
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ].flatMap((id) => {
    const guide = availableGuidesById.get(id)
    return guide
      ? [
          `<li><a class="related-guide-link" href="/guides/${escapeHtml(guide.id)}/"><span>${escapeHtml(guide.title)}</span><span class="related-guide-arrow" aria-hidden="true">→</span></a></li>`,
        ]
      : []
  })
  const relatedGuidesSection = relatedGuides.length
    ? `<section class="related-guides" aria-labelledby="related-guides-title">
        <h2 id="related-guides-title">Related guides</h2>
        <ul>${relatedGuides.join('')}</ul>
      </section>`
    : ''

  return `<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
      </head>
      <body>
        <main>
          <article class="article-page">
            <nav class="breadcrumbs" aria-label="Breadcrumb">
              <ol>
                <li><a href="/">Home</a></li>
                <li><a href="/guides/">Guides</a></li>
                <li><span aria-current="page">${title}</span></li>
              </ol>
            </nav>
            <header class="article-header">
              <p class="eyebrow">${category}</p>
              <h1>${title}</h1>
              <p class="article-summary">${description}</p>
              <div class="article-byline">
                <span>By ${author}</span>
                <span aria-hidden="true">|</span>
                <time datetime="${publicationDate.toISOString()}">Published ${publishedDate}</time>
              </div>
            </header>
            <div class="article-layout">
              ${toc}
              <div class="prose">${content}</div>
            </div>
            ${relatedGuidesSection}
            <footer class="article-footer">
              <p>Need a teammate or a hand with another step? Ask the community.</p>
              <a class="button button-primary" href="https://discord.gg/FycARMT2YR?referrer=infinitewarfarecommunity.com">Join the Discord</a>
            </footer>
          </article>
        </main>
        <script>
          const sections = document.querySelectorAll('.prose h2, .prose h3');
          if (!sections.length) return;

          const links = document.querySelectorAll('.table-of-contents a');
          if (!links.length) return;

          function updateActiveSection() {
            const article = document.querySelector('.article-page');
            if (!article) return;

            const articleTop = article.getBoundingClientRect().top + window.scrollY;
            const articleBottom = articleTop + article.offsetHeight;
            const marker = window.scrollY + window.innerHeight * 0.35;

            let current = null;
            for (const heading of sections) {
              const top = heading.getBoundingClientRect().top + window.scrollY;
              if (top <= marker) current = heading;
            }

            for (const link of links) {
              const target = link.getAttribute('href');
              if (!target || !current) continue;
              const heading = document.getElementById(target.slice(1));
              if (heading === current) link.classList.add('is-active');
              else link.classList.remove('is-active');
            }
          }

          updateActiveSection();
          window.addEventListener('scroll', updateActiveSection, { passive: true });
          window.addEventListener('resize', updateActiveSection, { passive: true });
        </script>
      </body>
    </html>`
}
