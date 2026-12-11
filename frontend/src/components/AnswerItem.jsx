function AnswerItem({ text, index, onAnswerSelected, selected}) {
    return(
        <li>
            <label>
                <input
                    type="radio"
                    name="answer"
                    value={index}
                    checked={selected}
                    onChange={() => onAnswerSelected(index)}
                />
                {text}
            </label>
        </li>
    )
}
export default AnswerItem
