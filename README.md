# LifeTree KeepAlive Monitor

A lightweight availability monitor for the LifeTree backend, powered by GitHub Actions and a static GitHub Pages dashboard.

## What it does

- Runs a scheduled HTTP check every 10 minutes.
- Checks the public LifeTree backend endpoint: `https://lifetreets.onrender.com/`.
- Treats only HTTP 200 as a successful check.
- Keeps check history in GitHub Actions workflow runs.
- Shows recent runs, success/failure counts, success rate, and a daily HTTP 200 chart.
- Requires no database, server, API key, or repository secret.

## Project structure

```text
.github/workflows/keepalive.yml  Scheduled backend check
dashboard/index.html             Dashboard markup
dashboard/style.css              Dashboard styles
dashboard/app.js                 GitHub Actions API integration and chart
```

## Enable the dashboard

1. Open the repository **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main** and folder **/dashboard**.
4. Save and wait for GitHub Pages to publish the site.

The dashboard URL will be:

`https://tunez666.github.io/lifetree-keepalive/`

## Run a check manually

1. Open the **Actions** tab.
2. Select **LifeTree KeepAlive**.
3. Click **Run workflow**.

Scheduled checks run every 10 minutes. GitHub may delay scheduled workflow starts, so the interval is approximate rather than an uptime guarantee.

## How to read the dashboard

A successful workflow run means the endpoint returned HTTP 200. A failed run means the request failed or returned another HTTP status. Open a run from the history table to inspect its logs and exact response details.

The dashboard reads public workflow-run metadata from the GitHub REST API. It does not need a personal access token. The displayed totals and chart are based on the latest 100 runs currently loaded; use **Load more** to fetch older history. GitHub API rate limits may temporarily prevent refreshes.

## Limitations

This monitor can help keep a free Render service active, but it does not guarantee uninterrupted availability. Render can restart or suspend a service independently, and GitHub scheduled workflows are not real-time monitoring infrastructure.
