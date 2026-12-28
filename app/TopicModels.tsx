"use client";

import { useState, type ReactNode } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { useLanguage } from "./locale";
import { Prompt } from "./ModelPrompt";

export const topicModels: [number,{name:string[]; Board:()=>ReactNode}][] = [
  [6, {name:["Factor chains","Cadenas de factores"],Board:FactorChain}],
  [7, {name:["Measuring strip","Tira de medidas"],Board:MeasuringStrip}],
  [9, {name:["Hundred grid","Cuadrícula de cien"],Board:HundredGrid}],
  [10, {name:["Product grid","Tabla de productos"],Board:ProductGrid}],
  [11, {name:["Overlapping strips","Tiras superpuestas"],Board:Overlap}],
  [12, {name:["Mirror points","Puntos simétricos"],Board:MirrorPoints}],
  [13, {name:["Fair shares","Reparto justo"],Board:Shares}],
  [14, {name:["Ratio table","Tabla de razones"],Board:RatioTable}],
  [15, {name:["Tiles and edges","Baldosas y bordes"],Board:Edges}],
  [16, {name:["Undo a move","Invertir un cambio"],Board:Inverse}],
];

function Choices({options,choice,choose}: {options:string[];choice:number;choose:(n:number)=>void}){
  return <div className="model-choices">{options.map((text,i)=>
    <button type="button" key={i} aria-pressed={choice===i} onClick={()=>choose(i)}>{text}</button>)}</div>;
}

function FactorChain(){
  const {l}=useLanguage();
  const [mode,select]=useState(-1);
  return <Prompt changed={mode!==-1} matched={mode===0}
    retry={l("Making copies repeats an entire power. Where would you see parentheses for that?", "Hacer copias repite una potencia completa. ¿Dónde verías paréntesis para eso?")}
    reflection={l("Every original factor is still present once. How would you count the factors in your line?", "Cada factor original sigue apareciendo una vez. ¿Cómo contarías los factores en tu paso?")}>
    <p>{l("Two powers with the same base are multiplied. Which arrangement keeps every factor once?", "Se multiplican dos potencias con la misma base. ¿Qué opción conserva cada factor una vez?")}</p>
    <div className="chain-model">
      <b>p² · p⁴</b>
      <div aria-hidden="true" data-stack={mode===1}>
        {(mode===1 ? [4,4] : [2,4]).map((length,i)=><span key={i}>
          {Array.from({length},(_,j)=><i key={j}>p</i>)}
        </span>)}
      </div>
    </div>
    <Choices options={[l("Join the chains","Unir las cadenas"),l("Repeat a chain","Repetir una cadena")]} choice={mode} choose={select}/>
  </Prompt>;
}

function MeasuringStrip(){
  const {l}=useLanguage();
  const [length,change]=useState(0);
  return <Prompt changed={length>0} matched={length===2}
    retry={l("Each small piece is one third. Does your group cover the requested length?", "Cada parte pequeña es un tercio. ¿Tu grupo cubre la longitud indicada?")}
    reflection={l("You marked one group. When you divide, what are you counting?", "Marcaste un grupo. Al dividir, ¿qué cuentas?")}>
    <p>{l("Each bar is one whole. Mark a single group of two thirds, starting on the left.", "Cada barra es un entero. Marca un grupo de dos tercios desde la izquierda.")}</p>
    <div className="measure-bars" aria-hidden="true">{[0,1].map(i=><div key={i}>{[0,1,2].map(j=><span key={j} data-active={i*3+j<length}/>)}</div>)}</div>
    <div className="model-choices">
      <button type="button" disabled={length===0} aria-label={l("Remove a piece","Quitar una parte")} onClick={()=>change(length-1)}><Minus/></button>
      <span aria-live="polite">{l("Pieces","Partes")} · {length}</span>
      <button type="button" disabled={length===6} aria-label={l("Add a piece","Añadir una parte")} onClick={()=>change(length+1)}><Plus/></button>
    </div>
  </Prompt>;
}

