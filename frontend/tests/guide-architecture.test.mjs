import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const frontendRoot = fileURLToPath(new URL('../', import.meta.url));
const articlesRoot = path.join(frontendRoot, 'src/content/articles');
const distRoot = path.join(frontendRoot, 'dist');

async function findMarkdownFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return findMarkdownFiles(entryPath);
      return entry.name.endsWith('.md') ? [entryPath] : [];
    }),
  );
  return files.flat();
}

function parseFrontmatter(source, filePath) {
  const match = source.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, `${filePath} must begin with YAML frontmatter`);

  const yaml = match[1];
  const value = (key) => {
    const line = yaml.match(new RegExp(`^${key}:\\s*(.*?)\\s*$`, 'm'))?.[1];
    if (line === undefined) return undefined;
    if (line.startsWith("'") && line.endsWith("'")) {
      return line.slice(1, -1).replaceAll("''", "'");
    }
    if (line.startsWith('"') && line.endsWith('"')) {
      try {
        return JSON.parse(line);
      } catch {
        return line.slice(1, -1);
      }
    }
    return line;
  };

  return { yaml, value, body: source.slice(match[0].length) };
}

function decodeHtml(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

const files = await findMarkdownFiles(articlesRoot);
const guides = await Promise.all(
  files.map(async (filePath) => {
    const source = await readFile(filePath, 'utf8');
    const frontmatter = parseFrontmatter(source, filePath);
    const relativePath = path.relative(articlesRoot, filePath);
    const slug = relativePath.slice(0, -'.md'.length).split(path.sep).join('/');
    return {
      filePath,
      slug,
      source,
      ...frontmatter,
    };
  }),
);
const publishedGuides = guides;
const guideIndex = await readFile(path.join(distRoot, 'guides/index.html'), 'utf8');
const sitemapFiles = (await readdir(distRoot)).filter((file) => /^sitemap-.*\.xml$/.test(file));
const sitemap = (await Promise.all(
  sitemapFiles.map((file) => readFile(path.join(distRoot, file), 'utf8')),
)).join('\n');

test('the guide collection has at least one published entry', () => {
  assert.ok(publishedGuides.length > 0, 'Add a published guide under src/content/articles/');
});

test('each published guide has a valid URL slug and a generated route', async (t) => {
  for (const guide of publishedGuides) {
    await t.test(guide.slug, async () => {
      assert.match(
        guide.slug,
        /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/,
        'Use lowercase words and hyphens in guide filenames',
      );
      const routePath = path.join(distRoot, 'guides', ...guide.slug.split('/'), 'index.html');
      assert.ok(await exists(routePath), `Expected a built route for ${guide.filePath}`);
      assert.ok(
        guideIndex.includes(`href="/guides/${guide.slug}/"`),
        `Expected ${guide.slug} to appear in the guides directory`,
      );
    });
  }
});

test('the guide landing page is indexed and the writer tool is not', async () => {
  const writePage = await readFile(path.join(distRoot, 'write/index.html'), 'utf8');
  const writerPage = await readFile(
    path.join(distRoot, 'write/preview/index.html'),
    'utf8',
  );
  const submissionTemplate = await readFile(
    path.resolve(frontendRoot, '../.github/ISSUE_TEMPLATE/article-submission.yml'),
    'utf8',
  );
  const updateTemplate = await readFile(
    path.resolve(frontendRoot, '../.github/ISSUE_TEMPLATE/guide-update.yml'),
    'utf8',
  );
  assert.match(writePage, /<meta name="robots" content="index, follow/);
  assert.ok(sitemap.includes('https://infinitewarfarecommunity.com/write/'));
  assert.ok(writePage.includes('href="/write/preview/"'));
  assert.match(writerPage, /<meta name="robots" content="noindex, follow">/);
  assert.equal(sitemap.includes('https://infinitewarfarecommunity.com/write/preview/'), false);
  assert.match(writerPage, />Text</);
  assert.match(writerPage, />Preview</);
  assert.doesNotMatch(writePage, /dillinger\.io/);
  const submissionFields = [
    ...submissionTemplate.matchAll(/^\s+- type: ([\w-]+)$/gm),
  ].map((match) => match[1]);
  assert.deepEqual(submissionFields, ['file', 'checkboxes']);
  assert.match(submissionTemplate, /^title: '\[Guide submission\]: '/m);
  assert.match(submissionTemplate, /Use the guide title for the GitHub issue title above/);
  assert.match(submissionTemplate, /Publishing permission/);
  assert.match(submissionTemplate, /required: true/);
  assert.doesNotMatch(submissionTemplate, /dillinger\.io/);
  assert.ok(
    writePage.includes(
      'https://github.com/MagnusHLund/infinitewarfarecommunity/tree/main/frontend/src/content/articles/',
    ),
  );
  assert.ok(writePage.includes('template=guide-update.yml'));
  assert.match(writePage, /Import guide/);
  const updateFields = [
    ...updateTemplate.matchAll(/^\s+- type: ([\w-]+)$/gm),
  ].map((match) => match[1]);
  assert.deepEqual(updateFields, ['input', 'file', 'checkboxes']);
  assert.match(updateTemplate, /^title: '\[Guide update\]: '/m);
  assert.match(updateTemplate, /Link to the existing guide/);
  assert.match(updateTemplate, /Complete updated guide Markdown/);
  assert.match(updateTemplate, /Publishing permission/);
  assert.match(updateTemplate, /required: true/);
});

test('published guide pages include canonical and article SEO metadata', async (t) => {
  for (const guide of publishedGuides) {
    await t.test(guide.slug, async () => {
      const pagePath = path.join(distRoot, 'guides', ...guide.slug.split('/'), 'index.html');
      const html = await readFile(pagePath, 'utf8');
      const title = guide.value('title');
      const description = guide.value('description');
      assert.ok(title.length >= 12 && title.length <= 70, 'Guide titles must be 12-70 characters');
      assert.ok(
        description.length >= 50 && description.length <= 160,
        'Guide descriptions must be 50-160 characters',
      );
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/);
      const descriptionMeta = html.match(/<meta name="description" content="([^"]*)"/);
      const jsonLd = html.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      );

      assert.ok(canonical, 'The article page must have a canonical URL');
      assert.equal(
        new URL(canonical[1]).pathname,
        `/guides/${guide.slug}/`,
        'The canonical URL must match the guide route',
      );
      assert.ok(descriptionMeta, 'The article page must have a meta description');
      assert.equal(decodeHtml(descriptionMeta[1]), description);
      assert.ok(jsonLd, 'The article page must include JSON-LD structured data');

      const graph = JSON.parse(jsonLd[1])['@graph'];
      const article = graph.find((item) => item['@type'] === 'BlogPosting');
      assert.ok(article, 'The JSON-LD graph must contain BlogPosting data');
      assert.equal(article.headline, title);
      assert.equal(article.description, description);
      assert.equal(article.mainEntityOfPage, canonical[1]);
      assert.equal(article.author.name, guide.value('author'));
      assert.equal(article.author['@type'], guide.value('authorType') ?? 'Person');
      assert.equal(article.articleSection, guide.value('category'));
      assert.ok(article.datePublished, 'The article must expose a publication date');
      assert.ok(article.dateModified, 'The article must expose a modification date');
      assert.ok(sitemap.includes(canonical[1]), 'The canonical URL must appear in the sitemap');
    });
  }
});

