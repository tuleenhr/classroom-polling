import "./OrderingQuestion.css"

import {SortableContext, verticalListSortingStrategy} from "@dnd-kit/sortable"
import { SortableItem } from "./SortableItem"

export const OrderingQuestion = ({sortableItems, onRemove, onChange}) => {
    return (
        <div className="ordering">
            <SortableContext items={sortableItems} strategy={verticalListSortingStrategy}>
                {sortableItems.map((sortableItem, index) => (
                    <SortableItem id={sortableItem.id} title={sortableItem.title} key={sortableItem.id} placeholder={`Item ${index + 1}`} onRemove={onRemove} onChange={onChange}/>
                ))}

            </SortableContext>
        </div>
    )
}