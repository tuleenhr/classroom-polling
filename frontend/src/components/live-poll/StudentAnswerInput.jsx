import {
  closestCorners,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'

import { SortableItemReadOnly } from '../SortableItemReadOnly'

const OrderingAnswerInput = ({ orderingItems, setOrderingItems, hasSubmitted, isTimeUp }) => {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = (event) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    setOrderingItems((items) => {
      const originalPosition = items.findIndex((item) => item.id === active.id)
      const newPosition = items.findIndex((item) => item.id === over.id)
      return arrayMove(items, originalPosition, newPosition)
    })
  }

  return (
    <div className="mt-md">
      <p className="live-poll-ordering-help text-muted mb-sm">
        Drag and drop the items to arrange them in the correct order:
      </p>
      <DndContext sensors={sensors} onDragEnd={handleDragEnd} collisionDetection={closestCorners}>
        <div className="ordering">
          <SortableContext items={orderingItems} strategy={verticalListSortingStrategy}>
            {orderingItems.map((sortableItem) => (
              <SortableItemReadOnly
                id={sortableItem.id}
                title={sortableItem.title}
                key={sortableItem.id}
                disabled={hasSubmitted || isTimeUp}
              />
            ))}
          </SortableContext>
        </div>
      </DndContext>
    </div>
  )
}

function StudentAnswerInput({
  currentQuestion,
  answer,
  setAnswer,
  isTimeUp,
  hasSubmitted,
  orderingItems,
  setOrderingItems
}) {
  if (!currentQuestion) {
    return null
  }

  if (currentQuestion.question_type === 'mcq') {
    return (
      <div className="mt-md">
        {Array.isArray(currentQuestion.options) && currentQuestion.options.length > 0 ? (
          currentQuestion.options.map((option, index) => (
            <label key={`${option}-${index}`} className="live-poll-answer-option">
              <input
                type="radio"
                name="liveAnswer"
                value={String(index)}
                checked={answer === String(index)}
                onChange={(event) => setAnswer(event.target.value)}
                disabled={hasSubmitted || isTimeUp}
              />{' '}
              {option}
            </label>
          ))
        ) : (
          <p className="text-muted">No options provided for this question.</p>
        )}
      </div>
    )
  }

  if (currentQuestion.question_type === 'text') {
    return (
      <div className="mt-md">
        <textarea
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          placeholder="Type your answer here..."
          disabled={hasSubmitted || isTimeUp}
          className={`live-poll-text-answer ${hasSubmitted ? 'live-poll-text-answer-submitted' : ''}`}
          maxLength={1000}
        />
        <p className="live-poll-character-count text-muted">
          {answer.length}/1000 characters
        </p>
      </div>
    )
  }

  if (currentQuestion.question_type === 'ordering') {
    return (
      <OrderingAnswerInput
        orderingItems={orderingItems}
        setOrderingItems={setOrderingItems}
        hasSubmitted={hasSubmitted}
        isTimeUp={isTimeUp}
      />
    )
  }

  return (
    <div className="mt-md flex-row gap-lg">
      <label className="live-poll-radio-option">
        <input
          type="radio"
          name="liveAnswer"
          value="true"
          checked={answer === 'true'}
          onChange={(event) => setAnswer(event.target.value)}
          disabled={hasSubmitted || isTimeUp}
        />{' '}
        True
      </label>
      <label className="live-poll-radio-option">
        <input
          type="radio"
          name="liveAnswer"
          value="false"
          checked={answer === 'false'}
          onChange={(event) => setAnswer(event.target.value)}
          disabled={hasSubmitted || isTimeUp}
        />{' '}
        False
      </label>
    </div>
  )
}

export default StudentAnswerInput
