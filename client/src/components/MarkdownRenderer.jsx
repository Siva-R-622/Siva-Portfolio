import { lazy, Suspense } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';

const CodeBlock = lazy(() => import('./CodeBlock'));

// Strip unsafe HTML but keep the classes and inline styles the rich-text editor writes.
// The default schema limits className on some tags (code, li, ul...), so drop those limits.
const attributes = Object.fromEntries(
    Object.entries(defaultSchema.attributes).map(([tag, list]) => [
        tag, list.filter((attr) => !(Array.isArray(attr) && attr[0] === 'className')),
    ])
);
const schema = {
    ...defaultSchema,
    tagNames: [...defaultSchema.tagNames, 'u'],
    attributes: { ...attributes, '*': [...attributes['*'], 'className', 'style'] },
};

export default function MarkdownRenderer({ content }) {
    return (
        <div className="markdown-content">
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw, [rehypeSanitize, schema]]}
                components={{
                    code({ node, inline, className, children, ...props }) {
                        const match = /language-(\w+)/.exec(className || '');
                        return !inline && match ? (
                            <Suspense fallback={<pre><code>{children}</code></pre>}>
                                <CodeBlock language={match[1]} code={String(children).replace(/\n$/, '')} />
                            </Suspense>
                        ) : (
                            <code className={className} {...props}>
                                {children}
                            </code>
                        );
                    },
                }}
            >
                {content}
            </ReactMarkdown>
        </div>
    );
}
