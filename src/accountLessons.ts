export type Topic='register'|'verify'|'reset'|'backup'

type Step=[image:string,top:number,box:[number,number,number,number],action:string,hint:string]
type Lesson={title:string,intro:string,guide:string,steps:Step[],question:string,choices:string[],answer:number,why:string}

const forgot:Step=['login',244,[330,328,139,40],'Forgot password?','Start on the sign-in screen. Choose Forgot password? below the password field.']
const save:Step=['save',146,[24,245,220,57],'Copy recovery code','In the real form, copy the new recovery code into a password manager before you continue. It appears only once.']
const password='Use a unique phrase of at least 15 characters. Enter it again in Confirm password.'
export const accountLessons:Record<Topic,Lesson>={
 register:{
  title:'Create an account',intro:'From your email address to My projects.',guide:'registration',
  steps:[
   ['login',250,[228,442,133,42],'Create account','On the sign-in page, look below the orange Sign in button. Choose Create account for a new client login.'],
   ['register',128,[24,282,443,57],'Send verification code','Use an address you can open now. Choose Send verification code and leave this tab open.'],
   ['email-code',218,[26,356,443,56],'Email code','Open “Verify your PHS email address” from info@pipehangers.co.in. Use the latest eight digits within ten minutes. Tap the sample field to practise.'],
   ['set-password',4,[26,36,443,52],'New password',password],
   ['set-password',4,[26,223,443,57],'Verify and create account','Check both password fields match. This action verifies your address and creates your private account. Look for a welcome email.'],
   save,
   ['save',146,[24,319,443,57],'Continue to your projects','Return to My projects to open PHS Draw or PHS CAD. Your administrator assigns any staff permissions separately.']
  ],
  question:'Which code should you store for future recovery?',choices:['The eight digits in the email','The separate code shown after registration'],answer:1,
  why:'The eight digits expire in ten minutes. Store the separate recovery code privately.'
 },
 verify:{
  title:'Verify an existing email',intro:'Enable resets for an older account.',guide:'verification/s1',
  steps:[
   ['login',203,[24,377,443,57],'Sign in','Sign in with your existing PHS account and open My projects. If you verified your email during registration, you can skip this tour.'],
   ['verify',0,[24,188,108,41],'Verify email','Find Enable email password resets and check the address. Choose Verify email while you are signed in.'],
   ['confirm',112,[27,193,431,50],'Email code','Open “Confirm your PHS email address”. Use the most recent eight digits. If needed, wait a minute before requesting a replacement.'],
   ['confirm',112,[27,246,140,50],'Confirm email','Submit the code on the same signed-in page. The verification panel disappears. Your projects and saved recovery code stay with the account.']
  ],
  question:'You requested a second email code. Which one will work?',choices:['Only the most recent code','Either code for ten minutes'],answer:0,
  why:'A new request replaces the previous code for that action.'
 },
 reset:{
  title:'Reset a password by email',intro:'Use a verified mailbox and sign back in.',guide:'password-reset',
  steps:[
   forgot,
   ['reset',158,[24,284,445,57],'Send reset code','Enter the verified address on the account. Request the reset code and check that mailbox.'],
   ['reset-code',218,[26,356,443,56],'Email code','Find “Reset your PHS password” from info@pipehangers.co.in. Use the latest eight digits within ten minutes.'],
   ['new-password',4,[26,36,443,52],'New password',password],
   ['new-password',4,[26,223,443,57],'Reset password','Save open work first. Resetting ends existing sessions and disconnects linked desktop drawings. Your cloud projects stay in place.'],
   ['replace',233,[26,334,220,57],'Copy recovery code','Save the replacement recovery code securely. Discard the old one. Expect a password change notice.'],
   ['replace',233,[26,408,443,57],'Back to sign in','After saving the replacement, return to the sign-in form.'],
   ['updated',314,[26,444,443,57],'Sign in','Use the same email and your new password. Reopen a saved project, then reconnect any desktop links you need.']
  ],
  question:'What happens to existing desktop pairings after a reset?',choices:['They continue automatically','You need to reconnect them'],answer:1,
  why:'A password reset ends previous sessions and CAD links. The saved projects remain available.'
 },
 backup:{
  title:'Use a saved recovery code',intro:'Recover access without an email code.',guide:'password-reset/s2',
  steps:[
   forgot,
   ['reset',198,[24,349,209,41],'Use a saved recovery code','Choose the separate link under Send reset code if you have the recovery code saved when you created or last recovered this account.'],
   ['backup',120,[26,245,443,55],'Recovery code','Use your account email and your latest saved recovery code. The eight digits from a verification email will not work here.'],
   ['backup',302,[26,521,443,57],'Reset password',password+' Previous sessions and CAD links will end.'],
   save,
   ['save',146,[24,319,443,57],'Continue to your projects','The old recovery code has been replaced. Continue to My projects. If the verification panel appears, verify your email for future resets.']
  ],
  question:'Where should you keep the replacement recovery code?',choices:['In a private password manager','In the project drawing'],answer:0,
  why:'Anyone with your recovery code and address could reset your password. Keep the code private.'
 }
}
