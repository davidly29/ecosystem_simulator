import { createRootRoute, createRoute, createRouter, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { Layout } from '@/app/Layout';
import { useStore } from '@/state/store';
import { EnvironmentScreen } from '@/features/environment/EnvironmentScreen';
import { IntentionScreen } from '@/features/intention/IntentionScreen';
import { AutoDesignScreen } from '@/features/auto-design/AutoDesignScreen';
import { WildlifeCatalogueScreen } from '@/features/catalogue/WildlifeCatalogueScreen';
import { RecommendationScreen } from '@/features/recommendations/RecommendationScreen';
import { SimulationScreen } from '@/features/simulation/SimulationScreen';

/**
 * Code-based TanStack Router (spec §2.1): type-safe routes, one per wizard screen.
 * Forward steps `beforeLoad`-guard on prerequisites so a deep link to a later step
 * redirects back to where the user actually is. The simulation route carries
 * typed search params (deep-linkable sim moment, §2.3).
 */
const rootRoute = createRootRoute({ component: Layout });

const environmentRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: EnvironmentScreen,
});

const intentionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/intention',
  beforeLoad: () => {
    if (!useStore.getState().environmentChosen) throw redirect({ to: '/' });
  },
  component: IntentionScreen,
});

const autoDesignRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auto-design',
  beforeLoad: () => {
    if (!useStore.getState().designBrief) throw redirect({ to: '/intention' });
  },
  component: AutoDesignScreen,
});

const catalogueRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/catalogue',
  beforeLoad: () => {
    if (!useStore.getState().intentionChosen) throw redirect({ to: '/intention' });
  },
  component: WildlifeCatalogueScreen,
});

const recommendationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/recommendations',
  beforeLoad: () => {
    if (useStore.getState().config.selectedWildlife.length === 0) throw redirect({ to: '/catalogue' });
  },
  component: RecommendationScreen,
});

const SimSearchSchema = z.object({
  simDays: z.number().min(0).max(365).optional(),
  range: z.union([z.literal(7), z.literal(30), z.literal(90), z.literal(365)]).optional(),
});

const simulationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/simulation',
  validateSearch: (search) => SimSearchSchema.parse(search),
  beforeLoad: () => {
    if (useStore.getState().config.selectedWildlife.length === 0) throw redirect({ to: '/catalogue' });
  },
  component: SimulationScreen,
});

const routeTree = rootRoute.addChildren([
  environmentRoute,
  intentionRoute,
  autoDesignRoute,
  catalogueRoute,
  recommendationsRoute,
  simulationRoute,
]);

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
