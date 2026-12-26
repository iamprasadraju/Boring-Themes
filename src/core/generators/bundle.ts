import { strToU8, zipSync } from 'fflate';
import { slugify, type CanonicalTheme } from '../schema';
import { generateHelixToml } from './helix';
import { generateVimColorscheme } from './vim';
import { generateZedJson } from './zed';

export function buildReadme(theme: CanonicalTheme, hasPaired: boolean): string {
  const slug = slugify(theme.name);
  return `# ${theme.name}

Generated with **boring-themes** — unified theme builder for Helix, Zed, and Vim.

- **Author:** ${theme.author || 'boring-themes'}
- **Appearance:** ${theme.appearance}${hasPaired ? ' (+ paired variant inside Zed Theme Family)' : ''}

## Install

### Helix
Copy \`helix/${slug}.toml\` to:
- macOS / Linux: \`~/.config/helix/themes/${slug}.toml\`
- Windows: \`%AppData%\\helix\\themes\\${slug}.toml\`

Enable in \`config.toml\`:
\`\`\`toml
theme = "${slug}"
\`\`\`

### Zed
Copy \`zed/${slug}.json\` to:
- macOS / Linux: \`~/.config/zed/themes/${slug}.json\`
- Windows: \`%AppData%\\Zed\\themes\\${slug}.json\`

Select **${theme.name}** in Zed's theme selector (\`Cmd+K Cmd+T\` / \`Ctrl+K Ctrl+T\`).

### Vim
Copy \`vim/${slug}.vim\` to:
- macOS / Linux: \`~/.vim/colors/${slug}.vim\`
- Windows: \`~/vimfiles/colors/${slug}.vim\`

Enable in \`~/.vimrc\`:
\`\`\`vim
set termguicolors
colorscheme ${slug}
\`\`\`
`;
}

export function createThemeBundleZip(
  theme: CanonicalTheme,
  paired?: CanonicalTheme | null,
): Uint8Array {
  const slug = slugify(theme.name);
  const files: Record<string, Uint8Array> = {
    [`${slug}/README.md`]: strToU8(buildReadme(theme, Boolean(paired))),
    [`${slug}/helix/${slug}.toml`]: strToU8(generateHelixToml(theme)),
    [`${slug}/zed/${slug}.json`]: strToU8(generateZedJson(theme, paired)),
    [`${slug}/vim/${slug}.vim`]: strToU8(generateVimColorscheme(theme)),
    [`${slug}/unified/${slug}.boring-theme.json`]: strToU8(
      JSON.stringify({ active: theme, paired: paired ?? null }, null, 2) + '\n',
    ),
  };
  return zipSync(files, { level: 6 });
}

export function triggerDownload(
  content: string | Uint8Array,
  filename: string,
  mimeType: string,
): void {
  const bytes =
    typeof content === 'string'
      ? new TextEncoder().encode(content)
      : new Uint8Array(content);
  const blob = new Blob([bytes.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
