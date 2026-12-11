import "./SortableItem.css"
import { useSortable } from "@dnd-kit/sortable"
import {CSS} from "@dnd-kit/utilities"

export const SortableItemReadOnly = ({id, title, disabled = false}) => {
    const {attributes, listeners, setNodeRef, transform, transition} = useSortable({id, disabled})

    const style = {
        transition,
        transform: CSS.Transform.toString(transform),
    }

    return (
        <div ref={setNodeRef} {...attributes} {...listeners} style={style} className="sortableItem">
            <div className={`sortableItem-display ${disabled ? 'sortableItem-display-disabled' : ''}`}>
                {title}
            </div>
        </div>
    )
}
