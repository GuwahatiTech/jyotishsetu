import type {
  KundliResult,
  PlanetId,
  PlanetPosition,
} from './vedicAstrology';

import { RASHI_LORDS } from './vedicAstrology';

export type YogaCategory =
  | 'prosperity'
  | 'authority'
  | 'strength'
  | 'transformation';
export type YogaFormationType =
  | 'panch-mahapurush'
  | 'same-sign'
  | 'sign-exchange'
  | 'mutual-aspect'
  | 'vipareeta'
  | 'gajakesari';
export type YogaEvidence =
  | { type: 'kendraPlacement'; planet: PlanetId; house: number }
  | { type: 'ownSign'; planet: PlanetId }
  | { type: 'exaltationSign'; planet: PlanetId }
  | { type: 'kendraLord'; planet: PlanetId; house: number }
  | { type: 'trikonaLord'; planet: PlanetId; house: number }
  | { type: 'sameSign' }
  | { type: 'signExchange' }
  | { type: 'mutualAspect' }
  | { type: 'dusthanaLord'; planet: PlanetId; house: number }
  | { type: 'dusthanaPlacement'; planet: PlanetId; house: number }
  | {
      type: 'dhanaAssociation';
      wealthHouse: number;
      wealthPlanet: PlanetId;
      trinalHouse: number;
      trinalPlanet: PlanetId;
    }
  | {
      type: 'gajakesariPosition';
      position: '1st' | '4th' | '7th' | '10th';
    };
export interface VedicYogaResult {
  id: string;
  name: string;
  category: YogaCategory;
  formationType: YogaFormationType;
  planets: PlanetId[];
  houses: number[];
  formation: string[];
  evidence: YogaEvidence[];
  explanation: string;
  limitations: string[];
}

const PLANET_NAMES: Record<PlanetId, string> = {
  sun: 'Sun',
  moon: 'Moon',
  mars: 'Mars',
  mercury: 'Mercury',
  jupiter: 'Jupiter',
  venus: 'Venus',
  saturn: 'Saturn',
  rahu: 'Rahu',
  ketu: 'Ketu',
};

function getPlanet(
  kundli: KundliResult,
  id: PlanetId,
): PlanetPosition | undefined {
  return kundli.planets.find((planet) => planet.id === id);
}


function getHouseLord(
  kundli: KundliResult,
  house: number,
): PlanetId {
  const signIndex = (kundli.ascendantRashiIndex + house - 1) % 12;
  return RASHI_LORDS[signIndex];
}

function isKendraFromLagna(house: number): boolean {
  return [1, 4, 7, 10].includes(house);
}
function aspectsPlanet(
  source: PlanetPosition,
  target: PlanetPosition,
): boolean {
  const distance =
    ((target.rashiIndex - source.rashiIndex + 12) % 12) + 1;

  const specialAspects: Partial<Record<PlanetId, number[]>> = {
    mars: [4, 8],
    jupiter: [5, 9],
    saturn: [3, 10],
  };

  return (
    distance === 7 ||
    (specialAspects[source.id]?.includes(distance) ?? false)
  );
}

function mutuallyAspect(
  first: PlanetPosition,
  second: PlanetPosition,
): boolean {
  return aspectsPlanet(first, second) && aspectsPlanet(second, first);
}


function getPlanetName(id: PlanetId): string {
  return PLANET_NAMES[id];
}

/**
 * First-version Vedic Yoga evaluator.
 *
 * Uses the whole-sign houses and sidereal planetary positions
 * supplied by the existing Kundli calculation.
 */
