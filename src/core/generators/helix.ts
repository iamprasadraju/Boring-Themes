import { toHex6 } from '../color';
import { resolveToken, type CanonicalTheme, type TokenValue } from '../schema';

interface HelixStyleInput {
  fg?: string;
  bg?: string;
  modifiers?: string[];
  underlineColor?: string;
  underlineStyle?: 'line' | 'curl' | 'dashed' | 'dotted' | 'double_line';
}

function buildPaletteTracker(baseBg: string) {
  const hexToName = new Map<string, string>();
  const entries: Array<[string, string]> = [];

  function register(preferredName: string, color: string, compositeBg = baseBg): string {
    const hex = toHex6(color, compositeBg).toLowerCase();
    const existing = hexToName.get(hex);
    if (existing) return existing;

    let name = preferredName.replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_');
    let counter = 2;
    while (entries.some(([n]) => n === name)) {
      name = `${preferredName}_${counter++}`;
    }
    hexToName.set(hex, name);
    entries.push([name, hex]);
    return name;
  }

  return { register, entries };
}

function tokenModifiers(t: TokenValue, includeUnderline = false): {
  modifiers: string[];
  underlineStyle?: 'line' | 'curl' | 'dashed' | 'dotted' | 'double_line';
} {
  const modifiers: string[] = [];
  if (t.bold) modifiers.push('bold');
  if (t.dim) modifiers.push('dim');
  if (t.italic) modifiers.push('italic');
  if (t.strikethrough) modifiers.push('crossed_out');

  let underlineStyle: 'line' | 'curl' | 'dashed' | 'dotted' | 'double_line' | undefined;
  if (includeUnderline && t.underline && t.underline !== 'none') {
    underlineStyle = t.underline;
  }
  return { modifiers, underlineStyle };
}

function formatStyleLine(
  scope: string,
  style: HelixStyleInput,
): string {
  const key = `"${scope}"`;
  const parts: string[] = [];
  if (style.fg) parts.push(`fg = "${style.fg}"`);
  if (style.bg) parts.push(`bg = "${style.bg}"`);
  if (style.modifiers && style.modifiers.length > 0) {
    parts.push(`modifiers = [${style.modifiers.map((m) => `"${m}"`).join(', ')}]`);
  }
  if (style.underlineStyle) {
    const ulParts: string[] = [];
    if (style.underlineColor) ulParts.push(`color = "${style.underlineColor}"`);
    ulParts.push(`style = "${style.underlineStyle}"`);
    parts.push(`underline = { ${ulParts.join(', ')} }`);
  }
  if (parts.length === 0) return `${key} = {}`;
  if (parts.length === 1 && style.fg) return `${key} = "${style.fg}"`;
  return `${key} = { ${parts.join(', ')} }`;
}

