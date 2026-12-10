// Verify the live way + supplemental relation join before replacing a GLB.
// OSM contributors, ODbL 1.0. No collision or coordinate edits.
export function verifySuzzalloRuntimeFootprint(world, sites, manifest, assemble) {
  const id='relation/2955450', allen='222831554';
  const requireThat=(ok,message)=>{if(!ok)throw Error(message)};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  requireThat(same(world.origin,[-122.308,47.655]),'Suzzallo world origin changed; refit the model');
  const matches=sites.buildings.filter(b=>String(b.id)===id);
  requireThat(matches.length===1,'Missing or duplicate supplemental Suzzallo relation');
  const site=matches[0];
  requireThat(site.tags?.name==='Suzzallo Library'&&site.rings?.length===2&&site.rings[0].length===36&&site.rings[1].length===12,'Unexpected Suzzallo footprint identity');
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
