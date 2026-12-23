# Writing and publishing a guide

Anyone can write and submit a complete guide without editing website code. The goal is to send a finished, useful article that a player can follow, not just an idea or pitch.

## Submit a guide

1. Open the public [guide submission form](https://github.com/MagnusHLund/Infinite-Warfare-discord-server/issues/new?template=article-submission.yml).
2. Write the full article in Markdown. Include the context, prerequisites, and complete steps or explanation a reader needs. A short article is welcome if it fully answers one question.
3. Use the site's [guide writing page](https://infinitewarfarecommunity.com/write/) to learn about contributing, then open its [writing and preview tool](https://infinitewarfarecommunity.com/write/preview/). Switch between Markdown text and the production-style preview. Copying the guide includes its title, summary, topic, byline, and publication date in guide-template frontmatter. Use the guide title as the GitHub issue title, paste the complete copied guide into the Markdown field, and confirm the publishing permission checkbox. Attach any image files separately. GitHub displays the submitted Markdown in a code block so it is easy to review and copy.
4. Submit it for review. A maintainer may ask a question or suggest a small edit, then prepare accepted guides for the website.

The submission form requires a GitHub account.
Do not include private information. By submitting, you are asking for the material to be published on this website under your name or handle.

## Update an existing guide

1. Browse the [guide Markdown files on GitHub](https://github.com/MagnusHLund/infinitewarfarecommunity/tree/main/frontend/src/content/articles/), open the guide you want to update, and download its raw Markdown file. Download any local images it references if you want to preview them too.
2. Open the [writing and preview tool](https://infinitewarfarecommunity.com/write/preview/), select **Import guide**, and choose the downloaded `.md` file along with its referenced images. Importing replaces the current guide after confirmation.
3. Make and preview your changes, then copy the complete updated Markdown.
4. Open the [guide update form](https://github.com/MagnusHLund/Infinite-Warfare-discord-server/issues/new?template=guide-update.yml). Provide the existing guide's public URL, paste the complete updated Markdown, and confirm the publishing permission checkbox.

## Publish a reviewed guide

Each published guide is one Markdown file in src/content/articles/. Copy src/content/templates/article.md to a new file named with a short, lowercase URL slug, such as spaceland-power-switch.md.

Edit the text between the --- lines at the top:

- title: a specific, readable title. Keep it under 70 characters.
- description: a useful search summary between 50 and 160 characters.
- category: choose Maps, Easter eggs, Weapons, Bosses, Progression, Game help, or Community.
- author: the writer's name or community handle.
- authorType: use Person for an individual writer; use Organization for a community or group byline.
- pubDate: replace REPLACE-WITH-YYYY-MM-DD with the first publication date as YYYY-MM-DD.
- updated date: generated from the latest Git commit that changed the article file.
- tags: optional search terms readers might use.
- relatedArticles: optional article file IDs, without .md.
- image and imageAlt: optional cover image and descriptive alternative text. Ask a maintainer to add it if needed; Astro optimizes it during the build.

Every guide file under src/content/articles/ is included in site builds. The deployment workflow runs only for commits to main, so merging a reviewed guide to main publishes it.

Write a complete article underneath the front matter using ordinary text. Do not leave it as an idea, pitch, or partial outline. It should make sense to a reader who cannot ask you to finish the explanation. Use ## for section headings, 1. for steps that must stay in order, and - for unordered lists. Wrap code or commands in triple backticks to show them in a code block. Markdown images need descriptive alt text. Put image files in src/content/articles/images/ and link to each one with a relative path, such as ![The power switch beside the door](./images/power-switch.webp). Astro optimizes images linked this way when it builds the site.

## Add pictures

Use the [writing and preview tool](https://infinitewarfarecommunity.com/write/preview/) to preview local images while writing: select the files in the editor and reference them with paths such as `![The power switch](./images/power-switch.webp)`. The files are only used for the local preview. Attach the images to the GitHub submission, then replace local paths with the image URLs supplied by GitHub.

After review, a maintainer saves the pictures under src/content/articles/images/ and adds them to the article with descriptive alt text. A cover image can also be added to the article metadata so it appears at the top of the guide and in social previews.

## Add image lightboxes

Published guides and the writing preview support clickable images with a shared lightbox. Link to the full-size image and add `data-guide-lightbox` to the link. Add `data-lightbox-title`, `data-lightbox-caption`, and a shared `data-lightbox-group` to show heading and caption text and let readers move between related images. Images inside the link provide the lightbox's alt text; text-only links can provide `data-lightbox-alt`.

```html
<a
  href="/images/power-switch.jpg"
  data-guide-lightbox
  data-lightbox-group="power-switches"
  data-lightbox-title="Power Switches"
  data-lightbox-caption="Spawn power switch, beside the M1 wall-buy."
>
  <img src="/images/power-switch.jpg" alt="Power switch beside the M1 wall-buy">
</a>
```

Images with the same group value share previous/next navigation. If the group is omitted, all lightbox images in that guide belong to the same group.

The content schema checks required fields, date formats, category names, description length, and image details during the site build. A failed build points to the file and field that needs attention.

## SEO and editorial checklist

- Answer one real player question with original, specific information.
- Keep the title, summary, and article focused on the same question.
- Start with a brief answer or overview before background.
- Use headings in a logical order and link to relevant guides.
- Explain whether instructions differ for solo and co-op play when relevant.
- Credit sources and get permission before using someone else's images or text.
- Add an update date only after making a meaningful content change.
- Do not add keywords that are not useful to a reader.
