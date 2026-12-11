import { useEffect, useRef } from 'react';
import 'katex/dist/katex.min.css';
import renderMathInElement from 'katex/dist/contrib/auto-render';

const Latex = ({ children }) => {
    const containerRef = useRef(null);

    useEffect(() => {
        if(containerRef.current) {
            renderMathInElement(containerRef.current, {
                delimiters: [
                    {left: '$$', right: '$$', display: true},
                    {left: '$', right: '$', display: false},
                ],
                thrownOnError: false
            });
        }
    }, [children]);

    return <span ref={containerRef}>{children}</span>;
};

export default Latex;