test('guide cover images are processed and use their alt text', async (t) => {
  for (const guide of publishedGuides) {
    const cover = guide.value('image');
    if (!cover) continue;

    await t.test(`${guide.slug}: cover`, async () => {
      const alt = guide.value('imageAlt');
      assert.ok(alt, 'Cover images need imageAlt text');
      const assetPath = path.resolve(path.dirname(guide.filePath), cover);
      assert.ok(await exists(assetPath), `Cover image file does not exist: ${assetPath}`);

      const pagePath = path.join(distRoot, 'guides', ...guide.slug.split('/'), 'index.html');
      const html = await readFile(pagePath, 'utf8');
      const imageTag = html.match(
        new RegExp(`<img\\b(?=[^>]*\\bclass="article-cover")(?=[^>]*\\balt="${escapeRegExp(alt)}")[^>]*>`),
      );
      assert.ok(imageTag, 'The cover must render with its descriptive alt text');
      assert.match(imageTag[0], /src="\/_astro\//, 'Cover images should be optimized');
      assert.match(imageTag[0], /\bwidth="\d+"/);
      assert.match(imageTag[0], /\bheight="\d+"/);
    });
  }
});

test('local Markdown images exist and are emitted as optimized images', async (t) => {
  for (const guide of publishedGuides) {
    const bodyWithoutCodeBlocks = guide.body.replace(/```[\s\S]*?```/g, '');
    const markdownImages = [...bodyWithoutCodeBlocks.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)];
    for (const [, alt, rawSource] of markdownImages) {
      if (/^(?:https?:|data:)/.test(rawSource)) continue;

      await t.test(`${guide.slug}: ${rawSource}`, async () => {
        assert.ok(alt.trim(), 'Guide images must have descriptive alternative text');
        const source = rawSource.split(/\s+/, 1)[0];
        assert.ok(
          source.startsWith('./') || source.startsWith('../'),
          'Use a relative path to a local src/ image so Astro can optimize it',
        );
        const assetPath = path.resolve(path.dirname(guide.filePath), source);
        assert.ok(await exists(assetPath), `Image file does not exist: ${assetPath}`);

        const pagePath = path.join(distRoot, 'guides', ...guide.slug.split('/'), 'index.html');
        const html = await readFile(pagePath, 'utf8');
        const imageTag = html.match(
          new RegExp(`<img\\b(?=[^>]*\\balt="${escapeRegExp(alt)}")[^>]*>`),
        );
        assert.ok(imageTag, `Expected the image with alt text "${alt}" in the built page`);
        assert.match(imageTag[0], /src="\/_astro\//, 'Local Markdown images should be optimized');
        assert.match(imageTag[0], /\bwidth="\d+"/, 'Optimized images need a width');
        assert.match(imageTag[0], /\bheight="\d+"/, 'Optimized images need a height');
      });
    }
  }
});
