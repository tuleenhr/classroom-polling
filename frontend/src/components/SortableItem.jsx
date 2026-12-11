import "./SortableItem.css"

import { useSortable } from "@dnd-kit/sortable"
import {CSS} from "@dnd-kit/utilities"
import { useState } from "react"

export const SortableItem = ({id, title, placeholder, onRemove, onChange}) => {
    const [isEditing, setIsEditing] = useState(false)

    const {attributes, listeners, setNodeRef, transform, transition} = useSortable({id, disabled:isEditing, });

    const style = {
        transition,
        transform: CSS.Transform.toString(transform),
    };

    return (
        <div ref = {setNodeRef} {...attributes} {...listeners} style={style} className="sortableItem">
            <input
                className="sortableItem-input"
                type="text"
                value={title}
                onFocus={() => setIsEditing(true)}
                onBlur={() => setIsEditing(false)}
                onChange={(e) => {
                    e.stopPropagation();
                    onChange(id, e.target.value)
                }}
                placeholder={placeholder}
            />
            <button
                className="btn-danger sortableItem-remove"
                type="button"
                onFocus={() => setIsEditing(true)}
                onBlur={() => setIsEditing(false)}
                onClick={(e) => {
                    e.stopPropagation();
                    onRemove(id);
                }}
                >
                Remove
            </button>
        </div>
    )
}