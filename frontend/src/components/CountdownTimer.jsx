import { useState, useEffect, useRef } from "react";
import './CountdownTimer.css';

const CountdownTimer = ({initialSeconds, onTimeUp}) => {
    const [timeLeft, setTimeLeft] = useState(initialSeconds)
    const onTimeUpRef = useRef(onTimeUp);

    useEffect(() => {
        onTimeUpRef.current = onTimeUp;
    }, [onTimeUp]);

    useEffect(() => {
        if(!initialSeconds)
            return   // Dont start if there is no time limit

        setTimeLeft(initialSeconds);

        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if(prev <= 1) {
                    clearInterval(timer);
                    if(onTimeUpRef.current) onTimeUpRef.current();
                    return 0;
                }
                return prev - 1;
            })
        }, 1000)

        return () => clearInterval(timer);
    }, [initialSeconds]);

    if(!initialSeconds)
        return null

    const formatTime = (totalSeconds) => {
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        // padStart ensures single digits get a leading zero 
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    return(
        <div className={`countdown-timer ${timeLeft <= 5 ? 'warning' : ''}`}>
            <span className="timer-icon">⏱️</span>
            <span className="timer-digits">{formatTime(timeLeft)}</span>
        </div>
    )
}

export default CountdownTimer;