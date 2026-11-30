import { useDeferredValue, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { searchTexts, type TextHit } from '../core/scene/search';
import type { Scene } from '../core/scene/scene';
import { formatCount } from '../i18n/format';
import type { Strings } from '../i18n/strings';

interface Props {
  scene: Scene | null;
  hidden: ReadonlySet<string>;
  t: Strings;
  onPick: (hit: TextHit) => void;
}

/** بحث في نصوص الرسم: يكتب المهندس رقم الغرفة/الوسم فيقفز العرض إلى موضعه. */
export function SearchPanel({ scene, hidden, t, onPick }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<number | null>(null);
  const deferred = useDeferredValue(query); // لا تُجمَّد الكتابة أثناء البحث في ملف ضخم
  const result = useMemo(() => (scene ? searchTexts(scene, deferred, hidden) : null), [scene, deferred, hidden]);
  useEffect(() => setActive(null), [result]);

  return (
    <div className="search-panel">
      <input
        type="search"
        className="search"
        value={query}
        placeholder={t.searchTextsPlaceholder}
        aria-label={t.searchTitle}
        data-testid="text-search"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          setQuery(e.currentTarget.value);
          setActive(null);
        }}
      />
      {query.trim() === '' && <p className="muted pad">{t.searchHint}</p>}
      {scene?.stats.truncated && <p className="muted pad">{t.searchTruncated}</p>}
      {result && result.hiddenMatches > 0 && <p className="muted pad">{t.searchHidden(formatCount(result.hiddenMatches))}</p>}
      {result && query.trim() !== '' && result.total === 0 && <p className="muted pad">{t.searchNone}</p>}
      {result && result.total > 0 && (
        <>
          <ul className="hit-list" data-testid="search-results">
            {result.hits.map((hit, i) => (
              <li key={`${i}:${hit.x}:${hit.y}`}>
                <button
                  type="button"
                  className="hit"
                  data-active={active === i}
                  onClick={() => {
                    setActive(i);
                    onPick(hit);
                  }}
                >
                  <span className="hit-text" dir="auto">
                    {hit.text}
                  </span>
                  <span className="hit-layer" dir="auto">
                    {hit.layer}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {result.total > result.hits.length && (
            <p className="muted pad">{t.searchMore(formatCount(result.hits.length), formatCount(result.total))}</p>
          )}
        </>
      )}
    </div>
  );
}
