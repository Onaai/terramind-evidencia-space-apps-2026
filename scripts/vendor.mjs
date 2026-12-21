import {copyFileSync,mkdirSync,cpSync} from 'node:fs';
mkdirSync('out/vendor',{recursive:true});
for(const file of ['leaflet.js','leaflet.css'])copyFileSync('node_modules/leaflet/dist/'+file,'out/vendor/'+file);
cpSync('node_modules/leaflet/dist/images','out/vendor/images',{recursive:true});
copyFileSync('node_modules/polygon-clipping/dist/polygon-clipping.umd.min.js','out/vendor/clip.js');
copyFileSync('node_modules/leaflet/LICENSE','out/vendor/leaflet-license.txt');
copyFileSync('node_modules/polygon-clipping/LICENSE.md','out/vendor/clip-license.txt');
