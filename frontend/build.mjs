import {build} from 'esbuild'
import {mkdir,cp,readFile,writeFile} from 'node:fs/promises'
await mkdir('dist',{recursive:true})
for (const file of ['index.html','_headers']) await cp(file, 'dist/'+file)
for (const file of ['ground.webp','favicon.svg','squad-example.csv']) await cp('../'+file, 'dist/'+file)
const js = await build({entryPoints:['site.jsx'],bundle:true,jsx:'automatic',minify:true,legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'},target:'es2022',write:false})
const credits=await Promise.all(['react','react-dom','scheduler','lucide-react'].map(async n=>n+'\n'+await readFile('node_modules/'+n+'/LICENSE','utf8')))
await writeFile('dist/matchday.js','/*!\n'+credits.join('\n')+'\n*/\n'+js.outputFiles[0].text)
await writeFile('dist/matchday.css',(await Promise.all(['globals','live'].map(x=>readFile(x+'.css','utf8')))).join('\n'))
