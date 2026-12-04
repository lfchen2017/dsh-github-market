# dsh-github-market

English | [中文](README.zh.md)

A **plugin marketplace inside [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)**:
adds a **Marketplace** tab to the Web **Plugins** page that lists repositories
tagged with the GitHub topic [`dsh-plugin`](https://github.com/topics/dsh-plugin),
and installs one through DSH's own install flow.

![The Marketplace tab in the DSH Plugins page: the Installed and Marketplace tabs, a search field, the dsh-name filter, a sort menu, and plugin cards offering Install and GitHub actions](docs/marketplace.png)

## What it does

- **Browse** the topic: one card per repository with description, stars,
  language, last update, topic tags, and a GitHub link.
- **Search** server-side through the GitHub search API (debounced ~300 ms).
- **Sort** by most stars or recently updated, with **Load more** paging.
- **Filter** to repositories whose name mentions `dsh`; off by default, so the
  whole topic is listed unless you opt in.
- **Install** with the Plugins page's own install dialog. The card passes the
  repository as a Git spec (`github:<owner>/<repository>`), and DSH runs pnpm,
  bundle validation, activation, and the usual failure/cancel handling.

## Install

Requires DeepSeek Harness with the Web GUI (tested on `0.2.2-rc.5`) and the
package manager DSH uses for plugins.

**From the Web UI**

1. Open **Plugins** in the sidebar.
2. **Add plugin** → paste `github:lfchen2017/dsh-github-market` → **Install**.

**From the CLI**

```bash
dsh plugin add github:lfchen2017/dsh-github-market
```

The bundle activates on install (a profile with HMR picks it up immediately;
otherwise restart). Open **Plugins** and select the **Marketplace** tab.

## Configuration

The row reads optional fields from your profile's `cordis.patch.yml`; every
value has a default, so nothing is required:

| Field | Default | Meaning |
|---|---|---|
| `topic` | `dsh-plugin` | GitHub topic to list; letters, digits, `.`, `_`, and `-` only. |
| `perPage` | `20` | Repositories per request, 5–50. |
| `cacheTtlMs` | `600000` | How long one query's answer is reused, 30 s–24 h. |
| `timeoutMs` | `15000` | Deadline for one upstream request, 2–60 s. |
| `maxPage` | `50` | Last page the route answers, 1–100. |
| `token` | empty | Optional GitHub token, sent as a bearer credential for higher rate limits. Keep it in the profile, never in the page. |

```yaml
- id: github-market
  name: dsh-github-market
  config:
    topic: dsh-plugin
    perPage: 30
    token: ghp_…
```

## How the data path works

1. The tab asks this bundle's Host route:
   `GET /api/gh-plugin-market/index.json?q=&sort=&scope=&page=`.
2. The Host half asks the GitHub search API. It tries a direct request first,
   then the Host's `web.fetch` service when the process has its own egress, and
   caches each query for ten minutes.
3. If both reads fail, it answers from the snapshot bundled with the package,
   and the tab labels the listing with the snapshot date and the failure reason.

The GitHub token and all upstream traffic stay on the Host; the page only
receives normalized repository fields.

## Limitations

- Installing reads `package.json` at the repository **root**; a plugin inside a
  monorepo subdirectory must be installed with its own spec.
- The repository must declare a DSH bundle (`dsh.bundle.patch`); otherwise DSH's
  install dialog reports the usual not-a-bundle failure.
- Repositories are third-party code. The tab shows no verification badge and
  installs only after the explicit dialog confirmation.
- Unauthenticated GitHub search is rate limited; the cache and the bundled
  snapshot soften that, and a token raises the limit.
- The snapshot is a point-in-time list (see `snapshot.json`), never merged with
  live results. GitHub search answers at most 1,000 results, so the count reads
  "loaded / total" and paging stops at that ceiling with a note.
- The tab label uses the UI language active when the page loads; the tab's own
  copy still follows language switches live.

## Uninstall

Switch the bundle off in **Plugins** to remove the tab and its route, or remove
the package:

```bash
dsh plugin remove dsh-github-market
```

## Development

No dependencies and no build step: the package is plain ESM plus a browser
bundle. Run the repository checks with Node 20+:

```bash
npm run check
```

That validates the manifest, the patch, the locale resources and their detail
documents, the snapshot, the artwork, and that both client dictionaries define
the same keys.

Refresh the offline snapshot from a saved GitHub search response:

```bash
node tools/make-snapshot.mjs <saved-response.txt> snapshot.json stars
```

The input is the saved body of
`https://api.github.com/search/repositories?q=topic:dsh-plugin+dsh+in:name&sort=stars&order=desc`.

## Publishing this repository

The package is installed from Git, not from npm (`private` is set on purpose).
This repository is published at
[lfchen2017/dsh-github-market](https://github.com/lfchen2017/dsh-github-market);
give it the topics **dsh-plugin**, **deepseek-harness**, **dsh**, and
**marketplace** — the `dsh-plugin` topic is what makes the repository appear in
this and other DSH marketplaces.

Step-by-step commands are in [docs/PUBLISH.md](docs/PUBLISH.md).

## License

[MIT](LICENSE)