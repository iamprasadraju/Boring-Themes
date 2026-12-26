import { deriveDimAnsi, toHex8, withAlpha } from '../color';
import { resolveToken, type CanonicalTheme, type TokenValue } from '../schema';

interface ZedHighlightStyle {
  color: string;
  background_color: string | null;
  font_style: 'normal' | 'italic' | 'oblique' | null;
  font_weight: number | null;
}

function toZedSyntax(val: TokenValue): ZedHighlightStyle {
  return {
    color: toHex8(val.color),
    background_color: val.bg ? toHex8(val.bg) : null,
    font_style: val.italic ? 'italic' : null,
    font_weight: val.bold ? 700 : null,
  };
}

function buildZedThemeEntry(theme: CanonicalTheme) {
  const t = (id: string) => resolveToken(theme, id, 'zed');
  const c = (id: string) => toHex8(t(id).color);
  const bg = (id: string) => toHex8(t(id).bg ?? t(id).color);

  const playerColors = [
    c('cursor.primary') !== bg('cursor.primary') ? bg('cursor.primary') : c('fg.accent'),
    bg('mode.insert'),
    bg('mode.select'),
    c('status.warning'),
    c('status.info'),
    c('status.error'),
    c('syntax.constructor'),
    c('syntax.number'),
  ];

  const players = playerColors.map((hex, i) => ({
    cursor: hex,
    background: hex,
    selection: i === 0 ? c('bg.selection') : toHex8(withAlpha(hex, 0.24)),
  }));

  const ansiNames = [
    'black',
    'red',
    'green',
    'yellow',
    'blue',
    'magenta',
    'cyan',
    'white',
  ] as const;

  const terminalAnsi: Record<string, string> = {};
  for (const name of ansiNames) {
    const base = c(`ansi.${name}`);
    const bright = c(`ansi.bright_${name}`);
    terminalAnsi[`terminal.ansi.${name}`] = base;
    terminalAnsi[`terminal.ansi.bright_${name}`] = bright;
    terminalAnsi[`terminal.ansi.dim_${name}`] = toHex8(deriveDimAnsi(base, theme.appearance));
  }

  return {
    name: theme.name,
    appearance: theme.appearance,
    style: {
      border: c('border.default'),
      'border.variant': c('border.muted'),
      'border.focused': c('border.focused'),
      'border.selected': c('border.focused'),
      'border.transparent': '#00000000',
      'border.disabled': c('border.muted'),
      'elevated_surface.background': c('bg.elevated'),
      'surface.background': c('bg.surface'),
      background: c('bg.base'),
      'element.background': c('bg.elevated'),
      'element.hover': c('bg.hover'),
      'element.active': c('bg.active'),
      'element.selected': c('bg.selected'),
      'element.disabled': c('bg.surface'),
      'drop_target.background': c('bg.selection'),
      'ghost_element.background': '#00000000',
      'ghost_element.hover': c('bg.hover'),
      'ghost_element.active': c('bg.active'),
      'ghost_element.selected': c('bg.selected'),
      'ghost_element.disabled': '#00000000',
      text: c('fg.primary'),
      'text.muted': c('fg.secondary'),
      'text.placeholder': c('fg.muted'),
      'text.disabled': c('fg.muted'),
      'text.accent': c('fg.accent'),
      icon: c('fg.primary'),
      'icon.muted': c('fg.secondary'),
      'icon.disabled': c('fg.muted'),
      'icon.placeholder': c('fg.muted'),
      'icon.accent': c('fg.accent'),
      'status_bar.background': c('bg.surface'),
      'title_bar.background': c('bg.surface'),
      'title_bar.inactive_background': c('bg.chromeDeep'),
      'toolbar.background': c('bg.surface'),
      'tab_bar.background': c('bg.surface'),
      'tab.inactive_background': c('bg.chromeDeep'),
      'tab.active_background': c('bg.active'),
      'search.match_background': toHex8(t('search.match').bg ?? withAlpha(t('search.match').color, 0.25)),
      'search.active_match_background': toHex8(
        t('search.current').bg ?? withAlpha(t('search.current').color, 0.4),
      ),
      'panel.background': c('bg.surface'),
      'panel.focused_border': c('border.focused'),
      'pane.focused_border': c('border.focused'),
      'pane_group.border': c('border.default'),
      'scrollbar.thumb.background': c('scrollbar.thumb'),
      'scrollbar.thumb.hover_background': c('fg.muted'),
      'scrollbar.thumb.border': '#00000000',
      'scrollbar.track.background': c('scrollbar.track'),
      'scrollbar.track.border': c('border.muted'),
      'editor.foreground': c('fg.primary'),
      'editor.background': c('bg.base'),
      'editor.gutter.background': c('bg.gutter'),
      'editor.subheader.background': c('bg.chromeDeep'),
      'editor.active_line.background': c('bg.cursorLine'),
      'editor.highlighted_line.background': c('bg.cursorLine'),
      'editor.line_number': c('fg.lineNr'),
      'editor.active_line_number': c('fg.lineNrActive'),
      'editor.hover_line_number': c('fg.lineNrActive'),
      'editor.invisible': c('fg.muted'),
      'editor.wrap_guide': c('border.muted'),
      'editor.active_wrap_guide': c('border.activeGuide'),
      'editor.indent_guide': c('border.muted'),
      'editor.indent_guide_active': c('border.activeGuide'),
      'editor.document_highlight.read_background': toHex8(
        t('cursor.match').bg ?? withAlpha(t('cursor.match').color, 0.16),
      ),
      'editor.document_highlight.write_background': toHex8(
        t('cursor.match').bg ?? withAlpha(t('cursor.match').color, 0.22),
      ),
      'editor.document_highlight.bracket_background': toHex8(
        t('cursor.match').bg ?? withAlpha(t('cursor.match').color, 0.2),
      ),
      'terminal.background': c('bg.chromeDeep'),
      'terminal.foreground': c('fg.primary'),
      'terminal.bright_foreground': c('ansi.bright_white'),
      'terminal.dim_foreground': c('fg.muted'),
      ...terminalAnsi,
      'link_text.hover': c('fg.accent'),
      conflict: c('diff.conflict'),
      'conflict.background': toHex8(withAlpha(t('diff.conflict').color, 0.16)),
      'conflict.border': c('diff.conflict'),
      created: c('diff.added'),
      'created.background': toHex8(withAlpha(t('diff.added').color, 0.16)),
      'created.border': c('diff.added'),
      deleted: c('diff.deleted'),
      'deleted.background': toHex8(withAlpha(t('diff.deleted').color, 0.16)),
      'deleted.border': c('diff.deleted'),
      error: c('status.error'),
      'error.background': toHex8(withAlpha(t('status.error').color, 0.16)),
      'error.border': c('status.error'),
      hidden: c('status.unnecessary'),
      'hidden.background': c('bg.surface'),
      'hidden.border': c('border.muted'),
      hint: c('status.hint'),
      'hint.background': toHex8(withAlpha(t('status.hint').color, 0.16)),
      'hint.border': c('status.hint'),
      ignored: c('status.unnecessary'),
      'ignored.background': c('bg.surface'),
      'ignored.border': c('border.muted'),
      info: c('status.info'),
      'info.background': toHex8(withAlpha(t('status.info').color, 0.16)),
      'info.border': c('status.info'),
      modified: c('diff.modified'),
      'modified.background': toHex8(withAlpha(t('diff.modified').color, 0.16)),
      'modified.border': c('diff.modified'),
      predictive: c('virtual.inlayHint'),
      'predictive.background': c('bg.elevated'),
      'predictive.border': c('border.muted'),
      renamed: c('diff.modified'),
      'renamed.background': toHex8(withAlpha(t('diff.modified').color, 0.16)),
      'renamed.border': c('diff.modified'),
      success: c('status.success'),
      'success.background': toHex8(withAlpha(t('status.success').color, 0.16)),
      'success.border': c('status.success'),
      unreachable: c('status.deprecated'),
      'unreachable.background': c('bg.surface'),
      'unreachable.border': c('border.muted'),
      warning: c('status.warning'),
      'warning.background': toHex8(withAlpha(t('status.warning').color, 0.16)),
      'warning.border': c('status.warning'),
      players,
      syntax: {
        attribute: toZedSyntax(t('syntax.attribute')),
        boolean: toZedSyntax(t('syntax.boolean')),
        comment: toZedSyntax(t('syntax.comment')),
        'comment.doc': toZedSyntax(t('syntax.commentDoc')),
        constant: toZedSyntax(t('syntax.constant')),
        constructor: toZedSyntax(t('syntax.constructor')),
        embedded: toZedSyntax(t('syntax.special')),
        emphasis: toZedSyntax({ ...t('markup.italic'), italic: true }),
        'emphasis.strong': toZedSyntax({ ...t('markup.bold'), bold: true }),
        enum: toZedSyntax(t('syntax.constructor')),
        function: toZedSyntax(t('syntax.function')),
        hint: toZedSyntax(t('virtual.inlayHint')),
        keyword: toZedSyntax(t('syntax.keyword')),
        label: toZedSyntax(t('syntax.label')),
        link_text: toZedSyntax(t('markup.linkText')),
        link_uri: toZedSyntax(t('markup.linkUrl')),
        number: toZedSyntax(t('syntax.number')),
        operator: toZedSyntax(t('syntax.operator')),
        predictive: toZedSyntax(t('virtual.inlayHint')),
        preproc: toZedSyntax(t('syntax.keywordImport')),
        primary: toZedSyntax(t('syntax.namespace')),
        property: toZedSyntax(t('syntax.property')),
        punctuation: toZedSyntax(t('syntax.punctuation')),
        'punctuation.bracket': toZedSyntax(t('syntax.punctuation')),
        'punctuation.delimiter': toZedSyntax(t('syntax.punctuation')),
        'punctuation.list_marker': toZedSyntax(t('markup.list')),
        'punctuation.special': toZedSyntax(t('syntax.punctuationSpecial')),
        string: toZedSyntax(t('syntax.string')),
        'string.escape': toZedSyntax(t('syntax.stringEscape')),
        'string.regex': toZedSyntax(t('syntax.stringRegex')),
        'string.special': toZedSyntax(t('syntax.stringSpecial')),
        'string.special.symbol': toZedSyntax(t('syntax.stringSpecial')),
        symbol: toZedSyntax(t('syntax.special')),
        tag: toZedSyntax(t('syntax.tag')),
        'text.literal': toZedSyntax(t('markup.raw')),
        title: toZedSyntax(t('markup.heading')),
        type: toZedSyntax(t('syntax.type')),
        variable: toZedSyntax(t('syntax.variable')),
        'variable.special': toZedSyntax(t('syntax.variableBuiltin')),
        variant: toZedSyntax(t('syntax.constructor')),
      },
    },
  };
}

export function generateZedJson(
  theme: CanonicalTheme,
  paired?: CanonicalTheme | null,
): string {
  const familyThemes = [buildZedThemeEntry(theme)];
  if (paired) {
    familyThemes.push(buildZedThemeEntry(paired));
  }

  const family = {
    $schema: 'https://zed.dev/schema/themes/v0.2.0.json',
    name: theme.name,
    author: theme.author || 'boring-themes',
    themes: familyThemes,
  };

  return JSON.stringify(family, null, 2) + '\n';
}
