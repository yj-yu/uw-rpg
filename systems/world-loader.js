// Keep an unvalidated OSM response out of the shared startup path. A failed
// request must leave the caller free to select the existing hand-built preview.
export async function loadMappedWorld(fetchWorld=globalThis.fetch){
 const response=await fetchWorld('./data/world.json',{signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Map unavailable');
 const candidate=await response.json();
 if(!Array.isArray(candidate?.roads)||!candidate.roads.length||
    !Array.isArray(candidate?.buildings)||!candidate.buildings.length)throw Error('Invalid map');
 return candidate;
}
