// Verify the live way + supplemental relation join before replacing a GLB.
// OSM contributors, ODbL 1.0. No collision or coordinate edits.
// Exact geographic ring snapshot used to fit the reviewed mesh, including courtyard.
const fittedRings=[[[-122.3074772,47.6555261],[-122.3078978,47.6555789],[-122.3078922,47.6556046],[-122.3079265,47.6556086],[-122.3079331,47.655594],[-122.3080857,47.6555445],[-122.3080655,47.6555152],[-122.3081007,47.6555042],[-122.3081214,47.6554977],[-122.3081396,47.655492],[-122.3081596,47.655521],[-122.3086424,47.6553669],[-122.3086645,47.655374],[-122.3087179,47.6554499],[-122.3087348,47.6554739],[-122.308761,47.6555048],[-122.3087645,47.6555144],[-122.3087673,47.6555373],[-122.3087705,47.6555676],[-122.3086928,47.6558644],[-122.308618,47.6561547],[-122.3085662,47.6561489],[-122.3085646,47.6561582],[-122.3085153,47.6561904],[-122.3084487,47.6561819],[-122.3084194,47.6561407],[-122.3084213,47.6561325],[-122.3083651,47.6561253],[-122.3083675,47.6561159],[-122.3083516,47.6561142],[-122.3083447,47.6561135],[-122.3083435,47.6561171],[-122.307887,47.6560621],[-122.3079129,47.6559548],[-122.3073774,47.6558897],[-122.3074772,47.6555261]],[[-122.3082654,47.655683],[-122.3083202,47.6556882],[-122.3083298,47.6556522],[-122.3084335,47.6556641],[-122.3084218,47.6557107],[-122.3084684,47.6557341],[-122.3084753,47.6557544],[-122.3085224,47.6555762],[-122.3085103,47.6555747],[-122.3085172,47.6555447],[-122.3082312,47.6556352],[-122.3082654,47.655683]]];
export function verifySuzzalloRuntimeFootprint(world, sites, manifest, assemble) {
  const id='relation/2955450', allen='222831554';
  const requireThat=(ok,message)=>{if(!ok)throw Error(message)};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  requireThat(same(world.origin,[-122.308,47.655]),'Suzzallo world origin changed; refit the model');
  const matches=sites.buildings.filter(b=>String(b.id)===id);
  requireThat(matches.length===1,'Missing or duplicate supplemental Suzzallo relation');
  const site=matches[0];
  requireThat(site.tags?.name==='Suzzallo Library'&&site.rings?.length===2&&site.rings[0].length===36&&site.rings[1].length===12,'Unexpected Suzzallo footprint identity');
  requireThat(same(site.rings,fittedRings),'Suzzallo geographic footprint changed; refit the model');
  requireThat(manifest.models.filter(m=>m.file==='suzzallo-library.glb').length===1,'Duplicate Suzzallo model file');
  const allenModels=manifest.models.filter(m=>String(m.osm_id)===allen);
  requireThat(allenModels.length===1&&allenModels[0].file==='allen-library.glb'&&manifest.models.filter(m=>m.file==='allen-library.glb').length===1,'Allen Library registration changed');
  const models=manifest.models.filter(b=>String(b.osm_id)===id);
  requireThat(models.length===1&&models[0].file==='suzzallo-library.glb'&&same(models[0].center,[-52.057917,-95.2208])&&same(models[0].groundAnchor,[-56.489688,-96.001444])&&models[0].height===34.4,'Suzzallo placement changed');
  const assembled=assemble(world,sites);
  const live=assembled.buildings.filter(b=>String(b.id)===id);
  requireThat(live.length===1,'Missing or duplicate live Suzzallo relation');
  const neighbor=assembled.buildings.filter(b=>String(b.id)===allen);
  requireThat(neighbor.length===1&&neighbor[0].tags?.name==='Allen Library','Allen Library identity changed');
  // Independently check the actual live collision rings against the geographic
  // relation. A pre-existing way/relation can otherwise silently shadow the supplement.
  const [lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180);
  const rings=site.rings.map(r=>r.map(([x,y])=>[(x-lon)*scale,(lat-y)*110574]));
  const actual=[live[0].points,...(live[0].holes??[])];
  requireThat(live[0].tags?.name==='Suzzallo Library'&&actual.length===rings.length&&rings.every((ring,i)=>Array.isArray(actual[i])&&actual[i].length===ring.length&&ring.every((p,j)=>Array.isArray(actual[i][j])&&actual[i][j].length===2&&p.every((v,k)=>Number.isFinite(actual[i][j][k])&&Math.abs(actual[i][j][k]-v)<=1e-6))),'Live Suzzallo collision footprint differs from supplemental relation');
  return {runtimeSuzzalloCount:live.length,runtimeAllenCount:neighbor.length,runtimeRingSizes:actual.map(r=>r.length),legacyAllenAlias:neighbor[0].landmark?.key==='suzzallo'};
}
