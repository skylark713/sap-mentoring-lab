import { ArrowRight } from 'lucide-react'
import type { Design } from './bank/schema'

export function DesignDiagram({design}:{design:Design}){
 return <div className="design-diagram">
  <div className="design-tables">{design.entities.map(entity=><section key={entity.name}>
   <h4>{entity.name}</h4>
   <ul>{entity.fields.map(field=>{
    const foreign=design.relations.some(r=>r.child===entity.name&&Object.hasOwn(r.mapping,field))
    return <li key={field}><code>{field}</code>{entity.keys.includes(field)&&<span className="field-badge">PK</span>}{foreign&&<span className="field-badge fk-badge">FK</span>}</li>
   })}</ul>
   {entity.unique?.map(group=><small key={group.join()}>UNIQUE · {group.join(' + ')}</small>)}
  </section>)}</div>
  {design.relations.length>0&&<ul className="design-links">{design.relations.map(r=><li key={r.child+'-'+r.parent}>
   <b>{r.child}</b><ArrowRight size={15} aria-label="참조"/><b>{r.parent}</b><span className="field-badge">{r.cardinality}</span>
   <small>{Object.entries(r.mapping).map(([a,b])=>a+' → '+b).join(' · ')}</small>
  </li>)}</ul>}
 </div>
}
