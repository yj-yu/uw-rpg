'use strict';
function isCandidateURL(url) {
  return url.origin === 'http://127.0.0.1:8000' &&
    url.pathname === '/assets/buildings/campus/suzzallo-library.glb';
}
function assertRuntimeModel(models) {
  const library=models.filter(m=>String(m.id)==='relation/2955450');
  const allen=models.filter(m=>String(m.id)==='222831554');
  if(library.length!==1||library[0].glbFile!=='suzzallo-library.glb')
    throw Error('Suzzallo missing, duplicated, or rendered as a fallback');
  if(allen.length!==1||allen[0].glbFile!=='allen-library.glb')
    throw Error('Allen Library must remain a separate registered model');
  if(models.filter(m=>m.glbFile==='suzzallo-library.glb').length!==1)
    throw Error('Suzzallo GLB rendered under more than one ID');
  return library[0];
}
module.exports={isCandidateURL,assertRuntimeModel};
