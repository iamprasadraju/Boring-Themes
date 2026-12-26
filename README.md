<div align="center">
  <img src="./public/favicon.svg" width="64" height="64" alt="Boring Themes logo" />

  <h1>Boring Themes</h1>

  <p>Build your own theme and use it across your favourite editors. <strong>Helix</strong>, <strong>Zed</strong>, and <strong>Vim</strong>.</p>

  <p>
    <a href="https://github.com/iamprasadraju/Boring-Themes/actions/workflows/deploy.yml">
      <img src="https://github.com/iamprasadraju/Boring-Themes/actions/workflows/deploy.yml/badge.svg" alt="Build &amp; Deploy" />
    </a>
    <a href="https://iamprasadraju.github.io/Boring-Themes/">
      <img src="https://img.shields.io/github/deployments/iamprasadraju/Boring-Themes/github-pages?label=deployment&amp;logo=github" alt="GitHub Pages Deployment" />
    </a>
    <img src="https://img.shields.io/badge/React-18-141414?logo=react&amp;logoColor=61dafb" alt="React 18" />
    <img src="https://img.shields.io/badge/TypeScript-5.7-141414?logo=typescript&amp;logoColor=3178c6" alt="TypeScript 5.7" />
    <img src="https://img.shields.io/badge/Vite-6-141414?logo=vite&amp;logoColor=646cff" alt="Vite 6" />
  </p>
</div>

---

## Features

- **Live Multi-Editor Previews**: Switch between **Zed**, **Helix**, **Vim**, **Split 3-up**, and raw **Output** views directly from the top bar.
- **Unified Token System**: Edit shared `Interface` and `Syntax` tokens once, or apply isolated per-editor overrides via the scope menu.
- **Token Inspector**: Toggle inspect mode to highlight preview elements with a minimal dotted outline and jump directly to their token.
- **Sample & Overlay Controls**: Preview with **Rust**, **TypeScript**, **Python**, and **Markdown** samples alongside **Popups**, **Diagnostics**, and **Whitespace** toggles.
- **Built-In Presets & Library**: Start from Graphite, Paper, Oxblood, Moss, or Blueprint and save custom variants locally.
- **Import, Export & Share**:
  - Export **Helix** (`.toml`), **Zed** (`.json` Theme Family v0.2.0, single or paired light/dark), **Vim** (`.vim` truecolor + xterm-256 fallback), or a full `.zip` bundle with a `README.md`.
  - Import themes from a URL, file, or pasted code.
  - Share themes via compressed `#t=...` URL hashes.
- **Built-In Install Guide**: Open **How to install themes?** (`?page=install`) from the navbar for copy-ready install steps for each editor.
- **Dark & Light Shell**: Neutral dark grey-black and light workspace shells with undo/redo and keyboard shortcuts.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `1` / `2` / `3` / `4` / `5` | Switch preview (`Helix`, `Zed`, `Vim`, `Split`, `Output`) |
| `⌘K` / `Ctrl+K` | Focus token search |
| `⌘S` / `Ctrl+S` | Save theme changes |
| `⌘Z` / `⇧⌘Z` (`Ctrl+Z` / `Ctrl+Shift+Z`) | Undo / Redo |

## Local Development

```bash
npm install
npm run dev      # Start Vite dev server
npm test         # Run Vitest unit tests
npm run build    # Type-check and build production bundle into dist/
npm run preview  # Preview the built dist/ bundle locally
```

## Installing Exported Themes

After exporting a theme with slug `<slug>` from the builder:

### Helix
Copy `<slug>.toml` to `~/.config/helix/themes/<slug>.toml` (Windows: `%AppData%\helix\themes\<slug>.toml`), then add to `~/.config/helix/config.toml`:

```toml
theme = "<slug>"
```

### Zed
Copy `<slug>.json` to `~/.config/zed/themes/<slug>.json` (Windows: `%AppData%\Zed\themes\<slug>.json`), then open the theme selector (`Cmd+K Cmd+T` / `Ctrl+K Ctrl+T`) and choose your theme.

### Vim
Copy `<slug>.vim` to `~/.vim/colors/<slug>.vim` (Windows: `~/vimfiles/colors/<slug>.vim`), then add to `~/.vimrc`:

```vim
set termguicolors
colorscheme <slug>
```

## Deployment

Pushes to `main` automatically run [.github/workflows/deploy.yml](.github/workflows/deploy.yml):

1. `npm ci`
2. `npm test`
3. `npm run build`
4. Upload `dist/` and deploy to **GitHub Pages**
