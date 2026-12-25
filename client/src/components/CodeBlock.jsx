import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { nightOwl } from 'react-syntax-highlighter/dist/esm/styles/prism';

// In its own file so the large highlighter only loads for posts that contain code
export default function CodeBlock({ language, code }) {
    return (
        <SyntaxHighlighter
            style={nightOwl}
            language={language}
            PreTag="div"
            className="rounded-lg !bg-cyber-gray !my-4"
        >
            {code}
        </SyntaxHighlighter>
    );
}
