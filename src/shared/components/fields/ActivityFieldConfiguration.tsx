import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable';
import FormFieldPicker from './FormFieldPicker';
import FormFieldSettings from './FormFieldSettings';

export type FormFieldDraft = {
  fieldId: string;
  key: string;
  type: string;
  position: number;
  label: string;
  sourceName: string;
  helpText: string;
  required: boolean;
  optionIds: string[];
  options: Array<{ id: string; label: string }>;
};
export type ScreenField = {id:string;key:string;name:string;type:string;required?:boolean;options?:FormFieldDraft['options']};

export function newField(field:ScreenField,position:number):FormFieldDraft {
  const options=field.options??[];
  return {fieldId:field.id,key:field.key,type:field.type,position,label:field.name,sourceName:field.name,helpText:'',
    required:field.key==='SUMMARY'||!!field.required,optionIds:options.map(o=>o.id),options};
}

export default function ActivityFieldConfiguration({available,fields,onChange,caption='On this form'}:{
  available:ScreenField[];fields:FormFieldDraft[];onChange:(value:FormFieldDraft[])=>void;caption?:string
}){
  const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:8}}));
  const update=(rows:FormFieldDraft[])=>onChange(rows.map((row,position)=>({...row,position})));
  function reorder({active,over}:DragEndEvent){
    if(!over||active.id===over.id)return;
    const from=fields.findIndex(f=>f.fieldId===active.id),to=fields.findIndex(f=>f.fieldId===over.id);
    if(from>=0&&to>=0)update(arrayMove(fields,from,to));
  }
  const selected=fields.map(f=>f.fieldId);
  return <div className="ng-field-configuration">
    <FormFieldPicker available={available} selectedIds={selected} onAdd={f=>update([...fields,newField(f,fields.length)])}/>
    <div><h3 style={{fontSize:14,margin:'0 0 8px'}}>{caption} ({fields.length})</h3>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}>
        <SortableContext items={selected} strategy={verticalListSortingStrategy}>
          {fields.map((field,index)=>{
            const fixed=field.key==='SUMMARY'||available.some(f=>f.id===field.fieldId&&f.required);
            return <FormFieldSettings key={field.fieldId} field={field}
              onChange={next=>update(fields.map((r,i)=>i===index?{...next,required:fixed||next.required}:r))}
              onRemove={fixed?undefined:()=>update(fields.filter(r=>r.fieldId!==field.fieldId))}/>;
          })}
        </SortableContext>
      </DndContext>
    </div>
  </div>;
}
