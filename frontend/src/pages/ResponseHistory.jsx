import { useEffect, useState } from 'react';
import ResponseItem from '../components/ResponseItem.jsx';
import * as api from '../services/api'; 

const ResponseHistory = () => {
    const [responses, setResponses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [debugInfo, setDebugInfo] = useState("");
    const [availableSessions, setAvailableSessions] = useState([]);
    const [selectedId, setSelectedId] = useState("");

    // 1. Load the history list
    const loadHistory = async () => {
        try {
            const history = JSON.parse(localStorage.getItem('participantHistory') || "[]");
            
            if (history.length > 0) {
                const data = await api.fetchMySessions(history);
                const sessions = data.sessions || [];
                setAvailableSessions(sessions);
                
                // Only auto-select if we haven't selected anything yet
                if (sessions.length > 0 && !selectedId) {
                    setSelectedId(sessions[0].participant_id);
                }
            } else {
                setAvailableSessions([]);
                setResponses([]);
                setLoading(false);
                setDebugInfo("No session history found on this device.");
            }
        } catch (err) {
            console.error("History Load Error:", err);
            setLoading(false);
        }
    };

    useEffect(() => {
        loadHistory();
    }, []);

    // 2. Fetch summary data
    useEffect(() => {
        const fetchSummary = async () => {
            if (!selectedId) return;

            setLoading(true);
            try {
                const sessionInfo = availableSessions.find(s => s.participant_id === selectedId);
                const rCode = sessionInfo ? sessionInfo.room_code : "";

                const url = `${api.API_BASE_URL}/api/responses/my-summary/?participant_id=${selectedId}&room_code=${rCode}`;
                const response = await fetch(url, { credentials: 'include' });
                const data = await response.json();
                
                if (data && data.answers && data.answers.length > 0) {
                    setResponses(data.answers);
                    setDebugInfo(""); 
                } else {
                    setResponses([]);
                    setDebugInfo("No answers found for this session.");
                }
            } catch {
                setDebugInfo("Error loading response details.");
            } finally {
                setLoading(false);
            }
        };

        if (availableSessions.length > 0) {
            fetchSummary();
        }
    }, [selectedId, availableSessions]);

    // 3. Delete Session Logic
    const handleDeleteSession = () => {
        if (!selectedId) return;
        
        const confirmDelete = window.confirm("Are you sure you want to remove this session from your history?");
        if (!confirmDelete) return;

        let history = JSON.parse(localStorage.getItem('participantHistory') || "[]");
        history = history.filter(id => id !== selectedId);
        localStorage.setItem('participantHistory', JSON.stringify(history));

        setSelectedId(""); 
        loadHistory();
    };

    // 4. Download CSV Logic
    const handleDownloadCSV = () => {
        if (responses.length === 0) return;

        const sessionInfo = availableSessions.find(s => s.participant_id === selectedId);
        const roomCode = sessionInfo ? sessionInfo.room_code : "session";
        const date = sessionInfo ? sessionInfo.date : "";

        // Escape a cell value so commas and quotes don't break the CSV
        const escapeCell = (value) => {
            const str = value === null || value === undefined ? '' : String(value);
            // Wrap in quotes if the value contains a comma, quote, or newline
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };

        const headers = ['Question', 'Your Answer', 'Correct Answer', 'Result', 'Type'];

        const rows = responses.map(item => [
            escapeCell(item.question),
            escapeCell(item.your_answer),
            escapeCell(item.correct_answer),
            escapeCell(item.is_correct ? 'Correct' : 'Incorrect'),
            escapeCell(item.type),
        ]);

        const csvContent = [
            // Metadata rows at the top
            [`Room: ${roomCode}`, `Date: ${date}`, `Score: ${correctCount}/${totalResponses} (${scorePercentage}%)`].join(','),
            '', // blank separator line
            headers.join(','),
            ...rows.map(row => row.join(',')),
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `responses_${roomCode}_${date || 'export'}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const totalResponses = responses.length;
    const correctCount = responses.filter(r => r.is_correct).length;
    const scorePercentage = totalResponses > 0 ? Math.round((correctCount / totalResponses) * 100) : 0;

    return (
        <div className="dashboard-section mt-lg response-history">
            <div className="flex-row space-between align-center mb-md">
                <h1 className="mb-none">Response History</h1>
                
                <div className="flex-row gap-sm align-center">
                    {availableSessions.length > 0 && (
                        <>
                            <select 
                                value={selectedId} 
                                onChange={(e) => setSelectedId(e.target.value)}
                                className="input-field response-history-select"
                            >
                                {availableSessions.map((s) => (
                                    <option key={s.participant_id} value={s.participant_id}>
                                        Room: {s.room_code} ({s.date})
                                    </option>
                                ))}
                            </select>
                            <button
                                onClick={handleDownloadCSV}
                                disabled={responses.length === 0 || loading}
                                className={responses.length === 0 || loading ? "btn-secondary" : "btn-success"}
                                title="Download results as CSV"
                            >
                                ⬇ CSV
                            </button>
                            <button 
                                onClick={handleDeleteSession}
                                className="btn-danger"
                                title="Remove this session from history"
                            >
                                🗑️
                            </button>
                        </>
                    )}
                </div>
            </div>

            {availableSessions.length > 0 ? (
                <>
                    <div className="flex-row gap-md mb-md">
                        <div><strong>Accuracy:</strong> {scorePercentage}%</div>
                        <div><strong>Total:</strong> {correctCount}/{totalResponses}</div>
                    </div>

                    <hr className="mb-md response-history-divider" />

                    <div className="flex-col gap-sm">
                        {loading ? (
                            <p className="text-muted response-history-status">Loading your results...</p>
                        ) : responses.length > 0 ? (
                            responses.map((item, index) => (
                                <ResponseItem 
                                    key={index}
                                    question={item.question}
                                    answer={item.your_answer}
                                    isCorrect={item.is_correct}
                                    type={item.type}
                                    correctAnswer={item.correct_answer}
                                />
                            ))
                        ) : (
                            <p className="text-muted response-history-status">{debugInfo}</p>
                        )}
                    </div>
                </>
            ) : (
                <div className="dashboard-card response-history-empty-card">
                    No session history found on this device.
                </div>
            )}
        </div>
    );
};

export default ResponseHistory;