import {isUTM} from './coordination.ts'
import {z} from 'zod'
import {products,engineeringOptions} from './catalog.ts'

const code=z.string().max(96)
const detail=z.string().max(420)
const finite=z.number().min(-1e7).max(1e7)
const length=z.number().positive().max(1e7)
const money=z.number().nonnegative().max(1e10)
const ids=new Set([...products.map(p=>p.id),...engineeringOptions.map(p=>p.id),'beam','rod','pipe','channel','angle','plate','column','brace','demo-insulation'])
const id=code.refine(v=>ids.has(v))
const training=z.object({geometry:z.object({mount:z.array(finite).min(22).max(412).optional(),id:z.string().regex(/^G\d{3}$/),span:length,seat:length,revision:z.number().int().nonnegative(),access:finite.nonnegative(),grade:code.optional()}).optional(),rowLimit:length.optional(),drawing:code.optional(),reference:z.object({od:length,insulation:finite.nonnegative()}).optional(),spec:code.optional(),rev:z.number().int().nonnegative(),demand:z.object({wrap:z.boolean().optional(),code,profile:detail,
 fit:z.object({od:length,load:length,insulation:finite.nonnegative()}),
 c:z.object({duty:code,temp:finite,density:finite,listed:z.boolean(),down:z.boolean().optional(),
 factors:z.object({x:finite,y:finite,thread:finite,variant:code,axis:code}).optional()})
})})
const item=z.object({training:training.optional(),uid:z.uuid().optional(),id,label:code,x:finite,y:finite,z:finite,width:length,height:length,depth:length,innerOD:length.optional(),angle:finite,price:money.default(0),material:code.optional(),thread:finite.optional()})
 .refine(p=>p.id==='demo-insulation'?!!p.innerOD&&p.innerOD<p.width&&p.width===p.height&&!p.training:p.innerOD===undefined)
const priceKey=z.string().max(260).refine(v=>!['constructor','__proto__','prototype'].includes(v))
const criteria=z.record(code,code).refine(s=>['unit','load','move','type','nb','temp','length','variation','direction','layout','range','series','clamp','strutClamp','rod','insulation','density','dust','lift','guide','other'].every(k=>typeof s[k]==='string'))
const bill=z.object({mass:money.optional(),name:detail.optional(),qty:z.number().int().min(0).max(100000).optional(),price:money.optional(),material:code.optional()})
export const designSchema=z.object({
 approver:code.optional(),requirements:code.optional(),executionPlan:code.optional(),
 uid:z.uuid().optional(),wkid:z.number().int().refine(isUTM).optional(),datum:code.optional(),stage:code.optional(),discipline:code.optional(),
 title:code,client:code,system:code,tag:code,grid:code,orientation:code,notes:z.string().max(1000),
 od:length,insulation:finite.nonnegative(),span:length,offset:finite,hydro:finite.nonnegative(),mode:z.number().int().min(0).max(10),
 s:criteria,custom:z.array(item).max(754),prices:z.record(priceKey,money),
 source:z.object({id,code,book:code,page:z.number().int().positive(),details:z.array(detail).max(15),note:detail,review:z.boolean()}).optional(),
 frame:z.enum(['PHS','Client','Compact']).optional(),company:code.optional(),drawn:code.optional(),checked:code.optional(),issue:code.optional(),drawing:code.optional(),
 east:finite.optional(),north:finite.optional(),elevation:finite.optional(),revision:code.optional(),
 template:z.enum(['Single','Trapeze','Rigid rod']).optional(),spacing:length.optional(),
 adjustments:z.record(priceKey,bill).optional(),extras:z.array(z.object({mass:money.optional(),code,name:detail,qty:z.number().int().min(0).max(100000),material:code,price:money})).max(100).optional(),
 marks:z.array(z.object({kind:z.enum(['Line','Dimension','Note']),x:finite,y:finite,u:finite,v:finite,text:detail})).max(200).optional()
}).refine(d=>d.custom.length<=150||d.stage==='Simulation only'&&d.s.sharedFrame==='1'&&
 d.custom.some(p=>p.training)&&d.custom.filter(p=>p.training).length<=150,'Assembly limit exceeded.')
export const saveSchema=z.object({revision:z.number().int().min(0).max(1e8),archived:z.boolean().default(false),design:designSchema})
