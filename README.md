# Newsroos: a trending-news site with human review

Every morning an n8n workflow finds what is trending on Google News and has Claude research and draft a post about each story. Drafts go to a **private** repo and the reviewer gets an email. Nothing reaches the public site until a person approves it. Approving commits the post to this repo, Netlify rebuilds, and the workflow checks the live site and emails the result.

## Files

| Path | What it is |
|---|---|
| `site/index.html` | The blog, and the template for story pages |
| `build.mjs` | Netlify build step: writes `site/story/<slug>/` pages, `sitemap.xml` and `feed.xml` from `posts.json` |
| `site/posts.json` | Published (approved) posts only. Only the editor workflow writes it |
| `netlify.toml` | Build command, publish folder and headers |
| `n8n/1-draft-stories.json` | Daily drafting workflow. Writes only to the private repo |
| `n8n/2-editor.json` | Review page, approve/reject, withdraw, live-site check. The only workflow that writes to this repo |

The private repo `newsroos-private` holds `drafts/<slug>.json` (one record per story: sources, claim evidence, image license, flags, reviewer, approval, corrections) and `ledger.json` (stories already drafted, and the withdrawn list). Git history there keeps every prior version.

## Setup

1. **Private repo**: create `newsroos-private` on GitHub, set to Private, with a README.
2. **GitHub credentials** (fine-grained tokens):
   - *Drafting*: Contents read on `amazon-n8n-store`, read and write on `newsroos-private`.
   - *Editor*: Contents read and write on both repos.
3. **n8n**: import both files from `n8n/`. Deactivate and delete the old *Trending news to blog post* workflow, which published without review.
4. **Editor workflow**: in **Config** set `adminKey` to a long random passphrase (never commit it). Add the editor GitHub credential to the four GitHub nodes and an SMTP credential to **Email result**. Activate it and copy the production URL of the webhook (`…/webhook/newsroos-editor`).
5. **Drafting workflow**: in **Config** paste that URL into `editorUrl`. Add the drafting GitHub credential, the Anthropic *Header Auth* credential (`x-api-key`) and the SMTP credential. Test it, then activate.

## How a story moves

1. **Draft** (8am): trending story → skip if already published, drafted or withdrawn → Claude researches and writes, or replies `SKIP` → sources and claim citations are taken from the API response → Wikimedia image only if its license is free for commercial use (CC0, CC BY, CC BY-SA, public domain), with credit → record saved privately → one email with review links.
2. **Review**: the link opens a page with the draft, automatic flags (fewer than two source sites, no citations, sensitive topic, image problems), sources, each claim with its evidence, and the image license. The reviewer enters their name and must confirm they checked the claims, headline and image before approving.
3. **Publish**: approve → post added to `site/posts.json` and record marked published (reviewer, time, version) → Netlify rebuilds and purges its CDN → after 2 minutes the workflow checks the story page, canonical and share tags, homepage data and RSS feed, and emails ✓ or ⚠.
4. **Withdraw**: open the editor URL with no parameters, enter the story link, reason and admin key → removed from the site, logged in the record's corrections and the ledger, blocked from being drafted or published again → live check and email.

## Editorial routine

- Check the review email and the contact inbox (appdeveloper25@yahoo.com) every day. Acknowledge complaints within 24 hours and investigate within 48. Withdraw first when a complaint alleges serious harm, then investigate.
- To correct a story: withdraw it, then publish a corrected version as a new draft, or edit `site/posts.json` by hand and add an entry to the record's `corrections` in the private repo.
- Retention of private records: agree a schedule with counsel, and stop deleting anything related to a dispute you expect.

## Notes

- Web search must be enabled for your Anthropic organization (Console → Settings).
- The site keeps the newest 60 posts (`maxPostsKept` in the editor Config).
- Review links contain a one-time random token stored only in the private record. Don't forward review emails.
