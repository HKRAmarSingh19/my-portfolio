import React, { useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyleKit } from '@tiptap/extension-text-style';
import { TableKit } from '@tiptap/extension-table';
import Placeholder from '@tiptap/extension-placeholder';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { Maximize2, Minimize2 } from 'lucide-react';
import { uploadApi } from '../../api/client';
import ArticleContent, { cleanArticle } from '../common/ArticleContent';
import EditorToolbar from './EditorToolbar';
import './writing.css';

const extensions = [
  StarterKit.configure({ link: { openOnClick: false, defaultProtocol: 'https' } }),
  TextStyleKit, TableKit, Image, Subscript, Superscript,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  Placeholder.configure({ placeholder: 'Start writing…' }),
];

function InsertPanel({ editor, type, close }) {
  const image = type === 'image';
  const current = editor.getAttributes(type);
  const [url, setUrl] = useState(current.src || current.href || '');
  const [alt, setAlt] = useState(current.alt || '');
  const [width, setWidth] = useState(current.width || '');
  const [error, setError] = useState('');

  const apply = () => {
    const address = url.trim();
    const allowed = image ? /^(https?:\/\/|\/(?!\/))/i : /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;
    if (!allowed.test(address)) return setError('Enter a complete URL such as https://example.com.');
    const chain = editor.chain().focus();
    if (image) {
      const attrs = { src: address, alt, width: width ? Number(width) : null };
      if (editor.isActive('image')) chain.updateAttributes('image', attrs).run();
      else chain.setImage(attrs).run();
    } else if (editor.state.selection.empty && !editor.isActive('link')) {
      chain.insertContent({ type: 'text', text: address, marks: [{ type: 'link', attrs: { href: address } }] }).run();
    } else {
      chain.extendMarkRange('link').setLink({ href: address }).run();
    }
    close();
  };

  return (
    <div className="insert-panel" onKeyDown={(event) => {
      if (event.key === 'Escape') close();
      if (event.key === 'Enter' && event.target.tagName === 'INPUT') {
        event.preventDefault();
        apply();
      }
    }}>
      <input autoFocus aria-label="URL" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
      {image && <>
        <input aria-label="Image description" placeholder="Image description" value={alt} onChange={(e) => setAlt(e.target.value)} />
        <select value={width} aria-label="Image width" onChange={(e) => setWidth(e.target.value)}>
          <option value="">Full width</option>
          {[240, 400, 600, 800].map((n) => <option key={n} value={n}>{n} px</option>)}
        </select>
      </>}
      <button type="button" onClick={apply} className="rounded-md bg-indigo-500 px-3 py-2 text-white">Apply</button>
      <button type="button" onClick={close}>Cancel</button>
      {error && <p role="alert" className="w-full text-red-300">{error}</p>}
    </div>
  );
}

export default function RichTextEditor({ value, onChange, uploading, setUploading, onMarkdown }) {
  const fileInput = useRef(null);
  const [initial] = useState(() => cleanArticle(value));
  const [mode, setMode] = useState('Write');
  const [expanded, setExpanded] = useState(false);
  const [panel, setPanel] = useState(null);
  const [error, setError] = useState('');

  async function uploadImage(file) {
    if (!file || !editor.isEditable) return;
    if (!/^image\/(jpeg|png|webp|gif|svg\+xml)$/.test(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a JPEG, PNG, WebP, GIF or SVG up to 5 MB.');
      return;
    }
    const body = new FormData();
    body.append('image', file);
    setPanel(null);
    setError('');
    setUploading(true);
    editor.setEditable(false, false);
    try {
      const { data } = await uploadApi.uploadImage(body);
      if (!data.url) throw new Error('Missing image URL');
      if (!editor.isDestroyed) editor.chain().focus().setImage({ src: data.url, alt: '' }).run();
    } catch (err) {
      setError(err.response?.data?.message || 'Image upload failed. Please try again.');
    } finally {
      if (!editor.isDestroyed) editor.setEditable(true, false);
      setUploading(false);
    }
  }

  const editor = useEditor({
    extensions,
    content: initial,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: { class: 'prose-editorial rich-document', 'aria-label': 'Rich text editor', role: 'textbox', 'aria-multiline': 'true' },
      transformPastedHTML: cleanArticle,
      handlePaste: (_, event) => {
        const file = event.clipboardData?.files[0];
        if (!file?.type.startsWith('image/')) return false;
        uploadImage(file);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const file = event.dataTransfer?.files[0];
        if (moved || !file) return false;
        const hit = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (hit) editor.commands.setTextSelection(hit.pos);
        uploadImage(file);
        return true;
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
  });
  if (!editor) return null;
  const words = editor.getText().match(/\S+/g)?.length || 0;

  return (
    <div className={`writing-editor ${expanded ? 'writing-expanded' : ''}`} onKeyDown={(event) => {
      if (event.key === 'Escape' && !panel) setExpanded(false);
    }}>
      <input ref={fileInput} hidden type="file" accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml"
        onChange={(event) => { uploadImage(event.target.files[0]); event.target.value = ''; }} />
      <div className="flex flex-wrap items-center gap-1 border-b border-neutral-800 bg-neutral-950 p-2 text-xs">
        {['Write', 'Preview', 'Split'].map((name) => (
          <button type="button" key={name} aria-pressed={mode === name}
            className="rounded-md px-3 py-2 text-neutral-400 hover:text-white aria-pressed:bg-neutral-800 aria-pressed:text-white"
            onClick={() => { setMode(name); setPanel(null); }}>{name}</button>
        ))}
        {editor.isEmpty && <button type="button" onClick={onMarkdown} className="px-2 text-neutral-400 hover:text-white">Markdown</button>}
        <span className="ml-auto px-2 text-neutral-400">{words} {words === 1 ? 'word' : 'words'}</span>
        <button type="button" className="p-2" aria-label={expanded ? 'Exit full screen' : 'Full screen'}
          onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
      </div>
      {mode !== 'Preview' && (
        <fieldset disabled={uploading} className="min-w-0">
          <EditorToolbar editor={editor} openPanel={setPanel} upload={() => fileInput.current.click()} />
          {panel && <InsertPanel key={panel} editor={editor} type={panel} close={() => setPanel(null)} />}
        </fieldset>
      )}
      {uploading && <p role="status" className="p-2 text-xs">Uploading image…</p>}
      {error && <p role="alert" className="flex justify-between p-2 text-xs text-red-300">
        {error}<button type="button" onClick={() => setError('')}>Dismiss</button>
      </p>}
      <div className={`writing-panes ${mode === 'Split' ? 'md:grid-cols-2' : ''}`}>
        <EditorContent editor={editor} className={mode === 'Preview' ? 'hidden' : 'writing-pane'} />
        {mode !== 'Write' && <div className="writing-pane">
          <ArticleContent format="html" value={value} />
        </div>}
      </div>
    </div>
  );
}
