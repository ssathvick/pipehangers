export const approvedDemo='6adbf732-dff3-4377-90f4-4facddfb80e5'
const raw=typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('demo')
// Decide once per page. All hash navigation and sign-in use this same workspace.
export const demoId=raw===null?'':/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(raw)?raw:'workbook'
export const demoHref=(id='workbook')=>'/?demo='+id+'#manage/engineering'
export async function workspaceFetch(path:string,init:RequestInit={}){
 if(!demoId)return fetch(path,init)
 if(!path.startsWith('/api/'))throw Error('Invalid demo request.')
 const headers=new Headers(init.headers)
 headers.set('X-PHS-Simulation','workbook-v1')
 const r=await fetch('/api/demo/'+demoId+'/'+path.slice(5),{...init,headers,redirect:'error',cache:'no-store'})
 if(r.ok&&(r.headers.get('X-PHS-Simulation')!=='workbook-v1'||r.headers.get('X-PHS-Demo')!==demoId))throw Error('Unable to verify this demo session. Reload the page.')
 return r
}
