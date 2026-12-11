function StatisticsDistribution({ question, stats, total }) {
  if (!question || !stats) {
    return null
  }

  const progressMax = total > 0 ? total : 1

  if (question.question_type === 'true_false') {
    return (
      <div className="live-poll-distribution-grid">
        {['True', 'False'].map((label) => (
          <div key={label} className="live-poll-distribution-column">
            <div className="flex-row justify-between mb-sm">
              <span className="text-muted">{label}</span>
              <span className="live-poll-stat-count">{stats.distribution[label] || 0}</span>
            </div>
            <progress
              className={`live-poll-progress ${label === 'True' ? 'live-poll-progress-success' : 'live-poll-progress-danger'}`}
              value={stats.distribution[label] || 0}
              max={progressMax}
            />
          </div>
        ))}
      </div>
    )
  }

  if (question.question_type === 'mcq') {
    return (
      <div className="flex-col gap-sm">
        {question.options?.map((option, index) => {
          const count = stats.distribution[String(index)]?.count || 0
          return (
            <div key={index}>
              <div className="flex-row justify-between mb-sm">
                <span className="text-muted">{option}</span>
                <span className="live-poll-stat-count">{count}</span>
              </div>
              <progress
                className="live-poll-progress live-poll-progress-primary"
                value={count}
                max={progressMax}
              />
            </div>
          )
        })}
      </div>
    )
  }

  if (question.question_type === 'text') {
    return (
      <div className="live-poll-scroll-panel">
        {Object.entries(stats.distribution)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([answer, count], index) => (
            <div
              key={index}
              className={`live-poll-text-stat-row ${index < 9 ? 'live-poll-text-stat-row-bordered' : ''}`}
            >
              <span className="live-poll-text-stat-answer text-muted">{answer || '(empty)'}</span>
              <span className="live-poll-text-stat-count">{count}</span>
            </div>
          ))}
      </div>
    )
  }

  if (question.question_type === 'ordering') {
    return (
      <div className="live-poll-scroll-panel live-poll-ordering-stats">
        {Array.isArray(stats.distribution) && stats.distribution
          .sort((a, b) => b.count - a.count)
          .slice(0, 5)
          .map((item, index) => (
            <div key={index} className="live-poll-ordering-card">
              <div className="flex-row justify-between mb-sm">
                <span className="live-poll-stat-count">Order #{index + 1}</span>
                <span className="live-poll-ordering-count">
                  {item.count} {item.count === 1 ? 'response' : 'responses'}
                </span>
              </div>
              <div className="live-poll-ordering-value text-muted">{item.order.join(' -> ')}</div>
            </div>
          ))}
      </div>
    )
  }

  return null
}

export default StatisticsDistribution
