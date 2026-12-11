function LiveScoreCard({ score }) {
  if (!score) {
    return null
  }

  return (
    <div className="score-card">
      <h2>Quiz Complete!</h2>
      <div className="score-value">
        {score.correct_answers} / {score.total_questions}
      </div>
      <div className="score-percent">
        {score.percentage}%
      </div>
      <p className="text-muted">
        You got {score.correct_answers} out of {score.total_questions} questions correct
      </p>
    </div>
  )
}

export default LiveScoreCard
