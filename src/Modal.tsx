import { useEffect,useRef,type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Modal({label,close,children,wide=false,actions}:{label:string;close:()=>void;children:ReactNode;wide?:boolean;actions?:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const dialog=ref.current!
  const trigger=document.activeElement
  dialog.showModal()
  return ()=>{
   dialog.close()
   if(trigger instanceof HTMLElement&&trigger.isConnected) trigger.focus({preventScroll:true})
  }
 },[])
 return <dialog ref={ref} className={wide?'wide-modal':undefined} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}} aria-label={label}>
  <div className="modal-head"><h2>{label}</h2><div className="inline-actions">{actions}<button className="icon-btn" aria-label="닫기" onClick={close}><X size={20}/></button></div></div>
  {children}
 </dialog>
}
