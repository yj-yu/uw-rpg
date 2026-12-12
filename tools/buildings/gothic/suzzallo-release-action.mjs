// Only apply the exact candidate whose SHA-256 was reviewed in a disposable checkout.
export function parseReleaseAction(args){
 if(args.length===0)return {mode:'check'};
 if(args.length===1&&args[0]==='--write')return {mode:'write'};
 if(args.length===1&&/^--apply=[0-9a-f]{64}$/.test(args[0]))return {mode:'apply',reviewedSha256:args[0].slice(8)};
 throw Error('Usage: stage-suzzallo-release.mjs [--write|--apply=<reviewed SHA-256>]');
}
export function assertReviewedCandidate(action,actual){
 if(action.mode==='apply'&&action.reviewedSha256!==actual)throw Error('Reviewed candidate SHA-256 differs; do not replace the live model');
}