export function generateHelixToml(theme: CanonicalTheme): string {
  const t = (id: string) => resolveToken(theme, id, 'helix');
  const baseBg = toHex6(t('bg.base').color);
  const surfaceBg = toHex6(t('bg.surface').color, baseBg);
  const elevatedBg = toHex6(t('bg.elevated').color, baseBg);

  const pal = buildPaletteTracker(baseBg);
  const p = (name: string, color: string, compositeBg = baseBg) =>
    pal.register(name, color, compositeBg);

  // Register semantic palette entries in stable order
  const bgBase = p('bg_base', t('bg.base').color);
  const bgGutter = p('bg_gutter', t('bg.gutter').color);
  const bgSurface = p('bg_surface', t('bg.surface').color);
  const bgDeep = p('bg_deep', t('bg.chromeDeep').color);
  const bgElevated = p('bg_elevated', t('bg.elevated').color);
  const bgActive = p('bg_active', t('bg.active').color);
  const bgHover = p('bg_hover', t('bg.hover').color);
  const bgSelected = p('bg_selected', t('bg.selected').color, elevatedBg);
  const bgCursorLine = p('bg_cursorline', t('bg.cursorLine').color);
  const bgSelection = p('bg_selection', t('bg.selection').color);

  const borderDefault = p('border_default', t('border.default').color);
  const borderFocused = p('border_focused', t('border.focused').color);
  const borderMuted = p('border_muted', t('border.muted').color);
  const borderActiveGuide = p('border_ruler', t('border.activeGuide').color);
  const scrollThumb = p('scroll_thumb', t('scrollbar.thumb').color, elevatedBg);
  const scrollTrack = p('scroll_track', t('scrollbar.track').color, elevatedBg);

  const fgPrimary = p('fg_primary', t('fg.primary').color);
  const fgSecondary = p('fg_secondary', t('fg.secondary').color, surfaceBg);
  const fgMuted = p('fg_muted', t('fg.muted').color);
  const fgLineNr = p('fg_linenr', t('fg.lineNr').color);
  const fgLineNrActive = p('fg_linenr_active', t('fg.lineNrActive').color);
  const fgAccent = p('fg_accent', t('fg.accent').color);

  const inlayFg = p('inlay_fg', t('virtual.inlayHint').color);
  const inlayBg = t('virtual.inlayHint').bg
    ? p('inlay_bg', t('virtual.inlayHint').bg!)
    : undefined;
  const jumpFg = p('jump_fg', t('virtual.jumpLabel').color);
  const jumpBg = t('virtual.jumpLabel').bg
    ? p('jump_bg', t('virtual.jumpLabel').bg!)
    : undefined;

  const curFg = p('cursor_fg', t('cursor.primary').color);
  const curBg = p('cursor_bg', t('cursor.primary').bg ?? t('fg.primary').color);
  const matchFg = p('match_fg', t('cursor.match').color);
  const matchBg = t('cursor.match').bg
    ? p('match_bg', t('cursor.match').bg!)
    : undefined;

  const modeNormalFg = p('mode_normal_fg', t('mode.normal').color);
  const modeNormalBg = p('mode_normal_bg', t('mode.normal').bg ?? t('fg.accent').color);
  const modeInsertFg = p('mode_insert_fg', t('mode.insert').color);
  const modeInsertBg = p('mode_insert_bg', t('mode.insert').bg ?? t('status.success').color);
  const modeSelectFg = p('mode_select_fg', t('mode.select').color);
  const modeSelectBg = p('mode_select_bg', t('mode.select').bg ?? t('syntax.keyword').color);

  const statusError = p('status_error', t('status.error').color);
  const statusWarning = p('status_warning', t('status.warning').color);
  const statusInfo = p('status_info', t('status.info').color);
  const statusHint = p('status_hint', t('status.hint').color);
  const statusDeprecated = p('status_deprecated', t('status.deprecated').color);
  const statusUnnecessary = p('status_unnecessary', t('status.unnecessary').color);

  const diffAdd = p('diff_plus', t('diff.added').color);
  const diffMod = p('diff_delta', t('diff.modified').color);
  const diffDel = p('diff_minus', t('diff.deleted').color);
  const diffConflict = p('diff_conflict', t('diff.conflict').color);

  const synEntry = (scope: string, tokenId: string, alias: string): string => {
    const val = t(tokenId);
    const fg = p(alias, val.color);
    const { modifiers, underlineStyle } = tokenModifiers(val, true);
    const bg = val.bg ? p(`${alias}_bg`, val.bg) : undefined;
    const ulColor = val.underlineColor ? p(`${alias}_ul`, val.underlineColor) : undefined;
    return formatStyleLine(scope, {
      fg,
      bg,
      modifiers,
      underlineStyle,
      underlineColor: ulColor,
    });
  };

  const lines: string[] = [
    `# ${theme.name}`,
    `# Author: ${theme.author || 'boring-themes'}`,
    `# Appearance: ${theme.appearance}`,
    `# Generated by boring-themes (https://docs.helix-editor.com/themes.html)`,
    `# Install: ~/.config/helix/themes/${theme.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.toml`,
    '',
    '# Syntax Highlighting',
    synEntry('comment', 'syntax.comment', 'syn_comment'),
    synEntry('comment.line.documentation', 'syntax.commentDoc', 'syn_comment_doc'),
    synEntry('comment.block.documentation', 'syntax.commentDoc', 'syn_comment_doc'),
    synEntry('keyword', 'syntax.keyword', 'syn_keyword'),
    synEntry('keyword.storage', 'syntax.keyword', 'syn_keyword'),
    synEntry('keyword.storage.modifier', 'syntax.keyword', 'syn_keyword'),
    synEntry('keyword.control', 'syntax.keywordControl', 'syn_keyword_ctrl'),
    synEntry('keyword.control.conditional', 'syntax.keywordControl', 'syn_keyword_ctrl'),
    synEntry('keyword.control.repeat', 'syntax.keywordControl', 'syn_keyword_ctrl'),
    synEntry('keyword.control.return', 'syntax.keywordControl', 'syn_keyword_ctrl'),
    synEntry('keyword.control.exception', 'syntax.keywordControl', 'syn_keyword_ctrl'),
    synEntry('keyword.control.import', 'syntax.keywordImport', 'syn_import'),
    synEntry('keyword.control.export', 'syntax.keywordImport', 'syn_import'),
    synEntry('keyword.directive', 'syntax.keywordImport', 'syn_import'),
    synEntry('keyword.operator', 'syntax.operator', 'syn_operator'),
    synEntry('operator', 'syntax.operator', 'syn_operator'),
    synEntry('punctuation', 'syntax.punctuation', 'syn_punct'),
    synEntry('punctuation.bracket', 'syntax.punctuation', 'syn_punct'),
    synEntry('punctuation.delimiter', 'syntax.punctuation', 'syn_punct'),
    synEntry('punctuation.special', 'syntax.punctuationSpecial', 'syn_punct_spec'),
    synEntry('string', 'syntax.string', 'syn_string'),
    synEntry('constant.character', 'syntax.string', 'syn_string'),
    synEntry('constant.character.escape', 'syntax.stringEscape', 'syn_escape'),
    synEntry('string.regexp', 'syntax.stringRegex', 'syn_regex'),
    synEntry('string.special', 'syntax.stringSpecial', 'syn_str_spec'),
    synEntry('string.special.symbol', 'syntax.stringSpecial', 'syn_str_spec'),
    synEntry('string.special.path', 'syntax.stringSpecial', 'syn_str_spec'),
    synEntry('string.special.url', 'syntax.stringSpecial', 'syn_str_spec'),
    synEntry('constant', 'syntax.constant', 'syn_constant'),
    synEntry('constant.builtin', 'syntax.constant', 'syn_constant'),
    synEntry('constant.builtin.boolean', 'syntax.boolean', 'syn_boolean'),
    synEntry('constant.numeric', 'syntax.number', 'syn_number'),
    synEntry('constant.numeric.integer', 'syntax.number', 'syn_number'),
    synEntry('constant.numeric.float', 'syntax.number', 'syn_number'),
    synEntry('function', 'syntax.function', 'syn_function'),
    synEntry('function.method', 'syntax.function', 'syn_function'),
    synEntry('function.call', 'syntax.function', 'syn_function'),
    synEntry('function.builtin', 'syntax.functionBuiltin', 'syn_fn_builtin'),
    synEntry('function.macro', 'syntax.functionMacro', 'syn_macro'),
    synEntry('function.special', 'syntax.functionMacro', 'syn_macro'),
    synEntry('constant.macro', 'syntax.functionMacro', 'syn_macro'),
    synEntry('type', 'syntax.type', 'syn_type'),
    synEntry('type.builtin', 'syntax.type', 'syn_type'),
    synEntry('type.parameter', 'syntax.type', 'syn_type'),
    synEntry('type.enum.variant', 'syntax.constructor', 'syn_constructor'),
    synEntry('constructor', 'syntax.constructor', 'syn_constructor'),
    synEntry('variable', 'syntax.variable', 'syn_variable'),
    synEntry('variable.other', 'syntax.variable', 'syn_variable'),
    synEntry('variable.builtin', 'syntax.variableBuiltin', 'syn_var_builtin'),
    synEntry('variable.parameter', 'syntax.parameter', 'syn_param'),
    synEntry('variable.other.member', 'syntax.property', 'syn_property'),
    synEntry('attribute', 'syntax.attribute', 'syn_attribute'),
    synEntry('namespace', 'syntax.namespace', 'syn_namespace'),
    synEntry('label', 'syntax.label', 'syn_label'),
    synEntry('tag', 'syntax.tag', 'syn_tag'),
    synEntry('special', 'syntax.special', 'syn_special'),
    '',
    '# Markup',
    synEntry('markup.heading', 'markup.heading', 'mk_heading'),
    synEntry('markup.heading.marker', 'markup.heading', 'mk_heading'),
    synEntry('markup.bold', 'markup.bold', 'mk_bold'),
    synEntry('markup.italic', 'markup.italic', 'mk_italic'),
    synEntry('markup.raw', 'markup.raw', 'mk_raw'),
    synEntry('markup.raw.inline', 'markup.raw', 'mk_raw'),
    synEntry('markup.raw.block', 'markup.raw', 'mk_raw'),
    synEntry('markup.link.text', 'markup.linkText', 'mk_link_text'),
    synEntry('markup.link.label', 'markup.linkText', 'mk_link_text'),
    synEntry('markup.link.url', 'markup.linkUrl', 'mk_link_url'),
    synEntry('markup.list', 'markup.list', 'mk_list'),
    synEntry('markup.list.checked', 'diff.added', 'diff_plus'),
    synEntry('markup.list.unchecked', 'fg.muted', 'fg_muted'),
    synEntry('markup.quote', 'markup.quote', 'mk_quote'),
    formatStyleLine('markup.strikethrough', { modifiers: ['crossed_out'] }),
    '',
    '# Diff',
    formatStyleLine('diff.plus', { fg: diffAdd }),
    formatStyleLine('diff.plus.gutter', { fg: diffAdd }),
    formatStyleLine('diff.delta', { fg: diffMod }),
    formatStyleLine('diff.delta.gutter', { fg: diffMod }),
    formatStyleLine('diff.delta.moved', { fg: diffMod }),
    formatStyleLine('diff.delta.conflict', { fg: diffConflict }),
    formatStyleLine('diff.minus', { fg: diffDel }),
    formatStyleLine('diff.minus.gutter', { fg: diffDel }),
    '',
    '# Diagnostics',
    formatStyleLine('error', { fg: statusError }),
    formatStyleLine('warning', { fg: statusWarning }),
    formatStyleLine('info', { fg: statusInfo }),
    formatStyleLine('hint', { fg: statusHint }),
    formatStyleLine('diagnostic.error', { underlineColor: statusError, underlineStyle: 'curl' }),
    formatStyleLine('diagnostic.warning', { underlineColor: statusWarning, underlineStyle: 'curl' }),
    formatStyleLine('diagnostic.info', { underlineColor: statusInfo, underlineStyle: 'curl' }),
    formatStyleLine('diagnostic.hint', { underlineColor: statusHint, underlineStyle: 'curl' }),
    formatStyleLine('diagnostic.deprecated', {
      fg: statusDeprecated,
      modifiers: tokenModifiers(t('status.deprecated')).modifiers,
    }),
    formatStyleLine('diagnostic.unnecessary', {
      fg: statusUnnecessary,
      modifiers: tokenModifiers(t('status.unnecessary')).modifiers,
    }),
    '',
    '# User Interface',
    formatStyleLine('ui.background', { fg: fgPrimary, bg: bgBase }),
    formatStyleLine('ui.background.separator', { fg: borderDefault }),
    formatStyleLine('ui.gutter', { bg: bgGutter }),
    formatStyleLine('ui.gutter.selected', { bg: bgCursorLine }),
    formatStyleLine('ui.linenr', { fg: fgLineNr }),
    formatStyleLine('ui.linenr.selected', {
      fg: fgLineNrActive,
      modifiers: tokenModifiers(t('fg.lineNrActive')).modifiers,
    }),
    formatStyleLine('ui.statusline', { fg: fgSecondary, bg: bgSurface }),
    formatStyleLine('ui.statusline.inactive', { fg: fgMuted, bg: bgDeep }),
    formatStyleLine('ui.statusline.normal', {
      fg: modeNormalFg,
      bg: modeNormalBg,
      modifiers: tokenModifiers(t('mode.normal')).modifiers,
    }),
    formatStyleLine('ui.statusline.insert', {
      fg: modeInsertFg,
      bg: modeInsertBg,
      modifiers: tokenModifiers(t('mode.insert')).modifiers,
    }),
    formatStyleLine('ui.statusline.select', {
      fg: modeSelectFg,
      bg: modeSelectBg,
      modifiers: tokenModifiers(t('mode.select')).modifiers,
    }),
    formatStyleLine('ui.bufferline', { fg: fgSecondary, bg: bgSurface }),
    formatStyleLine('ui.bufferline.background', { bg: bgDeep }),
    formatStyleLine('ui.bufferline.active', {
      fg: fgAccent,
      bg: bgActive,
      underlineColor: borderFocused,
      underlineStyle: 'line',
    }),
    formatStyleLine('ui.popup', { fg: fgPrimary, bg: bgElevated }),
    formatStyleLine('ui.help', { fg: fgSecondary, bg: bgElevated }),
    formatStyleLine('ui.window', { fg: borderDefault }),
    formatStyleLine('ui.picker.header.column.active', { fg: borderFocused, modifiers: ['bold'] }),
    formatStyleLine('ui.menu', { fg: fgPrimary, bg: bgElevated }),
    formatStyleLine('ui.menu.selected', { fg: fgPrimary, bg: bgSelected, modifiers: ['bold'] }),
    formatStyleLine('ui.menu.border', { fg: borderDefault }),
    formatStyleLine('ui.menu.scroll', { fg: scrollThumb, bg: scrollTrack }),
    formatStyleLine('ui.text', { fg: fgPrimary }),
    formatStyleLine('ui.text.focus', { fg: fgAccent, bg: bgSelected, modifiers: ['bold'] }),
    formatStyleLine('ui.text.inactive', { fg: fgMuted }),
    formatStyleLine('ui.text.directory', { fg: fgAccent }),
    formatStyleLine('ui.virtual', { fg: fgMuted }),
    formatStyleLine('ui.virtual.whitespace', { fg: fgMuted }),
    formatStyleLine('ui.virtual.indent-guide', { fg: borderMuted }),
    formatStyleLine('ui.virtual.ruler', { bg: borderActiveGuide }),
    formatStyleLine('ui.virtual.inlay-hint', { fg: inlayFg, bg: inlayBg }),
    formatStyleLine('ui.virtual.jump-label', {
      fg: jumpFg,
      bg: jumpBg,
      modifiers: tokenModifiers(t('virtual.jumpLabel')).modifiers,
    }),
    formatStyleLine('ui.selection', { bg: bgSelection }),
    formatStyleLine('ui.selection.primary', { bg: bgSelection }),
    formatStyleLine('ui.highlight', { bg: bgHover }),
    formatStyleLine('ui.cursorline.primary', { bg: bgCursorLine }),
    formatStyleLine('ui.cursorline.secondary', { bg: bgCursorLine }),
    formatStyleLine('ui.cursor', { fg: curFg, bg: curBg }),
    formatStyleLine('ui.cursor.primary', { fg: curFg, bg: curBg }),
    formatStyleLine('ui.cursor.primary.normal', { fg: modeNormalFg, bg: modeNormalBg }),
    formatStyleLine('ui.cursor.primary.insert', { fg: modeInsertFg, bg: modeInsertBg }),
    formatStyleLine('ui.cursor.primary.select', { fg: modeSelectFg, bg: modeSelectBg }),
    formatStyleLine('ui.cursor.match', {
      fg: matchFg,
      bg: matchBg,
      modifiers: tokenModifiers(t('cursor.match')).modifiers,
    }),
    '',
    '[palette]',
    ...pal.entries.map(([name, hex]) => `${name} = "${hex}"`),
  ];

  // Include ANSI 16 reference comments in palette section for terminal-paired setups
  lines.push('');
  lines.push('# Terminal ANSI 16 reference palette');
  for (const name of [
    'black',
    'red',
    'green',
    'yellow',
    'blue',
    'magenta',
    'cyan',
    'white',
    'bright_black',
    'bright_red',
    'bright_green',
    'bright_yellow',
    'bright_blue',
    'bright_magenta',
    'bright_cyan',
    'bright_white',
  ]) {
    const val = toHex6(t(`ansi.${name}`).color);
    lines.push(`# ansi_${name} = "${val}"`);
  }

  return lines.join('\n') + '\n';
}
