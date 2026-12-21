# Newsroos: an automatic trending-news site

Every morning an n8n workflow finds what is trending on Google News, has Claude research and write a post about each story, and commits the posts to this GitHub repo. Netlify redeploys on each commit, so new posts go live on their own.

## Files

| Path | What it is |
|---|---|
| `site/index.html` | The blog, and the template for story pages |
| `build.mjs` | Netlify build step: writes `site/story/<slug>/` pages, `sitemap.xml` and `feed.xml` from `posts.json` |
| `site/posts.json` | The posts. The workflow rewrites this file |
| `netlify.toml` | Tells Netlify to publish the `site` folder |
| `n8n/trending-blog-workflow.json` | Import this into n8n |

## Setup (about 15 minutes)

1. **GitHub**: create a repo and push these files to its `main` branch.
2. **Netlify**: Add new site → Import from Git → pick the repo. The build command and publish folder come from `netlify.toml`.
3. **n8n**: Workflows → Import from file → `n8n/trending-blog-workflow.json`.
4. The **Config** node is already set to `dabaclovis/amazon-n8n-store` on `main`. Optionally set `niche` (empty = top headlines), `country`, `postsPerRun`.
5. **GitHub credential**: a fine-grained personal access token with *Contents: Read and write* on the repo. Select it in **Get posts.json** and **Commit to GitHub**.
6. **Anthropic credential**: in **Claude writes the post**, create a *Header Auth* credential with name `x-api-key` and your Anthropic API key as the value.
7. Click **Test workflow**. Check the repo for a new commit and the Netlify site for the posts, then switch the workflow to **Active**.

## Flow

Schedule (8am daily) → Config → Get posts.json from GitHub → Google News RSS → Pick new stories (skips ones already posted) → Claude researches with web search and writes the post → Format post → Merge into posts.json → Commit to GitHub → Netlify deploys.

## Notes

- Web search must be enabled for your Anthropic organization (Console → Settings). If it is off, remove the `tools: [...]` line from the request body in **Claude writes the post**; Claude will then write from the headline only.
- The two sample posts are dropped automatically on the first real run.
- Change the blog name in `site/index.html` (`BLOG_NAME`) and the `<title>`.
- The workflow keeps the newest 60 posts (`maxPostsKept` in Config).
