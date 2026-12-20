import {z} from 'zod'
const ref=z.string().trim().min(1).max(120)
const money=z.number().nonnegative().max(1e13).multipleOf(.01)
const basis=z.object({
 source:ref,sourceRange:ref,effective:z.iso.date(),
 card:z.array(money.max(1e9)).length(15).refine(a=>a.some(Boolean),'At least one rate is required')
})
const audit={by:z.string().max(255),at:z.iso.datetime()}
const key={job:z.string().regex(/^\d{5}$/),rev:z.int().nonnegative()}
const master=basis.extend({...audit,id:z.int().positive(),decision:z.object({...audit,approved:z.boolean(),note:ref}).optional()})
export const orderSchema=z.object({
 po:ref,offer:ref,delivery:z.string().trim().max(160),warranty:z.string().trim().max(160),
 terms:z.string().trim().max(900),charges:money,
 items:z.array(z.object({tag:ref.max(64),qty:z.int().min(1).max(10000),unit:money})).min(1).max(250)
})
export const steps=['Drawing submitted','Comments received','Drawing revised','Drawing review accepted','Planning checked','Contract checked'] as const
const milestone=z.object({step:z.enum(steps),reference:ref,owner:ref,due:z.iso.date(),note:ref})
export const deskCommand=z.discriminatedUnion('kind',[
 basis.extend({kind:z.literal('propose')}).strict(),
 z.object({kind:z.literal('decide'),id:z.int().positive(),approved:z.boolean(),note:ref}).strict(),
 z.object({kind:z.literal('apply'),id:z.int().positive()}).strict(),
 z.object({kind:z.literal('compare'),order:orderSchema,owner:ref,due:z.iso.date(),file:ref}).strict(),
 milestone.extend({kind:z.literal('milestone')}).strict()
])
export const deskSchema=z.object({
 masters:z.array(master).max(100).default([]),
 applications:z.array(z.object({...audit,...key,id:z.int().positive()})).max(400).default([]),
 orders:z.array(z.object({...audit,...key,order:orderSchema,file:ref,issues:z.int().nonnegative()})).max(60).default([]),
 tracking:z.array(milestone.extend({...audit,...key})).max(500).default([])
})
export type Desk=z.infer<typeof deskSchema>
export type Master=Desk['masters'][number]
export type Order=z.infer<typeof orderSchema>
export type DeskCommand=z.infer<typeof deskCommand>
