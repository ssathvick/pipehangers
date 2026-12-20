import {type Product,books,documents,files,type Book} from './catalog.ts'
import {illustration} from './illustrations.ts'
import published from './published-listings.json' with {type:'json'}

export type Role='designer'|'manager'
export type State='published'|'hidden'|'archived'
export type Action='add'|'edit'|'hide'|'archive'|'restore'
export type Attribute={label:string,value:string}
export type Entry=Product & {revision:number,visibility:State,model:string,custom:boolean,hasReference:boolean,attributes:Attribute[]}
export type Proposal={
 id:string,product_id:string,base:number,action:Action,previous:Entry|null,proposed:Entry,
 submitted_at:number,author:string,reason:string,status:'pending'|'approved'|'returned'|'withdrawn',
 reviewed_at:number|null,reviewer:string|null,feedback:string|null
}
export const bookLengths=Object.fromEntries(books.map(b=>[b,documents.find(d=>d.file===files[b]+'.pdf')!.count])) as Record<Book,number>
// Only public catalogue fields are distributed. Every independent database
// starts its own review history at version zero, including added families.
export const initialEntries=published.map(p=>({...p,revision:0} as Entry))
export function illustrate(p:Entry):Product{
 const template=illustration(p.model)
 if(!template)return {...p,id:'missing-illustration'}
 return {...p,id:template.id,img:template.img}
}
export function editable(p:Entry){
 const {name,cat,code,description,spec,model,attributes,book,start,end,hasReference}=p
 return {name,cat,code,description,spec,model,attributes,book,start,end,hasReference}
}
export const stateNames={published:'Published',hidden:'Hidden',archived:'Archived'}
export const verbs={add:'Add',edit:'Edit',hide:'Hide',archive:'Archive',restore:'Publish again'}

