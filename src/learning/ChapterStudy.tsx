import { BookOpen } from 'lucide-react'
import { DataGrid } from '../editors'
import { lessons } from './chapters'

export function ChapterStudy({chapter}:{chapter:number}){
 return <details className="chapter-study panel" id="chapter-study">
  <summary><BookOpen size={17}/> Chapter {String(chapter).padStart(2,'0')} 사전 개념 학습</summary>
  <div className="chapter-study-content">
   {lessons[chapter].map(lesson=><section key={lesson.title} className="lesson">
    <h2>{lesson.title}</h2>
    <dl className="lesson-facts">
     <div><dt>왜 필요한가요?</dt><dd>{lesson.why}</dd></div>
     <div><dt>쉬운 정의</dt><dd>{lesson.definition}</dd></div>
     <div><dt>일상생활 비유</dt><dd>{lesson.analogy}</dd></div>
    </dl>
    <figure><figcaption>{lesson.example.caption}</figcaption><DataGrid columns={lesson.example.columns} rows={lesson.example.rows}/></figure>
    <dl className="lesson-facts">
     <div><dt>동작 원리</dt><dd>{lesson.how}</dd></div>
     <div><dt>헷갈리는 개념</dt><dd>{lesson.compare}</dd></div>
     <div><dt>SAP·ABAP 실무</dt><dd>{lesson.practice}</dd></div>
     <div className="task"><div><dt>핵심 요약</dt><dd>{lesson.takeaway}</dd></div></div>
    </dl>
   </section>)}
  </div>
 </details>
}
