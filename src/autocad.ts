import {cadText,geometry,type CadEntity} from './cad.ts'
import type {Design} from './drawing.ts'

// Project text is quoted data only. No eval, file access or persistent setup.
function data(e:CadEntity){
 const point=(x:number,y:number)=>{
  if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Invalid coordinate')
  return '('+x.toFixed(8)+' '+y.toFixed(8)+' 0.0)'
 }
 const values=e.type==='LINE'?point(e.u,e.v):e.h.toFixed(8)+' '+JSON.stringify(cadText(e.s))
 return '  ('+JSON.stringify('PHS-'+e.layer)+' '+point(e.x,e.y)+' '+values+')'
}
export function autoLisp(d:Design){
 const all=geometry(d),frame=(e:CadEntity)=>['DIM','FRAME'].includes(e.layer)
 const lines=[
 '; PHS CAD / review geometry / mm / WCS XY. APPLOAD, then PHSINSERT or PHSFRAME.',
 '; PHSCOPY copies the most recent insertion with its base point.',
 '(defun phs:draw (records / r fields p)',
 ' (foreach r records',
 '  (setq p (mapcar (quote +) phs:base (cadr r)))',
 '  (setq fields (list (cons 8 (car r)) (cons 10 p)))',
 '  (if (listp (caddr r))',
 '   (setq fields (cons (cons 0 "LINE") (append fields (list (cons 11 (mapcar (quote +) phs:base (caddr r)))))))',
 '   (setq fields (cons (cons 0 "TEXT") (append fields (list (cons 40 (caddr r)) (cons 1 (cadddr r)))))))',
 '  (if (entmake fields) (ssadd (entlast) phs:last) (setq failed (1+ failed)))',
 ' ))',
 '(defun phs:place (sheet / pos failed)',
 ' (cond',
 '  ((or (/= 4 (getvar "INSUNITS")) (/= 1 (getvar "TILEMODE")))',
 '   (prompt "\\nUse millimetre model space (INSUNITS 4). No insertion made."))',
 '  ((setq pos (getpoint "\\nPHS base point: "))',
 '   (setq phs:base (trans pos 1 0) phs:last (ssadd) failed 0)'
 ]
 for(const withFrame of [false,true]){
  const entities=all.filter(e=>frame(e)===withFrame)
  if(withFrame)lines.push('   (if sheet (progn')
  for(let i=0;i<entities.length;i+=100)lines.push('   (phs:draw (quote (',...entities.slice(i,i+100).map(data),'   )))')
  if(withFrame)lines.push('   ))')
 }
 return [...lines,
 '   (prompt (strcat "\\nPHS: " (itoa (sslength phs:last)) " entities at 1:1 mm. Failed: " (itoa failed) ". Review only."))',
 '  )) (princ))',
 '(defun c:PHSINSERT () (phs:place nil))',
 '(defun c:PHSFRAME () (phs:place T))',
 '(defun c:PHSCOPY ()',
 ' (if (and phs:last (> (sslength phs:last) 0))',
 '  (command "_.COPYBASE" "_non" (trans phs:base 0 1) phs:last "")',
 '  (prompt "\\nRun PHSINSERT or PHSFRAME first.")) (princ))',
 '(prompt "\\nPHS CAD ready. PHSINSERT / PHSFRAME / PHSCOPY. Review only.")',
 '(princ)',''].join('\r\n')
}

