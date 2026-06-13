import { SpriteGallery } from '@/dev/SpriteGallery';
import { OptBench } from '@/dev/OptBench';

/** Query-param escape hatch for the hidden dev surfaces (replaces the old App switch). */
export function DevRoute({ surface }: { surface: 'gallery' | 'optbench' }) {
  return surface === 'gallery' ? <SpriteGallery /> : <OptBench />;
}
