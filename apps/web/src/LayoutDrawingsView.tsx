// The artifacts "Staves" and "Systems" of `layout@2` (docs/stages/layout.md; layoutDrawings.ts): read-only
// filmstrips of the drawings the model last saw, each page's staves, or each system's strip.

import { useEffect, useState } from "react";
import { failure, fetchJsonContent } from "./api";
import { ImagesDiffer } from "./ImagesDiffer";
import type { PageStaves, SystemDetail } from "./layout2";
import { stavesPage, systemStrips, unconfirmedText, type StavesPage, type SystemStrip } from "./layoutDrawings";
import { stavesDrawing, systemDrawing } from "./pageImages";
import type { PageRecipe } from "./recipes";
import { Filmstrip } from "./ui/Filmstrip";
import { useNear, useObjectUrl } from "./ui/hooks";

// `items`: the stage's `layout_staves` outputs (one per page) or `layout_system` outputs (one per system), in the
// score's order.
type Item = { page: number; recipe: PageRecipe; sha256: string };

export function LayoutDrawingsView({ view, items }: { view: "staves" | "systems"; items: Item[] }) {
  const [contents, setContents] = useState<unknown[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all(items.map((i) => fetchJsonContent(i.sha256))).then(
      (loaded) => !cancelled && setContents(loaded),
      () => !cancelled && setError(true),
    );
    return () => {
      cancelled = true;
    };
  }, [items.map((i) => i.sha256).join()]);

  if (error) return <div className="text-view"><p>The drawings couldn't be loaded.</p></div>;
  if (!contents) return <div className="text-view"><p>Loading the drawings…</p></div>;
  if (view === "staves") return <StavesFilmstrip pages={items.map((p, i) => stavesPage(p.page, p.recipe, contents[i] as PageStaves))} />;
  return <SystemsFilmstrip systems={systemStrips(items.map((s, i) => ({ page: s.page, recipe: s.recipe, detail: contents[i] as SystemDetail })))} />;
}

function StavesFilmstrip({ pages }: { pages: StavesPage[] }) {
  if (pages.length === 0) return <div className="text-view"><p>There are no staves to show.</p></div>;
  return (
    <Filmstrip
      count={pages.length}
      wide={false}
      render={(i) => {
        const p = pages[i];
        const unconfirmed = unconfirmedText(p.unconfirmed);
        return (
          <figure className="film-item">
            <figcaption>Page {p.page}</figcaption>
            <Flag text={p.flag} />
            <Drawing
              make={() => stavesDrawing(p.drawing)}
              recipe={p.drawing}
              page={p.recipe}
              label={`The staves of page ${p.page}`}
              placeholder="page-placeholder"
            />
            {unconfirmed && <p className="layout-drawing-note">{unconfirmed}</p>}
          </figure>
        );
      }}
    />
  );
}

// Like the Transcription's filmstrip: every system of the score, one below the other.
function SystemsFilmstrip({ systems }: { systems: SystemStrip[] }) {
  if (systems.length === 0) return <div className="text-view"><p>There are no systems on the pages.</p></div>;
  return (
    <Filmstrip
      count={systems.length}
      wide={true}
      render={(i) => {
        const s = systems[i];
        return (
          <figure className="film-item">
            <figcaption>
              System {s.number} · page {s.page}
            </figcaption>
            <Flag text={s.flag} />
            <Drawing
              make={() => systemDrawing(s.drawing)}
              recipe={s.drawing}
              page={s.recipe}
              label={`System ${s.number}`}
              placeholder="page-placeholder crop-placeholder"
            />
          </figure>
        );
      }}
    />
  );
}

function Flag({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p className="layout-flags">
      <span className="layout-flag">{text}</span>
    </p>
  );
}

// A drawing, from the device's cache or made again from its recipe, once it scrolls near the view.
function Drawing({ make, recipe, page, label, placeholder }: { make: () => Promise<Blob>; recipe: unknown; page: PageRecipe; label: string; placeholder: string }) {
  const { ref, near } = useNear();
  const { url, error } = useObjectUrl(make, [JSON.stringify(recipe)], (err) => failure("This drawing can't be made", err), near);
  return (
    <div ref={ref} className="page-image">
      {url ? <img src={url} alt={label} /> : <div className={`${placeholder} error-text`}>{error ?? "Drawing…"}</div>}
      {url && <ImagesDiffer page={page} below />}
    </div>
  );
}
