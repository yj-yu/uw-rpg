// Integration adapter for the existing district layer; no new placement rules.
export async function mountOptionalWayfinding({T,scene,world,terrain,dem,blocked,skyUniforms,
  load=()=>import('../districts/udistrict/ave-wayfinding.mjs'),warn=console.warn}){
  const fallback={count:0,furnitureBlocked:blocked};
  if(!terrain||!dem)return fallback;
  try{
    const {addAveWayfinding}=await load();
    const mount=addAveWayfinding(T,scene,world,terrain,dem,blocked,undefined,skyUniforms);
    // An incompatible optional module must not prevent CC0 furniture loading.
    if(!Number.isSafeInteger(mount?.count)||mount.count<0||typeof mount.furnitureBlocked!=='function'){
      if(typeof mount?.dispose==='function')mount.dispose();
      throw new Error('Invalid Ave wayfinding mount contract');
    }
    return mount;
  }catch(error){
    warn('Optional Ave wayfinding unavailable:',error?.message ?? 'Unknown district error');
    return fallback;
  }
}
