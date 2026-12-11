import React from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import './CodeQuestion.css'; 

const CodeQuestion = ({ question }) => {
  if (!question.code_snippet) return null;

  return (
    <div className="code-block-container">
      <div className="code-block-header">
        {question.code_language || 'text'}
      </div>

      <SyntaxHighlighter 
        language={question.code_language || 'javascript'} 
        style={vscDarkPlus}
        customStyle={{ margin: 0, padding: '15px', background: 'transparent' }}
      >
        {question.code_snippet}
      </SyntaxHighlighter>
    </div>
  );
};

export default CodeQuestion;