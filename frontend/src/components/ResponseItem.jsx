import React from 'react';

const ResponseItem = ({ question, answer, isCorrect, type, correctAnswer }) => {
    return (
        <div className={`response-card ${isCorrect ? 'correct' : 'incorrect'}`}>
            <div className="card-header">
                <span className="type-badge">{type?.replace('_', ' ')}</span>
                <span className="status-icon">
                    {isCorrect ? '✅ Correct' : '❌ Incorrect'}
                </span>
            </div>
            
            <div className="card-body">
                <h3 className="question-text">{question}</h3>
                <div className="answer-row">
                    <div className="answer-box">
                        <span className="label">Your Answer:</span>
                        <span className="answer-value">{answer?.toString()}</span>
                    </div>

                    {!isCorrect && (
                        <div className="answer-box correct-reveal">
                            <span className="label">Should have been:</span>
                            <span className="answer-value highlight">
                                {correctAnswer?.toString() || "N/A"}
                            </span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ResponseItem;