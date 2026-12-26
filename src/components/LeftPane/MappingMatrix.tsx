import { TOKEN_CATALOG } from '../../core/catalog';

interface MappingMatrixProps {
  query: string;
  selectedId: string;
  onSelect: (id: string) => void;
}

export function MappingMatrix({ query, selectedId, onSelect }: MappingMatrixProps) {
  const q = query.trim().toLowerCase();
  const rows = TOKEN_CATALOG.filter((t) => {
    if (!q) return true;
    return (
      t.id.toLowerCase().includes(q) ||
      t.label.toLowerCase().includes(q) ||
      t.mappings.helix.keys.some((k) => k.toLowerCase().includes(q)) ||
      t.mappings.zed.keys.some((k) => k.toLowerCase().includes(q)) ||
      t.mappings.vim.keys.some((k) => k.toLowerCase().includes(q))
    );
  });

  return (
    <div className="pane-scroll">
      <table className="matrix-table">
        <thead>
          <tr>
            <th style={{ width: '22%' }}>Token</th>
            <th style={{ width: '26%' }}>Helix (.toml)</th>
            <th style={{ width: '26%' }}>Zed (v0.2.0)</th>
            <th style={{ width: '26%' }}>Vim (:hi)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr
              key={t.id}
              className={selectedId === t.id ? 'selected' : ''}
              onClick={() => onSelect(t.id)}
              style={{ cursor: 'pointer' }}
            >
              <td>
                <div style={{ fontWeight: 500 }}>{t.label}</div>
                <span className="scope-code">{t.id}</span>
                {t.gapNote && <span className="gap-note">{t.gapNote}</span>}
              </td>
              <td>
                {t.mappings.helix.keys.map((k) => (
                  <span key={k} className="scope-code">
                    {k}
                  </span>
                ))}
              </td>
              <td>
                {t.mappings.zed.keys.map((k) => (
                  <span key={k} className="scope-code">
                    {k}
                  </span>
                ))}
              </td>
              <td>
                {t.mappings.vim.keys.map((k) => (
                  <span key={k} className="scope-code">
                    {k}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
