// The Netlify publish directory contains public files only. New service pages need adding here.
import {cpSync,mkdirSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const entries=['_redirects','robots.txt','sitemap.xml','favicon.png','og-image.png','index.html',
  'e-waste-pickup-nyc.html','it-asset-disposal-nyc.html','mobile-data-destruction-nyc.html',
  'secure-document-destruction-nyc.html','success.html','assets','equipment-evaluation']
rmSync('dist',{recursive:true,force:true})
mkdirSync('dist',{recursive:true})
for(const file of entries)cpSync(file,'dist/'+file,{recursive:true})
cpSync('lib/evaluation.mjs','dist/assets/evaluation.mjs')
console.log('Built the TechCykel public site in dist.')
