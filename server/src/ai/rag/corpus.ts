/**
 * Curated care-guidance corpus (§5.4). Authored/vetted by us — NOT a web scrape;
 * accuracy is owned. Each doc has a citeable source_id and is chunked at ingest.
 * Kept small here as a seed; production adds ~200–400 chunks via this same shape.
 */
export interface CareDoc {
  sourceId: string;
  title: string;
  url: string | null;
  text: string;
}

export const CARE_CORPUS: CareDoc[] = [
  {
    sourceId: 'care:koi-overwintering',
    title: 'Overwintering koi and goldfish in garden ponds',
    url: null,
    text: `As water temperature falls below ~10°C, koi and goldfish metabolism slows and they stop feeding; do not feed below 8°C because undigested food rots in the gut. Fish move to the deepest, most stable water and become semi-dormant. A pond must have a region at least 80–120 cm deep that will not freeze solid for koi to overwinter safely. Keep a small area of the surface ice-free (a floating de-icer or air stone) to allow toxic gases to escape — never smash the ice, which concusses fish. Stop running surface fountains that supercool the whole volume.`,
  },
  {
    sourceId: 'care:nitrogen-cycle',
    title: 'Establishing the nitrogen cycle (cycling) in a new tank or pond',
    url: null,
    text: `A new aquatic system cannot safely hold its full stock until beneficial bacteria colonise surfaces and convert ammonia → nitrite → nitrate. This "cycling" takes 4–8 weeks. Ammonia and nitrite are acutely toxic; nitrate is far less so and is consumed by plants. Stock gradually, add fast-growing plants (hornwort, elodea) early to absorb ammonia and nitrate, and avoid overfeeding, which spikes ammonia. Heavy planting plus light stocking can make a pond effectively self-balancing.`,
  },
  {
    sourceId: 'care:algae-control',
    title: 'Controlling algae and green water',
    url: null,
    text: `Algae blooms are driven by excess nutrients (nitrate, phosphate) and light. The durable fix is competition and shade, not chemicals: dense fast-growing plants out-compete algae for nutrients, and floating plants (duckweed, water lettuce, lily pads) shade the water. Reduce feeding and fish load, and provide detritivores (snails, shrimp) to consume organic matter before it mineralises. Blanketweed in ponds responds to barley straw and to lowering nutrient input. Sudden green water in spring usually clears as marginal plants leaf out.`,
  },
  {
    sourceId: 'care:frog-breeding',
    title: 'Supporting frog and amphibian breeding',
    url: null,
    text: `Common frogs spawn in late winter to early spring (often February–March in temperate climates) in shallow, still, sun-warmed water. They need a gently sloping margin or shallow shelf to enter and exit, submerged and marginal vegetation for egg attachment and tadpole cover, and an absence of large predatory fish, which eat spawn and tadpoles. Tadpoles graze algae and detritus, then metamorphose over 10–16 weeks. Provide damp cover and exit ramps so juveniles can leave the water. Frogs become dormant (brumate) over winter, often at the bottom of the pond or under logs.`,
  },
  {
    sourceId: 'care:water-changes',
    title: 'Water change cadence and dechlorination',
    url: null,
    text: `Aquaria benefit from regular partial water changes — typically 10–25% weekly — to dilute nitrate and replenish minerals; the exact cadence scales with stocking density and plant load. Heavily planted, lightly stocked tanks need less. Always dechlorinate tap water (chlorine and chloramine harm fish gills and nuke filter bacteria) and match temperature to avoid shock. Ponds are more self-buffering due to volume and rainfall but benefit from topping up with rainwater and removing decaying leaves in autumn.`,
  },
  {
    sourceId: 'care:plant-trimming',
    title: 'Trimming and managing aquatic plants',
    url: null,
    text: `Fast growers (hornwort, elodea, duckweed) need regular thinning or they shade out slower plants and clog the surface; remove excess by hand and compost it — this also exports nutrients. Stem plants are trimmed above a node and the tops replanted. Marginals (marsh marigold, iris) are cut back after flowering and divided every few years. Floating plants should be skimmed so they never cover more than ~50–60% of the surface, preserving gas exchange and light for submerged oxygenators.`,
  },
  {
    sourceId: 'care:predator-deterrence',
    title: 'Deterring herons and pond predators',
    url: null,
    text: `Herons hunt ponds at dawn, wading from the margin, and can empty a pond of fish. The reliable deterrents are physical: pond netting across the surface, steep-sided margins (>60 cm vertical) that herons dislike wading, and deep zones and dense planting that give fish cover and escape routes. Decoys and trip-wire sprinklers have mixed, temporary results. For valued koi, netting is effectively required during heron season.`,
  },
  {
    sourceId: 'care:shrimp-cover',
    title: 'Keeping shrimp and small invertebrates with fish',
    url: null,
    text: `Cherry shrimp and other small invertebrates are preyed on by most fish large enough to fit them in their mouths; bettas and goldfish will hunt them. They survive best either species-only or with very small, peaceful fish, and always with dense cover — carpets, moss, and leaf litter — where juveniles can hide. Plenty of cover converts predation from "wiped out" to a stable population that breeds faster than it is eaten. Stable parameters and biofilm (their food) matter more than feeding.`,
  },
];
