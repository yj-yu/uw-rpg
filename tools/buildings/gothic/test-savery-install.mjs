import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {installSaveryVisual,loadAndInstallSaveryVisual} from '../../../assets/buildings/gothic/savery-install.mjs';
import {checkSaveryInstall} from './check-savery-install.mjs';
import {checkSaveryAsync} from './check-savery-async.mjs';
const fixture=JSON.parse(readFileSync(new URL('./savery-fixture.json',import.meta.url)));
const read=async detail=>{const b=readFileSync(new URL('../../../assets/buildings/gothic/savery-'+detail+'.glb',import.meta.url));return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};
const high=await read('high'),low=await read('low');
checkSaveryInstall(T,fixture,()=>[high,low],installSaveryVisual,assert.ok);
console.log('Savery single-visual scene replacement passed');

// Two fresh parsed pairs: one for the initial install, one for stale/retry.
const pairs=await Promise.all(Array.from({length:2},()=>Promise.all([read('high'),read('low')])));
await checkSaveryAsync(T,fixture,()=>pairs.shift(),installSaveryVisual,loadAndInstallSaveryVisual,assert.ok);
console.log('Savery async loader and stale replacement passed');