export function evaluateVedicYogas(
  kundli: KundliResult,
): VedicYogaResult[] {
  const results: VedicYogaResult[] = [];

    // 2. Panch Mahapurush Yogas
  const mahapurushRules: {
    planet: PlanetId;
    name: string;
    id: string;
    category: YogaCategory;
  }[] = [
    { planet: 'mars', name: 'Ruchaka Yoga', id: 'ruchaka', category: 'strength' },
    { planet: 'mercury', name: 'Bhadra Yoga', id: 'bhadra', category: 'strength' },
    { planet: 'jupiter', name: 'Hamsa Yoga', id: 'hamsa', category: 'prosperity' },
    { planet: 'venus', name: 'Malavya Yoga', id: 'malavya', category: 'prosperity' },
    { planet: 'saturn', name: 'Shasha Yoga', id: 'shasha', category: 'authority' },
  ];

  for (const rule of mahapurushRules) {
    const planet = getPlanet(kundli, rule.planet);

    if (
      planet &&
      isKendraFromLagna(planet.house) &&
      (planet.dignity === 'own' || planet.dignity === 'exalted')
    ) {
      results.push({
        id: rule.id,
        name: rule.name,
        category: rule.category,
        formationType: 'panch-mahapurush',
        planets: [rule.planet],
        houses: [planet.house],
        formation: [
          `${getPlanetName(rule.planet)} occupies house ${planet.house}, a Kendra from the Ascendant.`,
          `${getPlanetName(rule.planet)} is in ${planet.dignity === 'own' ? 'its own sign' : 'its exaltation sign'}.`,
        ],
        evidence: [
  {
    type: 'kendraPlacement',
    planet: rule.planet,
    house: planet.house,
  },
  {
    type: planet.dignity === 'own' ? 'ownSign' : 'exaltationSign',
    planet: rule.planet,
  },
],
        explanation:
          `Traditional Vedic astrology associates ${rule.name} with the positive qualities of ${getPlanetName(rule.planet)}.`,
        limitations: [
          'The Yoga requires assessment of planetary strength, afflictions, combustion, and the full chart.',
          'Its presence alone does not guarantee a particular life outcome.',
        ],
      });
    }
  }
    // 4. Raja Yoga
  const kendraHouses = [1, 4, 7, 10];
  const rajaTrinalHouses = [5, 9];
  const checkedRajaPairs = new Set<string>();

  for (const kendraHouse of kendraHouses) {
    for (const trinalHouse of rajaTrinalHouses) {
      const kendraLord = getHouseLord(kundli, kendraHouse);
      const trinalLord = getHouseLord(kundli, trinalHouse);

      if (kendraLord === trinalLord) continue;

      const pairKey = [kendraLord, trinalLord].sort().join('-');

      if (checkedRajaPairs.has(pairKey)) continue;
      checkedRajaPairs.add(pairKey);

      const kendraPlanet = getPlanet(kundli, kendraLord);
      const trinalPlanet = getPlanet(kundli, trinalLord);

      if (!kendraPlanet || !trinalPlanet) continue;

      const sameSign =
        kendraPlanet.rashiIndex === trinalPlanet.rashiIndex;

      const signExchange =
        RASHI_LORDS[kendraPlanet.rashiIndex] === trinalLord &&
        RASHI_LORDS[trinalPlanet.rashiIndex] === kendraLord;
        
const mutualAspect = mutuallyAspect(kendraPlanet, trinalPlanet);

      if (sameSign || signExchange || mutualAspect) {
        results.push({
          id: `raja-${pairKey}`,
          name: 'Raja Yoga',
          category: 'authority',
          formationType: sameSign
  ? 'same-sign'
  : signExchange
    ? 'sign-exchange'
    : 'mutual-aspect',
          planets: [kendraLord, trinalLord],
          houses: [kendraPlanet.house, trinalPlanet.house],
          formation: [
            `${getPlanetName(kendraLord)} rules Kendra house ${kendraHouse}.`,
            `${getPlanetName(trinalLord)} rules Trikona house ${trinalHouse}.`,
            sameSign
  ? 'The two lords occupy the same sign.'
  : signExchange
    ? 'The two lords exchange signs.'
    : 'The two lords mutually aspect each other.',
          ],
          evidence: [
  {
    type: 'kendraLord',
    planet: kendraLord,
    house: kendraHouse,
  },
  {
    type: 'trikonaLord',
    planet: trinalLord,
    house: trinalHouse,
  },
  {
    type: sameSign
      ? 'sameSign'
      : signExchange
        ? 'signExchange'
        : 'mutualAspect',
  },
],
          explanation:
            'Traditional Vedic astrology associates this Raja Yoga formation with leadership, recognition, responsibility, and achievement.',
                    limitations: [
            'This version checks same-sign placement, sign exchange, and mutual Parashari sign aspects.',
            'Exact planetary degrees, combustion, afflictions, and other forms of association require further assessment.',
            'Planetary strength and Dasha periods affect interpretation.',
          ],
        });
      }
    }
  }
    // 5. Vipareeta Raja Yoga
  const dusthanaHouses = [6, 8, 12];

  for (const sourceHouse of dusthanaHouses) {
    const lord = getHouseLord(kundli, sourceHouse);
    const planet = getPlanet(kundli, lord);

    if (!planet) continue;

    const occupiesAnotherDusthana = dusthanaHouses.some(
      (house) => house !== sourceHouse && planet.house === house,
    );

    if (occupiesAnotherDusthana) {
      const yogaNames: Record<number, string> = {
        6: 'Harsha Yoga',
        8: 'Sarala Yoga',
        12: 'Vimala Yoga',
      };

      results.push({
        id: `vipareeta-${sourceHouse}`,
        name: `Vipareeta Raja Yoga (${yogaNames[sourceHouse]})`,
        category: 'transformation',
        formationType: 'vipareeta',
        planets: [lord],
        houses: [planet.house],
        formation: [
          `${getPlanetName(lord)} rules the ${sourceHouse}th house.`,
          `${getPlanetName(lord)} occupies another Dusthana house, the ${planet.house}th.`,
        ],
        evidence: [
  {
    type: 'dusthanaLord',
    planet: lord,
    house: sourceHouse,
  },
  {
    type: 'dusthanaPlacement',
    planet: lord,
    house: planet.house,
  },
],
        explanation:
          'Traditional Vedic astrology associates this formation with overcoming difficulties and gaining strength through challenging circumstances.',
        limitations: [
          'This uses a conservative rule requiring placement in a different Dusthana house.',
          'Planetary strength, conjunctions, aspects, and the wider chart require assessment.',
          'The Yoga does not guarantee success or freedom from difficulties.',
        ],
      });
    }
  }
    // 3. Dhana Yoga
  const wealthHouses = [2, 11];
  const trinalHouses = [5, 9];

  const wealthLords = wealthHouses.map((house) => ({
    house,
    lord: getHouseLord(kundli, house),
  }));

  const trinalLords = trinalHouses.map((house) => ({
    house,
    lord: getHouseLord(kundli, house),
  }));

  const checkedPairs = new Set<string>();

  for (const wealth of wealthLords) {
    for (const trinal of trinalLords) {
      if (wealth.lord === trinal.lord) continue;

      const pairKey = [wealth.lord, trinal.lord].sort().join('-');
      if (checkedPairs.has(pairKey)) continue;
      checkedPairs.add(pairKey);

      const wealthPlanet = getPlanet(kundli, wealth.lord);
      const trinalPlanet = getPlanet(kundli, trinal.lord);

      if (!wealthPlanet || !trinalPlanet) continue;

      const sameSign = wealthPlanet.rashiIndex === trinalPlanet.rashiIndex;

      const signExchange =
        RASHI_LORDS[wealthPlanet.rashiIndex] === trinal.lord &&
        RASHI_LORDS[trinalPlanet.rashiIndex] === wealth.lord;

        const mutualAspect = mutuallyAspect(wealthPlanet, trinalPlanet);

      if (sameSign || signExchange || mutualAspect) {
        results.push({
          id: `dhana-${pairKey}`,
          name: 'Dhana Yoga',
          category: 'prosperity',
          formationType: sameSign
  ? 'same-sign'
  : signExchange
    ? 'sign-exchange'
    : 'mutual-aspect',
          planets: [wealth.lord, trinal.lord],
          houses: [wealthPlanet.house, trinalPlanet.house],
                    formation: [
            `Lord of house ${wealth.house} (${getPlanetName(wealth.lord)}) and lord of house ${trinal.house} (${getPlanetName(trinal.lord)}) are associated.`,
            sameSign
              ? 'Both planetary lords occupy the same sign.'
              : signExchange
                ? 'The two planetary lords exchange signs.'
                : 'The two planetary lords mutually aspect each other.',
          ],
          evidence: [
  {
    type: 'dhanaAssociation',
    wealthHouse: wealth.house,
    wealthPlanet: wealth.lord,
    trinalHouse: trinal.house,
    trinalPlanet: trinal.lord,
  },
  {
    type: sameSign
      ? 'sameSign'
      : signExchange
        ? 'signExchange'
        : 'mutualAspect',
  },
],
          explanation:
            'Traditional Vedic astrology associates this Dhana Yoga formation with financial resources and material prosperity.',
          limitations: [
            'This conservative version checks same-sign placement, sign exchange, and mutual Parashari sign aspects. It does not cover every classical Dhana Yoga.',
            'Planetary dignity, strength, afflictions, and operating Dasha periods require separate assessment.',
          ],
        });
      }
    }
  }
  // 1. Gajakesari Yoga
  const moon = getPlanet(kundli, 'moon');
  const jupiter = getPlanet(kundli, 'jupiter');

  if (moon && jupiter) {
    const jupiterFromMoon =
      ((jupiter.rashiIndex - moon.rashiIndex + 12) % 12) + 1;

    if ([1, 4, 7, 10].includes(jupiterFromMoon)) {
      results.push({
        id: 'gajakesari',
        name: 'Gajakesari Yoga',
        category: 'prosperity',
        formationType: 'gajakesari',
        planets: ['moon', 'jupiter'],
        houses: [moon.house, jupiter.house],
        formation: [
          `Jupiter is in the ${jupiterFromMoon === 1 ? '1st' : jupiterFromMoon === 4 ? '4th' : jupiterFromMoon === 7 ? '7th' : '10th'} sign from the Moon.`,
          'Jupiter occupies a Kendra position from the Moon.',
        ],
        evidence: [
  {
    type: 'gajakesariPosition',
    position: jupiterFromMoon === 1
      ? '1st'
      : jupiterFromMoon === 4
        ? '4th'
        : jupiterFromMoon === 7
          ? '7th'
          : '10th',
  },
],
        explanation:
          'Traditional Vedic astrology associates Gajakesari Yoga with wisdom, learning, good judgement, and social respect.',
        limitations: [
          'The placement alone does not determine the strength or results of this Yoga.',
          'Jupiter and Moon dignity, afflictions, planetary strength, and the wider chart require consideration.',
        ],
      });
    }
  }

  return results;
}
