import { WILDLIFE, PLANTS, FEATURES } from '@ecotank/shared';
import { SpriteThumb } from '@/ui/SpriteThumb';

/**
 * Hidden visual-QA surface (§8 step 9): reach via `?gallery=1`. Renders every
 * sprite at three growth stages.
 */
export function SpriteGallery() {
  return (
    <div className="h-full overflow-y-auto bg-paper p-8">
      <h1 className="mb-1 text-2xl font-extrabold">Sprite Gallery</h1>
      <p className="mb-6 text-sm text-ink/50">
        Visual QA for every procedural sprite. Append <code>?gallery=1</code> to the URL.
      </p>

      <Section title={`Wildlife (${WILDLIFE.length})`}>
        {WILDLIFE.map((w) => (
          <Cell key={w.id} label={w.name} sub={w.latinName}>
            <SpriteThumb spec={w.sprite} size={96} background="#e7eef0" />
          </Cell>
        ))}
      </Section>

      <Section title={`Plants — 3 growth stages (${PLANTS.length})`}>
        {PLANTS.map((p) => (
          <Cell key={p.id} label={p.name} sub={p.zone}>
            <div className="flex gap-1">
              {[0.3, 0.6, 1].map((g) => (
                <SpriteThumb key={g} spec={p.sprite} size={72} growth={g} background="#dbe6df" />
              ))}
            </div>
          </Cell>
        ))}
      </Section>

      <Section title={`Habitat features (${FEATURES.length})`}>
        {FEATURES.map((f) => (
          <Cell key={f.id} label={f.name} sub="">
            <SpriteThumb spec={f.sprite} size={110} background="#e7e0ce" />
          </Cell>
        ))}
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 border-b border-ink/10 pb-1 text-lg font-bold">{title}</h2>
      <div className="flex flex-wrap gap-3">{children}</div>
    </section>
  );
}

function Cell({ label, sub, children }: { label: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-ink/10 bg-white/60 p-2">
      <div className="flex items-center justify-center">{children}</div>
      <span className="mt-1 text-xs font-semibold">{label}</span>
      {sub && <span className="text-[10px] italic text-ink/45">{sub}</span>}
    </div>
  );
}
