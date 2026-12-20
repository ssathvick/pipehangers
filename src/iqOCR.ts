import {createWorker,OEM,PSM} from 'tesseract.js'
import type {Grid} from './iqValidation'
import {columns} from './iqFiles'

export async function ocr(file:File,pageNo:number,progress:(s:string)=>void,matrix=false){
 if(file.size>24e6)throw Error('Limit scans to 24 MB.')
 let source:File|HTMLCanvasElement=file
 if(/\.pdf$/i.test(file.name)){
  const pdf=await import('pdfjs-dist')
  pdf.GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const task=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false} as any)
  try{
   const doc=await task.promise
   if(!Number.isInteger(pageNo)||pageNo<1||pageNo>doc.numPages)throw Error('Choose a page from 1 to '+doc.numPages)
   const page=await doc.getPage(pageNo),raw=page.getViewport({scale:1})
   if(matrix&&Math.abs(raw.width/raw.height-842/1191)>.002)throw Error('Use an uncropped portrait PJ0711 four-column drawing.')
   const viewport=page.getViewport({scale:matrix?4900/raw.width:Math.min(3,3000/Math.max(raw.width,raw.height))})
   const canvas=document.createElement('canvas')
   canvas.width=matrix?1620:viewport.width;canvas.height=matrix?1110:viewport.height
   await page.render({canvas,viewport,transform:matrix?[1,0,0,1,-700,-2220]:undefined}).promise
   source=canvas
  }finally{await task.destroy()}
 }else{
  const bitmap=await createImageBitmap(file)
  const pixels=bitmap.width*bitmap.height
  bitmap.close()
  if(pixels>20000000)throw Error('Reduce the image to 20 megapixels for local OCR.')
 }
 progress('Preparing local English OCR…')
 const base=location.origin+'/iq-ocr'
 const worker=await new Promise<Awaited<ReturnType<typeof createWorker>>>((resolve,reject)=>{
  let expired=false
  const failed=()=>{expired=true;clearTimeout(timer);reject(Error('Could not start local OCR. Check the language files and retry.'))}
  const timer=setTimeout(failed,30000)
  createWorker('eng',OEM.LSTM_ONLY,{
   workerPath:base+'/worker.min.js',corePath:base+'/tesseract-core-lstm.wasm.js',langPath:base,
   errorHandler:failed,cacheMethod:'none',logger:p=>progress(p.status+' '+Math.round(p.progress*100)+'%')
  }).then(w=>{clearTimeout(timer);if(expired)void w.terminate();else resolve(w)},failed)
 })
 try{
  if(matrix&&source instanceof HTMLCanvasElement)return await tableOCR(source,worker,progress)
  const {data}=await worker.recognize(source)
  return {text:data.text,confidence:data.confidence}
 }finally{await worker.terminate()}
}
// Locate the ruled grid in the PJ0711 four-support drawing. Reject other layouts.
async function tableOCR(source:HTMLCanvasElement,worker:Awaited<ReturnType<typeof createWorker>>,progress:(s:string)=>void){
 const {width,height}=source,ctx=source.getContext('2d')!,pixels=ctx.getImageData(0,0,width,height).data
 const lines=(horizontal:boolean)=>{
  const bands:number[]=[]
  for(let a=0;a<(horizontal?height:width);a++){
   let black=0
   for(let b=0;b<(horizontal?width:height);b+=3){
    if(pixels[(horizontal?a*width+b:b*width+a)*4]<150)black++
   }
   if(black*3>(horizontal?width:height)*.8){
    if(a-(bands.at(-1)??-10)>8)bands.push(a)
    else bands[bands.length-1]=a
   }
  }
  return bands
 }
 const y=lines(true),x=lines(false).slice(-5)
 if(y.length!==20||x.length!==5||x.some((v,i)=>Math.abs(v-(519+267*i))>14)||y.some((v,i)=>Math.abs(v-(20+56.2*i))>10))throw Error('Expected PJ0711 grid not found. Check the page, orientation and drawing revision.')
 const evidence:Grid=[['Support column','Drawing field','OCR text','Confidence %']]
 const labels=['Support tag','Analysis node','Quantity','Type','Model','Rate N/cm','Vertical mm','Horizontal mm','Hot N','Cold N','Variation','DN','Material','Temperature C','Height mm','Insulation mm']
 const rows=[columns.join('\t')],crop=document.createElement('canvas')
 let sum=0
 for(let i=0;i<4;i++){
  const values:string[]=[]
  for(const k of [0,2,3,4,5,6,7,8,9,11,13,14,15]){
   progress('Reading drawing column '+(i+1)+' of 4 · '+labels[k])
   const w=x[i+1]-x[i]-13,h=y[k+2]-y[k+1]-13
   crop.width=w+20;crop.height=h+20
   const c=crop.getContext('2d')!
   c.fillStyle='white';c.fillRect(0,0,crop.width,crop.height)
   c.drawImage(source,x[i]+5,y[k+1]+5,w,h,10,10,w,h)
   await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_LINE,tessedit_char_whitelist:k===0?'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-':k===3||k===4?'ABCDEFGHIJKLMNOPQRSTUVWXYZ-':k===2?'0123456789NO.':'0123456789+-.'})
   const {data}=await worker.recognize(crop)
   const value=data.text.trim().replace(/\s+/g,'')
   evidence.push([i+1,labels[k],value,data.confidence])
   values[k]=value;sum+=data.confidence
  }
  const v=values
  rows.push([v[0],v[2].match(/^\d+/)?.[0]||'',v[3]==='VARIABLE'?'Variable':'CHECK',/^FIG-?A$/.test(v[4])?'F1':'CHECK',v[8],v[6],v[11],v[13],v[15],v[14],'',v[7],'','',v[9],/^\d+(\.\d+)?$/.test(v[5])?Number(v[5])/10:'CHECK'].join('\t'))
 }
 return {text:rows.join('\n'),evidence,image:source.toDataURL('image/png'),confidence:Math.round(sum/(evidence.length-1))}
}
