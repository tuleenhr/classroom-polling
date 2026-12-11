import AnswerItem from "./AnswerItem.jsx"
function CBQuestion ({ question, answerItems, onAnswerSelected}){
    return (
        <div className="question">
            <h3> {question} </h3>
            <ul>
                {answerItems.map((option, index) => (
                    <AnswerItem
                        key={index}
                        text={option}
                        index={index}
                        onAnswerSelected={onAnswerSelected}
                        selected={false}
                    />
                ))}
            </ul>
        </div>
    );
}
export default CBQuestion