function HundredGrid(){
  const {l}=useLanguage();
  const [rows,change]=useState(0);
  return <Prompt changed={rows!==0} matched={rows===4}
    retry={l("Count the squares in each row. What part of the full grid have you shaded?", "Cuenta los cuadros de cada fila. ¿Qué parte de la cuadrícula sombreaste?")}
    reflection={l("The whole grid represents one whole. How does the percent sign change the size of a number?", "La cuadrícula completa es un entero. ¿Cómo cambia el tamaño de un número el símbolo de porcentaje?")}>
    <p>{l("Shade 40% of this grid. Move one row at a time.", "Sombrea el 40% de la cuadrícula. Avanza una fila a la vez.")}</p>
    <div className="hundred-grid" aria-hidden="true">{Array.from({length:100},(_,i)=><span key={i} data-active={i<rows*10}/>)}</div>
    <div className="model-choices">
      <button type="button" disabled={!rows} aria-label={l("Unshade row","Quitar fila")} onClick={()=>change(rows-1)}><Minus/></button>
      <span aria-live="polite">{l(`${rows} rows of 10`,`${rows} filas de 10`)}</span>
      <button type="button" disabled={rows===10} aria-label={l("Shade row","Sombrear fila")} onClick={()=>change(rows+1)}><Plus/></button>
    </div>
  </Prompt>;
}

function ProductGrid(){
  const {l}=useLanguage();
  const [marked,change]=useState(0);
  const parts=["r","s"];
  return <Prompt changed={marked!==0} matched={marked===15}
    retry={l("Trace each row across the columns. Which pairings are still missing?", "Recorre las columnas de cada fila. ¿Qué parejas faltan?")}
    reflection={l("You paired both side lengths with each other. Where would each rectangle appear in your expansion?", "Combinaste los lados entre sí. ¿Dónde aparece cada rectángulo al desarrollar el producto?")}>
    <p>{l("The square has side r + s. Select every region inside it.", "El lado del cuadrado es r + s. Selecciona todas las regiones interiores.")}</p>
    <div className="product-grid">
      <span/>{parts.map(p=><i key={p}>{p}</i>)}
      {parts.map((row,i)=><div key={i}><i>{row}</i>{parts.map((col,j)=>{
        const mask=1<<(i*2+j);
        return <button key={j} type="button" aria-label={l(`Row ${row} column ${col}`,`Fila ${row} columna ${col}`)} aria-pressed={!!(marked&mask)} onClick={()=>change(marked^mask)}>
          {marked&mask ? <Check/> : <Plus/>}
        </button>;
      })}</div>)}
    </div>
  </Prompt>;
}

function Overlap(){
  const {l}=useLanguage();
  const [chosen,pick]=useState(-1);
  return <Prompt changed={chosen>=0} matched={chosen===1}
    retry={l("Trace the marked row and the marked column. Which cell belongs to both?", "Sigue la fila y la columna marcadas. ¿Qué celda pertenece a las dos?")}
    reflection={l("The overlap shows a part of a part. What counts the total number of small regions?", "La intersección representa una parte de otra. ¿Qué cuenta el total de regiones?")}>
    <p>{l("Select the part of the top row that also belongs to the middle column.", "Elige la parte de la fila superior que también pertenece a la columna central.")}</p>
    <div className="overlap-grid">
      {Array.from({length:6},(_,i)=><button key={i} type="button" aria-pressed={chosen===i}
        aria-label={l(`Row ${Math.floor(i/3)+1} column ${i%3+1}`,`Fila ${Math.floor(i/3)+1} columna ${i%3+1}`)}
        data-stripe={i%3===1} data-top={i<3} onClick={()=>pick(i)}>{chosen===i && <Check/>}</button>)}
    </div>
  </Prompt>;
}

function MirrorPoints(){
  const {l}=useLanguage();
  const [position,choose]=useState(0);
  return <Prompt changed={position!==0} matched={position===3}
    retry={l("Count the spaces from each point to zero. Do they match?", "Cuenta los espacios desde cada punto hasta cero. ¿Coinciden?")}
    reflection={l("The two points share a distance. Which part of your own line measures distance from zero?", "Ambos puntos comparten una distancia. ¿Qué parte de tu paso mide la distancia a cero?")}>
    <p>{l("Find the point to the right of zero that mirrors −3.", "Busca el punto a la derecha de cero que refleja a −3.")}</p>
    <svg viewBox="0 0 300 78" className="mirror-points" aria-hidden="true">
      <path d="M8 30H292"/>
      {Array.from({length:9},(_,i)=><g key={i}>
        <path d={`M${22+i*32} 24v12`}/>
        <text x={22+i*32} y={60}>{i-4}</text>
      </g>)}
      <circle cx={54} cy="30" r="8"/>
      {position>0 && <circle cx={150+position*32} cy="30" r="8"/>}
    </svg>
    <Choices options={["1","2","3","4"]} choice={position-1} choose={n=>choose(n+1)}/>
  </Prompt>;
}

