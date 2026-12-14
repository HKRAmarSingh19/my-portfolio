import React, { lazy, Suspense } from 'react';
import { cleanArticle } from '../common/ArticleContent';
import MarkdownEditor from './MarkdownEditor';

const RichTextEditor = lazy(() => import('./RichTextEditor'));

export default function WritingEditor({ value, format, onChange, uploading, setUploading }) {
  if (format === 'markdown') {
    return (
      <MarkdownEditor
        value={value}
        onChange={(text) => onChange(text, 'markdown')}
        onConvert={(html) => onChange(cleanArticle(html), 'html')}
      />
    );
  }

  return (
    <Suspense fallback={<div role="status" className="p-5 text-neutral-400">Loading editor…</div>}>
      <RichTextEditor
        value={value}
        onChange={(html) => onChange(html, 'html')}
        onMarkdown={() => onChange('', 'markdown')}
        uploading={uploading}
        setUploading={setUploading}
      />
    </Suspense>
  );
}
