// The examples use a reserved address and masked recovery codes.
const accountImages={
 'acct-login':[476,543],'acct-register':[476,445],'acct-email-code':[480,510],
 'acct-set-password':[480,296],'acct-save':[476,438],'acct-verify':[480,248],
 'acct-confirm':[495,434],'acct-reset':[480,497],'acct-reset-code':[480,510],
 'acct-new-password':[480,296],'acct-replace':[480,529],'acct-updated':[480,611],
 'acct-backup':[480,594]
}
const accountTopics=[
 ['account','Sign in'],['registration','Create account','register'],
 ['verification','Verify email','verify'],['password-reset','Reset password','reset']
]
function accountNav(activeId){
 if(activeId&&!accountTopics.some(([id])=>id===activeId))return ''
 const pages=accountTopics.map(([id,label])=>'<a href="#'+id+'" '+(id===activeId?'aria-current="page"':'')+'>'+label+'</a>').join('')
 const lesson=accountTopics.find(([id])=>id===activeId)?.[2]
 const practise=(id,title)=>'<a href="'+ext("projects/guide-"+id)+'" target="_blank" rel="noopener noreferrer">'+icons.Play+title+'</a>'
 const tour=lesson?practise(lesson,lesson==='verify'?'Practise existing account verification':'Start guided tour'):''
 return '<nav class="accountNav" aria-label="Account help">'+(activeId?'':'<strong>Account help</strong>')+
 '<div>'+pages+'</div>'+(tour?'<div class="accountTry">'+tour+(lesson==='reset'?practise('backup','Practise backup recovery'):'')+'</div><small>Practice uses sample screens. No emails are sent and no account changes are made.</small>':'')+'</nav>'
}
