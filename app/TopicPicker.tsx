"use client";

import { useId, useRef, useState } from "react";
import { BookOpen, ChevronRight, Search, Shuffle, X } from "lucide-react";
import { topicNames, topics } from "../lib/topics";
import { useLanguage } from "./locale";
import "./topics.css";

const simplify = (text:string)=>text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

export function TopicPicker({ choose, current }: {choose:(id:number)=>void;current?:number}) {
  const {es,l} = useLanguage();
  const [query,search] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const id=useId();
  const filtered = topics.map((topic,i)=>({...topic, i})).filter(topic=>simplify([...topic.title,...topicNames[topic.group]].join(" ")).includes(simplify(query)));
  function pick(i:number){
    ref.current?.close();
    choose(i);
  }
  const eligible = filtered.filter(item=>item.i!==current);
  return <>
    <button type="button" className="browse-topics" onClick={()=>{
      search("");
      ref.current?.showModal();
      if (ref.current) ref.current.scrollTop=0;
    }} aria-haspopup="dialog">
      <BookOpen aria-hidden="true"/>
      {current === undefined ? l(`Browse all ${topics.length} topics`,`Ver los ${topics.length} temas`) : l("Choose another topic", "Elegir otro tema")}
      <ChevronRight aria-hidden="true"/>
    </button>
    <dialog ref={ref} className="topic-picker" aria-labelledby={id}>
      <div className="topic-header">
        <h2 id={id}>{l("Practice by topic", "Práctica por tema")}</h2>
        <button type="button" aria-label={l("Close topics","Cerrar temas")} onClick={()=>ref.current?.close()}><X aria-hidden="true"/></button>
      </div>
      <p>{l("Find the first misstep in a sample worksheet. Fix it to unlock three new problems.", "Encuentra el primer error en una hoja de ejemplo. Corrígelo para desbloquear tres problemas.")}</p>
      <div className="topic-search" onKeyDown={event=>{
        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          ref.current?.close();
        }
      }}>
        <label><Search aria-hidden="true"/><input type="search" value={query} aria-label={l("Search topics","Buscar temas")} placeholder={l("Search topics","Buscar temas")} onChange={event=> search(event.target.value)} /></label>
        <button type="button" disabled={!eligible.length} onClick={()=>pick(eligible[Math.floor(Math.random()*eligible.length)].i)}>
          <Shuffle aria-hidden="true"/>{l("Surprise me","Al azar")}
        </button>
      </div>
      {topicNames.map((name,group)=>{
        const items=filtered.filter(item=>item.group===group);
        if (!items.length) return null;
        return <section key={group}>
          <h3>{name[es?1:0]}</h3>
          <div className="topic-options">
            {items.map(({title,i})=><button type="button" key={i} onClick={()=>pick(i)}>
              {title[es?1:0]} <ChevronRight aria-hidden="true" />
            </button>)}
          </div>
        </section>;
      })}
      {!filtered.length && <p role="status">{l("No matching topics. Try a shorter search.", "No hay coincidencias. Prueba una búsqueda más corta.")}</p>}
    </dialog>
  </>;
}

export function FirstGuess({ work, guess, choose, index }: {
  work:string[]; guess?:number; choose:(i:number | undefined)=>void; index?:number;
}) {
  const {l} = useLanguage();
  const id = useId();
  if (index !== undefined) {
    if (guess === undefined) return null;
    return <div className="first-guess" role="status">
      <strong>{guess === index ? l("You spotted it.", "Lo identificaste.") :
        l("Compare your prediction", "Compara tu predicción")}</strong>
      <p>{guess === index
        ? (index === -1 ? l("What stays the same from line to line?", "¿Qué se conserva de una línea a otra?") :
          l("What would you ask someone who made this change?", "¿Qué le preguntarías a quien hizo este cambio?"))
        : index === -1 ? l("These steps agree. Can you explain why your choice works?", "Los pasos concuerdan. ¿Por qué funciona tu elección?") :
        guess === -1 ? l(`You expected every step to agree. What changed at step ${index+1}?`, `Esperabas que todos los pasos concordaran. ¿Qué cambió en el paso ${index+1}?`) :
        l(`You picked step ${guess+1}. What is different about step ${index+1}?`,`Elegiste el paso ${guess+1}. ¿Qué cambia en el paso ${index+1}?`)}</p>
    </div>;
  }
  if (work.length < 2 || work.length > 5 || work.some(line=>!line.trim())) return null;
  return <div className="first-guess">
    <strong id={id}>{l("Where would you pause first?", "¿Dónde te detendrías primero?")}</strong>
    <p>{l("Optional · Make a prediction before checking.", "Opcional · Haz una predicción antes de revisar.")}</p>
    <div role="group" aria-labelledby={id}>
      {[...work.map((_,i)=>i), -1].map(i=><button key={i} type="button" aria-pressed={guess === i} onClick={()=>choose(guess === i ? undefined : i)}>
        {i<0 ? l("All agree", "Todo concuerda") : l(`Step ${i+1}`,`Paso ${i+1}`)}
      </button>)}
    </div>
  </div>;
}
