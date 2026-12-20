// Run from this checkout. Use a dedicated output directory to keep source projects intact.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {refreshSelection} from '../src/drawing.ts'
import {designSchema} from '../src/schema.ts'
import {ifc,esri,prj,geoReady} from '../src/exchange.ts'
import {bill,delimited,workbookData,reviewReport,components} from '../src/materials.ts'
import {pdfSheet} from '../src/sheets.ts'
import {autoLisp} from '../src/autocad.ts'
import {drawingEntities} from '../src/cad.ts'
import write from 'write-excel-file/node'
const [input,dir]=process.argv.slice(2)
if(!dir||!input)throw Error('Expected a .phs.json file and separate output folder')
const d=refreshSelection(designSchema.parse(JSON.parse(readFileSync(input,'utf8'))))
mkdirSync(dir,{recursive:true})
const exports={
 'phs.json':JSON.stringify(d,null,2),
 'IFC4.ifc':ifc(d),'IFC4X3_ADD2.ifc':ifc(d,'IFC4X3_ADD2'),
 'review.json':JSON.stringify(reviewReport(d),null,2),
 'pdf':Buffer.from(pdfSheet(d).output('arraybuffer')),
 'csv':delimited(d,bill(d)),xlsx:await write(workbookData([d])).toBuffer(),
 'lsp':autoLisp(d),'dxf':drawingEntities(d),'model.dxf':drawingEntities(d,false)
}
if(geoReady(d))Object.assign(exports,{'esri.json':JSON.stringify(esri(d),null,2),prj:prj(d)})
for(const [ext,v] of Object.entries(exports))writeFileSync(join(dir,'project.'+ext),v)
console.log(d.tag,components(d).length,'components',Object.keys(exports).length,'outputs')

