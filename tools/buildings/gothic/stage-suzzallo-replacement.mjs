// Integration handoff only. Existing UW GLBs, OSM contributors (ODbL 1.0).
// No shared entrypoint, manifest or collision edit. The integration owner may
// explicitly apply the verified replacement in an isolated working tree.
import { readFileSync, writeFileSync, renameSync, unlinkSync, statSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const model = 'assets/buildings/campus/suzzallo-library.glb';
const candidate = 'assets/buildings/gothic/suzzallo-single-asset-trimmed-compact.glb';
const manifest = 'assets/buildings/campus/landmarks.json';
const sites = 'data/landmark-sites.json';
const pinned = '08c9a1a1e7bb5275657f40b7fdb53ddb5483a543';
const blob = b => createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const sha = b => createHash('sha256').update(b).digest('hex');
export function checkReplacement(original, next, entries, footprint) {
  if (blob(original) !== pinned) throw Error('Authoritative source has changed; rebuild/review, do not overwrite');
  const list = JSON.parse(entries).models;
  const matching = list.filter(x => x.osm_id === 'relation/2955450');
  if (matching.length !== 1 || matching[0].file !== 'suzzallo-library.glb' ||
      list.filter(x => x.file === matching[0].file).length !== 1 ||
      JSON.stringify(matching[0].center) !== '[-52.057917,-95.2208]' ||
      JSON.stringify(matching[0].groundAnchor) !== '[-56.489688,-96.001444]' ||
      matching[0].height !== 34.4) throw Error('Registration changed or duplicate asset');
  const rings = JSON.parse(footprint).buildings.filter(x => x.id === 'relation/2955450');
  if (rings.length !== 1 || rings[0].rings?.length !== 2 ||
      rings[0].rings[0].length !== 36 || rings[0].rings[1].length !== 12) throw Error('Footprint changed');
  if (next.length !== 3868028 || next.readUInt32LE(0) !== 0x46546c67 ||
      next.readUInt32LE(4) !== 2 || next.readUInt32LE(8) !== next.length ||
      next.readUInt32LE(16) !== 0x4e4f534a) throw Error('Unexpected replacement GLB');
  const end = 20 + next.readUInt32LE(12);
  if (end + 8 > next.length || next.readUInt32LE(end+4) !== 0x004e4942 ||
      end + 8 + next.readUInt32LE(end) !== next.length) throw Error('Invalid BIN chunk');
  const j = JSON.parse(next.toString('utf8',20,end));
  const native = JSON.parse(original.toString('utf8',20,20+original.readUInt32LE(12)));
  if (JSON.stringify(j.scenes[j.scene].nodes) !== '[0,1]' ||
      JSON.stringify(j.nodes[0]) !== JSON.stringify(native.nodes[0]) ||
      j.nodes[1]?.name !== 'Suzzallo campus Grant Lane roof refinement' ||
      j.nodes[1].children?.length !== 5 ||
      j.buffers?.length !== 1 || j.buffers[0].byteLength !== next.length-end-8)
    throw Error('Invalid single-asset hierarchy or transform');
  return { osmId: matching[0].osm_id, bytes: next.length, sha256: sha(next) };
}
export function atomicReplace(target, before, after) {
  const temp = target + '.gothic-' + randomUUID() + '.tmp';
  try {
    writeFileSync(temp, after, { flag: 'wx', mode: statSync(target).mode & 0o777 });
    if (!readFileSync(target).equals(before)) throw Error('Source changed during staging');
    renameSync(temp, target);
  } finally {
    try { unlinkSync(temp); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
}
function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some(x => x !== '--apply')) throw Error('Usage: stage-suzzallo-replacement.mjs [--apply]');
  const read = p => readFileSync(resolve(root,p));
  const original = read(model), entries = read(manifest), footprint = read(sites);
  if (blob(original) !== pinned) throw Error('Source already changed; do not replace');
  const child = spawnSync(process.execPath, [
    resolve(root,'tools/buildings/gothic/check-suzzallo-single-asset.mjs'),
    '--compact-native','--trim-covered-deck','--write'
  ], { cwd: root, stdio: 'inherit' });
  if (child.error) throw child.error;
  if (child.status !== 0) throw Error('Geometry verification/generation failed');
  const next = read(candidate);
  const report = checkReplacement(original,next,entries,footprint);
  if (!read(manifest).equals(entries) || !read(sites).equals(footprint))
    throw Error('Manifest or footprint changed during staging');
  if (args[0] === '--apply') atomicReplace(resolve(root,model),original,next);
  console.log(JSON.stringify({...report, applied:args[0] === '--apply', candidate, target:model}));
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
