// Reuse the already reviewed UW roof and gutter assets; OSM contributors, ODbL 1.0.
// No shared registration changes or reference photo pixels. Roof/gutter dimensions are estimates.
import { trimCoveredDeck } from './trim-suzzallo-covered-deck.mjs';
import { compactNative } from './compact-suzzallo-native.mjs';
import { combine, verify } from '../../../assets/buildings/gothic/suzzallo-single-asset.mjs';
export const variants = {
  "near": {
    "file": "suzzallo-single-asset-roof-gutters.glb",
    "sha": "d943b338709f49bc5077153c3bc82069c5fcb922",
    "triangles": 4719
  },
  "medium": {
    "file": "suzzallo-single-asset-roof-medium-colored-gutters.glb",
    "sha": "00876283aa7bdc050c612fafad823a33e94fbe30",
    "triangles": 246
  },
  "far": {
    "file": "suzzallo-single-asset-roof-low-gutters.glb",
    "sha": "1d5681786376e6ec1b26cbb55f488e048e507d35",
    "triangles": 122
  }
};
const exactRings = [[[-122.3074772,47.6555261],[-122.3078978,47.6555789],[-122.3078922,47.6556046],[-122.3079265,47.6556086],[-122.3079331,47.655594],[-122.3080857,47.6555445],[-122.3080655,47.6555152],[-122.3081007,47.6555042],[-122.3081214,47.6554977],[-122.3081396,47.655492],[-122.3081596,47.655521],[-122.3086424,47.6553669],[-122.3086645,47.655374],[-122.3087179,47.6554499],[-122.3087348,47.6554739],[-122.308761,47.6555048],[-122.3087645,47.6555144],[-122.3087673,47.6555373],[-122.3087705,47.6555676],[-122.3086928,47.6558644],[-122.308618,47.6561547],[-122.3085662,47.6561489],[-122.3085646,47.6561582],[-122.3085153,47.6561904],[-122.3084487,47.6561819],[-122.3084194,47.6561407],[-122.3084213,47.6561325],[-122.3083651,47.6561253],[-122.3083675,47.6561159],[-122.3083516,47.6561142],[-122.3083447,47.6561135],[-122.3083435,47.6561171],[-122.307887,47.6560621],[-122.3079129,47.6559548],[-122.3073774,47.6558897],[-122.3074772,47.6555261]],[[-122.3082654,47.655683],[-122.3083202,47.6556882],[-122.3083298,47.6556522],[-122.3084335,47.6556641],[-122.3084218,47.6557107],[-122.3084684,47.6557341],[-122.3084753,47.6557544],[-122.3085224,47.6555762],[-122.3085103,47.6555747],[-122.3085172,47.6555447],[-122.3082312,47.6556352],[-122.3082654,47.655683]]];
export function prepareGutterReplacement(native, high, roof, sites, manifest, level='near') {
  if (!Object.hasOwn(variants, level)) throw Error('Invalid roof detail level');
  const matches = sites.buildings.filter(x=>x.id==='relation/2955450');
  const entries = manifest.models.filter(x=>x.osm_id==='relation/2955450');
  if (matches.length!==1 || JSON.stringify(matches[0].rings)!==JSON.stringify(exactRings)) throw Error('Exact Suzzallo footprint changed');
  if (entries.length!==1 || manifest.models.filter(x=>x.file==='suzzallo-library.glb').length!==1) throw Error('Duplicate or missing Suzzallo registration');
  const deck=trimCoveredDeck(native,high), packed=compactNative(deck.out);
  const out=combine(packed.out,roof,matches[0],entries[0]);
  const report=verify(packed.out,roof,out,matches[0],entries[0]);
  if(report.triangles!==variants[level].triangles) throw Error('Unexpected gutter roof triangle count');
  return {out,report:{...report,level,cutArea:deck.cutArea,coverageSamples:deck.coverageSamples}};
}
