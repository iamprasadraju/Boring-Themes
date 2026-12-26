import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table2,
  X,
} from 'lucide-react';
import { TOKEN_MAP } from '../core/catalog';
import { getAlpha, toHex6, toHex8 } from '../core/color';
import {
  filterGroups,
  groupForToken,
  GROUPS_BY_PANEL,
  type SidebarPanel,
  type TokenGroupDefinition,
} from '../core/groups';
import {
  resolveToken,
  type CanonicalTheme,
  type EditorId,
  type TokenValue,
} from '../core/schema';
import { TokenRow } from './TokenRow';

interface SidebarProps {
  theme: CanonicalTheme;
  baseTheme: CanonicalTheme;
  selectedId: string;
  activePanel: SidebarPanel;
  query: string;
  onQueryChange: (query: string) => void;
  searchRef: React.RefObject<HTMLInputElement>;
  activeScope: 'all' | EditorId;
  onScopeChange: (scope: 'all' | EditorId) => void;
  onlyOverrides: boolean;
  onOnlyOverridesChange: (value: boolean) => void;
  revealNonce: number;
  onSelectToken: (id: string) => void;
  onOpenPicker: (tokenId: string, field: 'color' | 'bg', anchorRect: DOMRect) => void;
  onResetToken: (tokenId: string) => void;
  onPatchToken: (tokenId: string, patch: Partial<TokenValue>, editor?: EditorId) => void;
  onResetAllOverrides: (editor?: EditorId) => void;
  onOpenMapping: () => void;
  onNotify: (msg: string) => void;
}

const SCOPE_OPTIONS: Array<{ id: 'all' | EditorId; label: string; meta: string }> = [
  { id: 'all', label: 'All editors', meta: 'Shared base tokens' },
  { id: 'helix', label: 'Helix', meta: 'Theme TOML scopes' },
  { id: 'zed', label: 'Zed', meta: 'Theme JSON keys' },
  { id: 'vim', label: 'Vim', meta: 'Highlight groups' },
];

