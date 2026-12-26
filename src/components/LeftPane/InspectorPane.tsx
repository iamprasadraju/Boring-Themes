import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { ANSI_KEYS, CATEGORIES, TOKEN_CATALOG } from '../../core/catalog';
import {
  isTokenOverridden,
  type CanonicalTheme,
  type EditorId,
  type TokenCategory,
  type TokenValue,
} from '../../core/schema';
import { MappingMatrix } from './MappingMatrix';
import { PaletteTab } from './PaletteTab';
import { TokenRow } from './TokenRow';

export type LeftTab = 'tokens' | 'palette' | 'map';

interface InspectorPaneProps {
  theme: CanonicalTheme;
  selectedId: string;
  activeTab: LeftTab;
  activeScope: 'all' | EditorId;
  searchRef: React.RefObject<HTMLInputElement>;
  onTabChange: (tab: LeftTab) => void;
  onScopeChange: (scope: 'all' | EditorId) => void;
  onSelectToken: (id: string) => void;
  onUpdateToken: (tokenId: string, patch: Partial<TokenValue>, editor?: EditorId) => void;
  onResetOverride: (tokenId: string, editor: EditorId) => void;
  onResetAllOverrides: (editor?: EditorId) => void;
}

export function InspectorPane({
  theme,
  selectedId,
  activeTab,
  activeScope,
  searchRef,
  onTabChange,
  onScopeChange,
  onSelectToken,
  onUpdateToken,
  onResetOverride,
  onResetAllOverrides,
}: InspectorPaneProps) {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | TokenCategory>('all');
  const [collapsed, setCollapsed] = useState<Partial<Record<TokenCategory, boolean>>>({
    ansi: true,
    markup: true,
  });
  const listRef = useRef<HTMLDivElement>(null);

  const quickSwatches = useMemo(
    () => ANSI_KEYS.map((k) => theme.tokens[k]?.color ?? '#888888'),
    [theme.tokens],
  );

  // When a user clicks an element inside the preview, expand its category and scroll it into view
  useEffect(() => {
    if (!selectedId || activeTab !== 'tokens') return;
    const def = TOKEN_CATALOG.find((t) => t.id === selectedId);
    if (!def) return;
    setCollapsed((prev) => (prev[def.category] ? { ...prev, [def.category]: false } : prev));
    const timer = window.setTimeout(() => {
      const el = listRef.current?.querySelector(`[data-token-row="${selectedId}"]`);
      if (el instanceof HTMLElement) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }, 30);
    return () => window.clearTimeout(timer);
  }, [selectedId, activeTab]);

  const overrideCount = useMemo(() => {
    let count = 0;
    for (const ed of ['helix', 'zed', 'vim'] as const) {
      if (activeScope !== 'all' && activeScope !== ed) continue;
      count += Object.keys(theme.overrides[ed] ?? {}).filter((id) =>
        isTokenOverridden(theme, id, ed),
      ).length;
    }
    return count;
  }, [theme, activeScope]);

  const q = query.trim().toLowerCase();

  const grouped = useMemo(() => {
    return CATEGORIES.filter((cat) => catFilter === 'all' || cat.id === catFilter)
      .map((cat) => {
        const items = TOKEN_CATALOG.filter((t) => {
          if (t.category !== cat.id) return false;
          if (!q) return true;
          return (
            t.id.toLowerCase().includes(q) ||
            t.label.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q) ||
            t.mappings.helix.keys.some((k) => k.toLowerCase().includes(q)) ||
            t.mappings.zed.keys.some((k) => k.toLowerCase().includes(q)) ||
            t.mappings.vim.keys.some((k) => k.toLowerCase().includes(q))
          );
        });
        return { cat, items };
      })
      .filter((g) => g.items.length > 0);
  }, [q, catFilter]);

  const toggleGroup = (id: TokenCategory) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="pane-left">
      <div className="tab-strip">
        <div className="tabs" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === 'tokens'}
            className={`tab-btn ${activeTab === 'tokens' ? 'active' : ''}`}
            onClick={() => onTabChange('tokens')}
          >
            Tokens
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'palette'}
            className={`tab-btn ${activeTab === 'palette' ? 'active' : ''}`}
            onClick={() => onTabChange('palette')}
          >
            Palette
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'map'}
            className={`tab-btn ${activeTab === 'map' ? 'active' : ''}`}
            onClick={() => onTabChange('map')}
          >
            Map
          </button>
        </div>

        {activeTab === 'tokens' && (
          <div className="segmented" role="group" aria-label="Edit scope">
            {(['all', 'helix', 'zed', 'vim'] as const).map((sc) => (
              <button
                key={sc}
                className={activeScope === sc ? 'active' : ''}
                onClick={() => onScopeChange(sc)}
                title={
                  sc === 'all'
                    ? 'Edit unified tokens (syncs all 3 editors)'
                    : `Override tokens only for ${sc}`
                }
              >
                {sc === 'all' ? 'All' : sc === 'helix' ? 'HX' : sc === 'zed' ? 'Zed' : 'Vim'}
              </button>
            ))}
          </div>
        )}
      </div>

      {activeTab !== 'palette' && (
        <div className="filter-bar">
          <div className="search-wrap">
            <Search size={12} />
            <input
              ref={searchRef}
              className="search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter token or native scope (e.g. PmenuSel, ui.cursor)…"
              aria-label="Filter tokens"
            />
          </div>
          {activeTab === 'tokens' && overrideCount > 0 && (
            <button
              className="chip-toggle"
              onClick={() => onResetAllOverrides(activeScope === 'all' ? undefined : activeScope)}
              title="Clear overrides in current scope"
            >
              Reset ({overrideCount})
            </button>
          )}
        </div>
      )}

      {activeTab === 'tokens' && (
        <div className="cat-pills" role="group" aria-label="Category filter">
          <button
            className={`cat-pill ${catFilter === 'all' ? 'active' : ''}`}
            onClick={() => setCatFilter('all')}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              className={`cat-pill ${catFilter === cat.id ? 'active' : ''}`}
              onClick={() => {
                setCatFilter(cat.id);
                setCollapsed((prev) => ({ ...prev, [cat.id]: false }));
              }}
            >
              {cat.shortLabel}
            </button>
          ))}
        </div>
      )}

      {activeTab === 'tokens' && (
        <div className="pane-scroll" ref={listRef}>
          {activeScope !== 'all' && (
            <div
              style={{
                padding: '6px 10px',
                background: 'color-mix(in srgb, var(--ui-warn) 10%, var(--ui-bg))',
                borderBottom: '1px solid var(--ui-border)',
                fontSize: 10.5,
                color: 'var(--ui-fg-muted)',
              }}
            >
              Editing <strong style={{ color: 'var(--ui-fg)' }}>{activeScope}</strong> overrides only. Changes here won&apos;t alter the other editors.
            </div>
          )}

          {grouped.length === 0 ? (
            <div style={{ padding: 20, color: 'var(--ui-fg-faint)', textAlign: 'center' }}>
              No tokens match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            grouped.map(({ cat, items }) => {
              const isOpen = q.length > 0 || !collapsed[cat.id];
              return (
                <div className="group-block" key={cat.id}>
                  <button className="group-header" onClick={() => toggleGroup(cat.id)}>
                    <span className="group-header-left">
                      {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                      <span>{cat.label}</span>
                    </span>
                    <span className="group-count">{items.length}</span>
                  </button>
                  {isOpen &&
                    items.map((def) => (
                      <TokenRow
                        key={def.id}
                        def={def}
                        theme={theme}
                        activeScope={activeScope}
                        selected={selectedId === def.id}
                        quickSwatches={quickSwatches}
                        onSelect={onSelectToken}
                        onUpdate={onUpdateToken}
                        onResetOverride={onResetOverride}
                      />
                    ))}
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'palette' && (
        <PaletteTab
          theme={theme}
          quickSwatches={quickSwatches}
          onSelect={onSelectToken}
          onUpdate={(id, patch) => onUpdateToken(id, patch, undefined)}
        />
      )}

      {activeTab === 'map' && (
        <MappingMatrix
          query={query}
          selectedId={selectedId}
          onSelect={(id) => {
            onSelectToken(id);
            onTabChange('tokens');
          }}
        />
      )}
    </aside>
  );
}
