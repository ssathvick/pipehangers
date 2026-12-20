import MsgReader from '@kenjiuno/msgreader'
self.onmessage=(e:MessageEvent<ArrayBuffer>)=>{
 try{
  const Reader=(MsgReader as unknown as {default?:typeof MsgReader}).default??MsgReader
  const reader=new Reader(e.data),m=reader.getFileData()
  if(m.error)throw Error('Invalid Outlook message.')
  const headers=(m.headers||'').replace(/\r?\n\s+/g,' ')
  const thread=headers.match(/^In-Reply-To:\s*(.+)$/im)?.[1]||m.messageId||headers.match(/^Message-ID:\s*(.+)$/im)?.[1]||''
  let total=0
  const files=(m.attachments||[]).slice(0,32).map((a,i)=>{
   const name=a.fileName||a.fileNameShort||'attachment-'+(i+1)
   try{
    const data=reader.getAttachment(a).content
    if((total+=data.byteLength)>24e6)throw Error()
    return new File([new Uint8Array(data)],name)
   }catch{return new File([],name)}
  })
  self.postMessage({files,omitted:Math.max(0,(m.attachments?.length||0)-32),contact:m.senderSmtpAddress||m.senderEmail||m.senderName||'',subject:m.subject||'',thread,body:m.body,html:m.bodyHtml||(m.html&&new TextDecoder().decode(m.html))})
 }catch{self.postMessage({error:'Could not read MSG. Export the original email as EML.'})}
}
