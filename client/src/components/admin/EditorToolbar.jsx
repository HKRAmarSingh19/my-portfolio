import React from 'react';
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Code, CodeXml, Highlighter,
  ImagePlus, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, RemoveFormatting,
  Strikethrough, Subscript, Superscript, Table2, Underline, Undo2, Unlink,
} from 'lucide-react';

const fonts = ['Arial', 'Georgia', 'Times New Roman', 'Verdana', 'Trebuchet MS', 'Courier New'];
const sizes = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 60, 72];

function Tool({ label, icon: Icon, active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {Icon ? <Icon size={16} /> : children}
    </button>
  );
}

function ColorPicker({ label, icon, color, apply }) {
  return (
    <label className="relative grid h-8 w-8 cursor-pointer place-items-center rounded hover:bg-neutral-700" title={label}>
      <span className="border-b-[3px] px-0.5 font-bold" style={{ borderColor: color }}>{icon}</span>
      <input
        type="color" aria-label={label}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        value={color}
        onChange={(event) => apply(event.target.value)}
      />
    </label>
  );
}

function hexColor(value, fallback) {
  if (!value) return fallback;
  const rgb = value.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  if (rgb) return '#' + rgb.slice(1).map((n) => Number(n).toString(16).padStart(2, '0')).join('');
  return /^#[\da-f]{6}$/i.test(value) ? value : fallback;
}

export default function EditorToolbar({ editor, openPanel, upload }) {
  const chain = () => editor.chain().focus();
  const style = editor.getAttributes('textStyle');
  const heading = editor.getAttributes('heading').level;
  const marks = [
    ['Bold', Bold, 'bold', 'toggleBold'],
    ['Italic', Italic, 'italic', 'toggleItalic'],
    ['Underline', Underline, 'underline', 'toggleUnderline'],
    ['Strikethrough', Strikethrough, 'strike', 'toggleStrike'],
    ['Subscript', Subscript, 'subscript', 'toggleSubscript'],
    ['Superscript', Superscript, 'superscript', 'toggleSuperscript'],
    ['Inline code', Code, 'code', 'toggleCode'],
  ];
  const blocks = [
    ['Bulleted list', List, 'bulletList', 'toggleBulletList'],
    ['Numbered list', ListOrdered, 'orderedList', 'toggleOrderedList'],
    ['Block quote', Quote, 'blockquote', 'toggleBlockquote'],
    ['Code block', CodeXml, 'codeBlock', 'toggleCodeBlock'],
  ];
  const toggle = ([label, icon, name, command]) => (
    <Tool key={name} label={label} icon={icon} active={editor.isActive(name)} onClick={() => chain()[command]().run()} />
  );
  return (
    <div className="writing-tools" role="group" aria-label="Text formatting">
      <div>
        <Tool label="Undo" icon={Undo2} disabled={!editor.can().undo()} onClick={() => chain().undo().run()} />
        <Tool label="Redo" icon={Redo2} disabled={!editor.can().redo()} onClick={() => chain().redo().run()} />
      </div>
      <div>
        <select aria-label="Paragraph style" value={heading || ''} onChange={({ target }) => {
          if (target.value) chain().setHeading({ level: Number(target.value) }).run();
          else chain().setParagraph().run();
        }}>
          <option value="">Paragraph</option>
          {[1, 2, 3, 4, 5, 6].map((level) => <option key={level} value={level}>Heading {level}</option>)}
        </select>
        <select aria-label="Font family" className="max-w-28" value={style.fontFamily || ''}
          onChange={({ target }) => target.value ? chain().setFontFamily(target.value).run() : chain().unsetFontFamily().run()}>
          <option value="">Default font</option>
          {fonts.map((font) => <option key={font} style={{ fontFamily: font }}>{font}</option>)}
        </select>
        <select aria-label="Font size" value={style.fontSize || ''}
          onChange={({ target }) => target.value ? chain().setFontSize(target.value).run() : chain().unsetFontSize().run()}>
          <option value="">Size</option>
          {sizes.map((size) => <option key={size} value={size + 'px'}>{size}</option>)}
        </select>
      </div>
      <div>
        {marks.map(toggle)}
        <ColorPicker label="Text color" icon="A" color={hexColor(style.color, '#818cf8')}
          apply={(color) => chain().setColor(color).run()} />
        <ColorPicker label="Highlight color" icon={<Highlighter size={15} />} color={hexColor(style.backgroundColor, '#facc15')}
          apply={(color) => chain().setBackgroundColor(color).run()} />
        <Tool label="Clear formatting" icon={RemoveFormatting} onClick={() => chain().unsetAllMarks().clearNodes().run()} />
      </div>
      <div>
        {[['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight], ['justify', AlignJustify]].map(([align, icon]) => (
          <Tool key={align} label={'Align ' + align} icon={icon} active={editor.isActive({ textAlign: align })}
            onClick={() => chain().setTextAlign(align).run()} />
        ))}
        <select aria-label="Line spacing" value={style.lineHeight || ''}
          onChange={({ target }) => target.value ? chain().setLineHeight(target.value).run() : chain().unsetLineHeight().run()}>
          <option value="">Spacing</option>
          {['1', '1.15', '1.5', '2'].map((n) => <option key={n}>{n}</option>)}
        </select>
      </div>
      <div>{blocks.map(toggle)}</div>
      <div>
        <Tool label="Insert or edit link" icon={Link2} active={editor.isActive('link')} onClick={() => openPanel('link')} />
        <Tool label="Remove link" icon={Unlink} disabled={!editor.isActive('link')} onClick={() => chain().extendMarkRange('link').unsetLink().run()} />
        <Tool label="Upload image" icon={ImagePlus} onClick={upload} />
        <Tool label="Insert image from URL" onClick={() => openPanel('image')}>Image URL</Tool>
        <Tool label="Insert table" icon={Table2} disabled={editor.isActive('table')}
          onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        <Tool label="Divider" icon={Minus} onClick={() => chain().setHorizontalRule().run()} />
      </div>
      {editor.isActive('table') && (
        <div>
          <Tool label="Add row" onClick={() => chain().addRowAfter().run()}>+ Row</Tool>
          <Tool label="Add column" onClick={() => chain().addColumnAfter().run()}>+ Column</Tool>
          <Tool label="Remove row" onClick={() => chain().deleteRow().run()}>− Row</Tool>
          <Tool label="Remove column" onClick={() => chain().deleteColumn().run()}>− Column</Tool>
          <Tool label="Delete table" onClick={() => chain().deleteTable().run()}>Delete table</Tool>
        </div>
      )}
      {editor.isActive('image') && (
        <div>
          <Tool label="Edit image" onClick={() => openPanel('image')}>Edit image</Tool>
          <Tool label="Remove image" onClick={() => chain().deleteSelection().run()}>Remove image</Tool>
        </div>
      )}
    </div>
  );
}
