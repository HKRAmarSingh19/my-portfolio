import React from 'react';
import createDOMPurify from 'dompurify';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';

const purifier = createDOMPurify(window);
const styles = {
  color: /^(#[\da-f]{3,8}|rgba?\([\d.,%\s]+\)|[a-z]+)$/i,
  backgroundColor: /^(#[\da-f]{3,8}|rgba?\([\d.,%\s]+\)|[a-z]+)$/i,
  fontFamily: /^[\w\s,'"-]+$/,
  fontSize: /^(?:[89]|[1-6]\d|7[0-2])px$/,
  lineHeight: /^(1|1\.15|1\.5|2)$/,
  textAlign: /^(left|right|center|justify)$/,
};

purifier.addHook('afterSanitizeAttributes', (node) => {
  // Rebuild inline styles from supported typography only, including pasted content.
  if (node.hasAttribute('style')) {
    const values = Object.entries(styles).map(([key, pattern]) => [key, pattern, node.style[key]]);
    node.removeAttribute('style');
    for (const [key, pattern, value] of values) {
      if (pattern.test(value)) node.style[key] = value;
    }
  }
  if (node.tagName === 'A') {
    node.setAttribute('rel', 'noopener noreferrer');
    node.setAttribute('target', '_blank');
  }
  if (node.tagName === 'IMG' && !/^(https?:\/\/|\/(?!\/))/i.test(node.getAttribute('src') || '')) {
    node.removeAttribute('src');
  }
});

export function cleanArticle(html) {
  return purifier.sanitize(html, {
    ALLOWED_TAGS: [
      'p', 'br', 'hr', 'span', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'sub', 'sup',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'ul', 'ol', 'li', 'a', 'img',
      'pre', 'code', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'colgroup', 'col',
    ],
    ALLOWED_ATTR: ['style', 'href', 'title', 'src', 'alt', 'width', 'colspan', 'rowspan', 'start'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}

export default function ArticleContent({ value, format }) {
  if (format === 'html') {
    return <div className="prose-editorial rich-document" dangerouslySetInnerHTML={{ __html: cleanArticle(value) }} />;
  }
  return (
    <div className="prose-editorial">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
        {value}
      </ReactMarkdown>
    </div>
  );
}