function Shares(){
  const {l}=useLanguage();
  const [stacks,change]=useState([6,1,2]);
  const [from,pick]=useState(-1);
  function transfer(index:number){
    if(from===-1) { if(stacks[index]) pick(index); return; }
    if(from===index) { pick(-1); return; }
    change(stacks.map((count,i)=>count+Number(i===index)-Number(i===from)));
    pick(-1);
  }
  return <Prompt changed={stacks.join()!=="6,1,2" && from===-1} matched={stacks.every(x=>x===stacks[0])}
    retry={l("Which stack could give a tile to another stack?", "¿Qué pila puede dar una ficha a otra?")}
    reflection={l("Every stack has an equal share. How many groups share the total in your own line?", "Cada pila tiene la misma cantidad. ¿Cuántos grupos comparten el total en tu paso?")}>
    <p>{l("Make the stacks equal. Choose a stack to take one tile from, then choose its destination.", "Iguala las pilas. Elige una para quitar una ficha y después elige su destino.")}</p>
    <div className="share-model">
      {stacks.map((count,i)=><button key={i} type="button" disabled={from===-1&&!count} aria-pressed={from===i} aria-label={l(`Stack ${i+1}, ${count} tiles`,`Pila ${i+1}, ${count} fichas`)} onClick={()=>transfer(i)}>
        {Array.from({length:count},(_,j)=><span key={j}/>)}<b>{count}</b>
      </button>)}
    </div>
    <span aria-live="polite" className="share-caption">{from<0 ?
      l("Choose a starting stack","Elige la pila inicial") : l(`Move one tile from stack ${from+1}. Choose a different stack.`,`Mueve una ficha de la pila ${from+1}. Elige otra pila.`)}</span>
    {from>=0 && <button type="button" className="share-cancel" onClick={()=>pick(-1)}>{l("Cancel move","Cancelar movimiento")}</button>}
  </Prompt>;
}

function RatioTable(){
  const {l}=useLanguage();
  const [choice,pick]=useState(-1);
  const actions=["+ k","× k","÷ k"];
  const result=choice<0?"?":choice===0?"b + k":choice===1?"bk":"b / k";
  return <Prompt changed={choice!==-1} matched={choice===1}
    retry={l("Does the second row use the same multiplier as the first?", "¿Se usa el mismo factor en ambas filas?")}
    reflection={l("Both quantities change by the same factor. How does your ratio grow?", "Ambas cantidades cambian por el mismo factor. ¿Cómo cambia tu razón?")}>
    <p>{l("One row is scaled by a factor k. Which move keeps the columns proportional?", "Una fila se multiplica por k. ¿Qué cambio mantiene la proporción de las columnas?")}</p>
    <div className="ratio-model">
      <i>a</i><span>× k →</span><i>ak</i>
      <i>b</i><span>{actions[choice] ?? "?"} →</span><i>{result}</i>
    </div>
    <Choices options={actions} choice={choice} choose={pick}/>
  </Prompt>;
}

function Edges(){
  const {l}=useLanguage();
  const [mode,select]=useState(-1);
  return <Prompt changed={mode!==-1} matched={mode===1}
    retry={l("Would those tiles tell you how long a fence needs to be?", "¿Las baldosas te dicen cuánto debe medir una cerca?")}
    reflection={l("You marked the boundary. Does your worksheet ask about that boundary or the space inside?", "Marcaste el borde. ¿Tu hoja pregunta por el borde o por el espacio interior?")}>
    <p>{l("Show the part of a garden that a fence would follow.", "Indica la parte de un jardín que seguiría una cerca.")}</p>
    <div className="garden-model" aria-hidden="true" data-edge={mode===1}>{Array.from({length:18},(_,i)=><span key={i} data-active={mode===0}/>)}</div>
    <Choices options={[l("Shade tiles","Sombrear baldosas"),l("Trace edge","Trazar borde")]} choice={mode} choose={select}/>
  </Prompt>;
}

function Inverse(){
  const {l}=useLanguage();
  const [choice,pick]=useState(-1);
  const actions=["+ p","− p","× p"];
  return <Prompt changed={choice!==-1} matched={choice===1}
    retry={l("Imagine adding some tiles. How could you return to the original pile?", "Imagina que añades fichas. ¿Cómo puedes volver a la cantidad inicial?")}
    reflection={l("That move undoes the first one. How could you check your calculation in reverse?", "Ese cambio deshace el primero. ¿Cómo comprobarías tu cálculo a la inversa?")}>
    <p>{l("Which second operation always gets back to the starting amount?", "¿Qué segunda operación siempre te devuelve a la cantidad inicial?")}</p>
    <div className="undo-model"><i>x</i>→<b>+ p</b>→<b>{actions[choice] ?? "?"}</b>→<i>x</i></div>
    <Choices options={actions} choice={choice} choose={pick}/>
  </Prompt>;
}