function valueEquals(a: TokenValue, b: TokenValue): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function Sidebar({
  theme,
  baseTheme,
  selectedId,
  activePanel,
  query,
  onQueryChange,
  searchRef,
  activeScope,
  onScopeChange,
  onlyOverrides,
  onOnlyOverridesChange,
  revealNonce,
  onSelectToken,
  onOpenPicker,
  onResetToken,
  onPatchToken,
  onResetAllOverrides,
  onOpenMapping,
  onNotify,
}: SidebarProps) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(['surface']));
  const [scopeOpen, setScopeOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scopeWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!revealNonce) return;
    const group = groupForToken(selectedId);
    if (!group) return;
    setExpanded((prev) => {
      if (prev.has(group.id)) return prev;
      const next = new Set(prev);
      next.add(group.id);
      return next;
    });
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const el = scrollRef.current?.querySelector(`[data-token-id="${selectedId}"]`);
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [revealNonce, selectedId]);

  useEffect(() => {
    if (!scopeOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setScopeOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scopeOpen]);

  const overrideCounts = useMemo(() => {
    const counts: Record<EditorId, number> = { helix: 0, zed: 0, vim: 0 };
    for (const editor of ['helix', 'zed', 'vim'] as const) {
      const rec = theme.overrides[editor];
      counts[editor] = rec ? Object.keys(rec).length : 0;
    }
    return counts;
  }, [theme.overrides]);

  const totalOverrideCount =
    overrideCounts.helix + overrideCounts.zed + overrideCounts.vim;

  const isFiltered = activeScope !== 'all';
  const filterScope = isFiltered && onlyOverrides ? activeScope : 'all';
  const forceOpen = query.trim().length > 0 || filterScope !== 'all';

  const groups = useMemo(
    () => filterGroups(activePanel, query, filterScope, theme.overrides),
    [activePanel, query, filterScope, theme.overrides],
  );

  const toggleGroup = (id: string) => {
    if (forceOpen) return;
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const editorScope = activeScope === 'all' ? undefined : activeScope;

  const selectScope = (scope: 'all' | EditorId) => {
    onScopeChange(scope);
    if (scope === 'all') onOnlyOverridesChange(false);
    setScopeOpen(false);
  };

  const resetCount =
    activeScope === 'all' ? totalOverrideCount : overrideCounts[activeScope];

  const renderGroupContent = (group: TokenGroupDefinition) => {
    if (group.kind === 'ansi') {
      return (
        <div className="ansi-grid">
          {group.tokenIds.map((id) => {
            const def = TOKEN_MAP[id];
            if (!def) return null;
            const value = resolveToken(theme, id, editorScope);
            const baseValue = resolveToken(baseTheme, id, editorScope);
            const changed = !valueEquals(value, baseValue);
            const hex = toHex8(value.color).toUpperCase();
            const label = def.label.replace(/\s*\(\d+\)$/, '');
            return (
              <button
                type="button"
                key={id}
                data-token-id={id}
                data-inspect={id}
                className={`ansi-cell ${selectedId === id ? 'is-selected' : ''}`}
                title={`${def.label} · ${hex}`}
                onClick={(e) => {
                  onSelectToken(id);
                  onOpenPicker(id, 'color', e.currentTarget.getBoundingClientRect());
                }}
              >
                <span
                  className="ansi-swatch"
                  style={{
                    '--swatch': value.color,
                    '--checker': getAlpha(value.color) < 0.998 ? 'true' : 'false',
                  } as React.CSSProperties}
                />
                <span className="ansi-text">
                  <span className="ansi-name">{label}</span>
                  <span className="ansi-hex">{toHex6(value.color)}</span>
                </span>
                {changed && <span className="ansi-changed" title="Changed from saved color" />}
              </button>
            );
          })}
        </div>
      );
    }

    return group.tokenIds.map((id) => {
      const def = TOKEN_MAP[id];
      if (!def) return null;
      const value = resolveToken(theme, id, editorScope);
      const baseValue = resolveToken(baseTheme, id, editorScope);
      const isLocalChanged = !valueEquals(value, baseValue);
      const hasAnyOverride = (['helix', 'zed', 'vim'] as const).some(
        (ed) => Boolean(theme.overrides[ed]?.[id]),
      );
      return (
        <TokenRow
          key={id}
          def={def}
          value={value}
          theme={theme}
          baseValue={baseValue}
          selected={selectedId === id}
          scope={activeScope}
          hasAnyOverride={hasAnyOverride}
          isLocalChanged={isLocalChanged}
          onSelect={() => onSelectToken(id)}
          onOpenPicker={(field, rect) => onOpenPicker(id, field, rect)}
          onPatch={(patch) => {
            const isEditor = activeScope !== 'all';
            onPatchToken(id, patch, isEditor ? activeScope : undefined);
          }}
          onReset={() => onResetToken(id)}
          onNotify={onNotify}
        />
      );
    });
  };

  return (
    <aside className="sidebar" aria-label="Theme tokens">
      <div className="sidebar-search-wrap" ref={scopeWrapRef}>
        <Search size={14} className="search-icon" aria-hidden="true" />
        <input
          ref={searchRef}
          className="sidebar-search-input"
          type="search"
          placeholder="Search..."
          aria-label="Search tokens"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onQueryChange('');
          }}
        />
        {query && (
          <button
            type="button"
            className="search-clear"
            aria-label="Clear search"
            onClick={() => {
              onQueryChange('');
              searchRef.current?.focus();
            }}
          >
            <X size={13} />
          </button>
        )}
        <button
          type="button"
          className={`scope-button ${isFiltered || scopeOpen ? 'is-active' : ''}`}
          title="Scope, overrides and mapping matrix"
          aria-label="Scope and filters"
          aria-expanded={scopeOpen}
          onClick={() => setScopeOpen((v) => !v)}
        >
          <SlidersHorizontal size={14} />
          {isFiltered && <span className="scope-indicator" />}
        </button>

        {scopeOpen && (
          <>
            <div className="menu-dismiss" onMouseDown={() => setScopeOpen(false)} />
            <div className="scope-popover" role="dialog" aria-label="Scope and filters">
              <div className="popover-section-title">Editing scope</div>
              {SCOPE_OPTIONS.map((option) => {
                const active = activeScope === option.id;
                const count =
                  option.id === 'all'
                    ? totalOverrideCount
                    : overrideCounts[option.id as EditorId];
                return (
                  <button
                    type="button"
                    key={option.id}
                    className={`scope-option ${active ? 'is-active' : ''}`}
                    onClick={() => selectScope(option.id)}
                  >
                    <span className="scope-check">{active && <Check size={13} />}</span>
                    <span className="scope-option-text">
                      <span>{option.label}</span>
                      <small>
                        {option.id === 'all'
                          ? option.meta
                          : `${option.meta} · ${count} ${count === 1 ? 'override' : 'overrides'}`}
                      </small>
                    </span>
                  </button>
                );
              })}

              {isFiltered && (
                <button
                  type="button"
                  className="scope-toggle-row"
                  role="switch"
                  aria-checked={onlyOverrides}
                  onClick={() => onOnlyOverridesChange(!onlyOverrides)}
                >
                  <span
                    className={`mini-switch ${onlyOverrides ? 'is-on' : ''}`}
                    aria-hidden="true"
                  >
                    <span />
                  </span>
                  <span>Only {activeScope} overrides</span>
                </button>
              )}

              <div className="popover-divider" />
              <button
                type="button"
                className="scope-option scope-tool-row"
                onClick={() => {
                  setScopeOpen(false);
                  onOpenMapping();
                }}
              >
                <span className="scope-tool-icon">
                  <Table2 size={14} />
                </span>
                <span className="scope-option-text">
                  <span>Mapping matrix</span>
                  <small>Token keys across all three editors</small>
                </span>
              </button>

              {resetCount > 0 && (
                <button
                  type="button"
                  className="scope-option scope-tool-row scope-reset-row"
                  onClick={() => {
                    onResetAllOverrides(activeScope === 'all' ? undefined : activeScope);
                    setScopeOpen(false);
                  }}
                >
                  <span className="scope-tool-icon">
                    <RotateCcw size={14} />
                  </span>
                  <span className="scope-option-text">
                    <span>
                      Reset {activeScope === 'all' ? 'all editor' : activeScope} overrides
                    </span>
                    <small>{resetCount} active</small>
                  </span>
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="sidebar-panel-head" hidden={activePanel === 'interface'}>
        {activePanel === 'syntax' ? 'Syntax tokens' : 'Interface tokens'}
      </div>

      <div className="sidebar-scroll" ref={scrollRef}>
        {groups.length === 0 ? (
          <div className="sidebar-empty">
            <p>
              {query.trim()
                ? `No tokens match “${query.trim()}”.`
                : isFiltered
                  ? `No ${activeScope} overrides yet.`
                  : 'No tokens in this view.'}
            </p>
            {query.trim() ? (
              <button type="button" onClick={() => onQueryChange('')}>
                Clear search
              </button>
            ) : isFiltered ? (
              <button type="button" onClick={() => onOnlyOverridesChange(false)}>
                Show all {activeScope} tokens
              </button>
            ) : null}
          </div>
        ) : (
          GROUPS_BY_PANEL[activePanel].map((baseGroup) => {
            const group = groups.find((g) => g.id === baseGroup.id);
            if (!group) return null;
            const open = forceOpen || expanded.has(group.id);
            return (
              <section className="token-group" key={group.id} data-group-id={group.id}>
                <button
                  type="button"
                  className={`group-header ${open ? 'is-open' : ''}`}
                  aria-expanded={open}
                  aria-controls={`group-${group.id}`}
                  onClick={() => toggleGroup(group.id)}
                >
                  <span className="group-title">
                    <span>{group.label}</span>
                    <span className="group-count">{group.tokenIds.length}</span>
                  </span>
                  {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {open && (
                  <div className="group-content" id={`group-${group.id}`}>
                    {renderGroupContent(group)}
                  </div>
                )}
              </section>
            );
          })
        )}
        <div className="sidebar-tail" aria-hidden="true" />
      </div>
    </aside>
  );
}
