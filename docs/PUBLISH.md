# Publish this repository

Everything except the push is done: the working tree is a valid, installable
DSH package, and the README already names `lfchen2017/dsh-github-market`.

## 1. Create the empty GitHub repository

Web UI: create `lfchen2017/dsh-github-market`, public, **without** README,
license, or `.gitignore` — this directory already contains them.

Or with the GitHub CLI, if `gh` is installed and signed in:

```powershell
gh repo create lfchen2017/dsh-github-market --public --description "Plugin marketplace for DeepSeek Harness: browse GitHub topic dsh-plugin and install from the Plugins page"
```

## 2. Push the prepared commit

```powershell
cd D:\MyProgram\deepseekworkspace\dsh-github-market
git remote add origin https://github.com/lfchen2017/dsh-github-market.git
git push -u origin main
```

If the repository was created with `gh` in step 1, `git push -u origin main`
is all that remains. No new commit is needed — the initial one is prepared.

Check what ships: `git show --stat HEAD`.

## 3. Add the topics that make it discoverable

The `dsh-plugin` topic is what makes this repository show up in this very tab
and in other DSH marketplaces. Add all four:

```powershell
gh repo edit lfchen2017/dsh-github-market --add-topic dsh-plugin --add-topic deepseek-harness --add-topic dsh --add-topic marketplace
```

In the web UI: repository page → **About** (gear) → **Topics**.

## 4. Verify the published package

```powershell
# What a user runs:
dsh plugin add github:lfchen2017/dsh-github-market

# Repository checks (manifest, locales, snapshot, artwork, dictionaries):
npm run check
```

After installation, open **Plugins → Marketplace** in DSH and look for
`lfchen2017/dsh-github-market`; the default list shows the whole topic, so it
appears without enabling the `dsh` name filter. It is also listed in the
`Installed` tab as a bundle.

## 5. Cutting later versions

Move the `version` in `package.json`, refresh `snapshot.json` when you want a
newer offline fallback, run `npm run check`, then:

```powershell
git add -A
git commit -m "release 1.0.1"
git tag v1.0.1
git push
git push --tags
```

Installed-from-Git bundles are not covered by the Plugins **Update** control
(that path exists for registry and pinned-commit bundles), so users move to a
new commit by reinstalling:

```powershell
dsh plugin remove dsh-github-market
dsh plugin add github:lfchen2017/dsh-github-market
```