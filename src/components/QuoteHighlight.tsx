import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import type { CharRange } from '../types/analysis';

interface HighlightEntry {
  itemId: string;
  title: string;
  range: CharRange;
  secondaryRange: CharRange | null;
}

interface QuoteHighlightProps {
  requestText: string;
  highlights: HighlightEntry[];
  activeItemId: string | null;
  onSelectItem: (itemId: string) => void;
}

interface TextSegment {
  text: string;
  state: 'plain' | 'active' | 'inactive';
  itemId?: string;
}

function buildSegments(
  text: string,
  highlights: HighlightEntry[],
  activeItemId: string | null
): TextSegment[] {
  const ranges: Array<{ start: number; end: number; itemId: string; active: boolean }> = [];

  for (const h of highlights) {
    const isActive = h.itemId === activeItemId;
    ranges.push({ start: h.range.start, end: h.range.end, itemId: h.itemId, active: isActive });
    if (h.secondaryRange) {
      ranges.push({
        start: h.secondaryRange.start,
        end: h.secondaryRange.end,
        itemId: h.itemId,
        active: isActive,
      });
    }
  }

  // Filter valid ranges
  const valid = ranges.filter((r) => r.start >= 0 && r.end > r.start && r.end <= text.length);
  if (valid.length === 0) {
    return [{ text, state: 'plain' }];
  }

  // Collect boundary points to resolve overlaps deterministically (active wins over inactive)
  const points = new Set<number>([0, text.length]);
  for (const r of valid) {
    points.add(r.start);
    points.add(r.end);
  }
  const sorted = Array.from(points).sort((a, b) => a - b);

  const rawSegments: TextSegment[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (end <= start) continue;

    const covering = valid.filter((r) => r.start <= start && r.end >= end);
    if (covering.length === 0) {
      rawSegments.push({ text: text.slice(start, end), state: 'plain' });
    } else {
      const activeMatch = covering.find((r) => r.active);
      const chosen = activeMatch ?? covering[0];
      rawSegments.push({
        text: text.slice(start, end),
        state: activeMatch ? 'active' : 'inactive',
        itemId: chosen.itemId,
      });
    }
  }

  // Merge consecutive segments with the same state (and same itemId when inactive)
  // so overlapping verified quotes do not split an active bracketed highlight into pieces.
  const segments: TextSegment[] = [];
  for (const seg of rawSegments) {
    const prev = segments[segments.length - 1];
    if (
      prev &&
      prev.state === seg.state &&
      (seg.state === 'active' || seg.state === 'plain' || prev.itemId === seg.itemId)
    ) {
      prev.text += seg.text;
    } else {
      segments.push({ ...seg });
    }
  }

  return segments;
}

export function QuoteHighlight({
  requestText,
  highlights,
  activeItemId,
  onSelectItem,
}: QuoteHighlightProps) {
  const [mobileExpanded, setMobileExpanded] = useState(true);
  const activeMarkRef = useRef<HTMLElement | null>(null);

  const activeIdx = highlights.findIndex((h) => h.itemId === activeItemId);
  const segments = buildSegments(requestText, highlights, activeItemId);

  useEffect(() => {
    if (activeItemId && activeMarkRef.current) {
      setMobileExpanded(true);
      activeMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeItemId]);

  const handlePrev = () => {
    if (highlights.length === 0) return;
    const nextIdx = activeIdx <= 0 ? highlights.length - 1 : activeIdx - 1;
    onSelectItem(highlights[nextIdx].itemId);
  };

  const handleNext = () => {
    if (highlights.length === 0) return;
    const nextIdx = activeIdx >= highlights.length - 1 ? 0 : activeIdx + 1;
    onSelectItem(highlights[nextIdx].itemId);
  };

  let refAssigned = false;

  return (
    <aside
      aria-label="Original client request"
      className="rounded-xl border border-slate-200 bg-white lg:sticky lg:top-6 flex flex-col max-h-[76vh]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <button
          type="button"
          onClick={() => setMobileExpanded((prev) => !prev)}
          aria-expanded={mobileExpanded}
          className="flex min-h-[44px] items-center gap-2 text-left text-sm font-semibold text-slate-900 lg:pointer-events-none cursor-pointer"
        >
          <FileText className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
          <span>Original Request</span>
          <span className="lg:hidden text-slate-500">
            {mobileExpanded ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
          </span>
        </button>

        {highlights.length > 0 && (
          <div className="flex items-center gap-1 shrink-0">
            <span className="mr-1 text-xs text-slate-600 tabular-nums">
              {activeIdx >= 0 ? `${activeIdx + 1} / ${highlights.length}` : `${highlights.length} quotes`}
            </span>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous verified quote"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next verified quote"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className={`${mobileExpanded ? 'block' : 'hidden'} lg:block overflow-y-auto px-5 py-4`}>
        <p className="whitespace-pre-wrap break-words text-[15px] leading-7 text-slate-800">
          {segments.map((seg, i) => {
            if (seg.state === 'plain') {
              return <span key={i}>{seg.text}</span>;
            }
            if (seg.state === 'active') {
              const attachRef = !refAssigned;
              if (attachRef) refAssigned = true;
              return (
                <mark
                  key={i}
                  ref={attachRef ? activeMarkRef : undefined}
                  className="quote-mark-active"
                >
                  {seg.text}
                </mark>
              );
            }
            return (
              <mark
                key={i}
                className="quote-mark-inactive cursor-pointer"
                onClick={() => seg.itemId && onSelectItem(seg.itemId)}
              >
                {seg.text}
              </mark>
            );
          })}
        </p>
        <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
          Click any card on the right or use Previous/Next to locate its exact quote. Active quotes are framed with brackets and a solid underline.
        </p>
      </div>
    </aside>
  );
}
