import { Extension, useEditor, useEditorState, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import type { ReactNode } from 'react';
import { FaBold, FaHeading, FaIndent, FaItalic, FaListOl, FaListUl, FaOutdent, FaUnderline } from 'react-icons/fa';
import { cn } from '@/lib/utils';

/** The backend keeps lists nested up to this many levels. */
const MAX_LIST_DEPTH = 4;

function listDepth(editor: Editor) {
	const { $from } = editor.state.selection;
	let depth = 0;
	for (let level = $from.depth; level > 0; level--) {
		if ($from.node(level).type.name === 'listItem') depth++;
	}
	return depth;
}

const LimitListDepth = Extension.create({
	name: 'limitListDepth',
	// Runs before the list item's own Tab shortcut; returning true swallows the key.
	priority: 1000,
	addKeyboardShortcuts() {
		return { Tab: ({ editor }) => listDepth(editor) >= MAX_LIST_DEPTH };
	},
});

/** Only what the backend stores: `<p> <h3> <ol> <ul> <li> <b> <i> <u> <br>`. */
const EXTENSIONS = [
	StarterKit.configure({
		heading: { levels: [3] },
		blockquote: false,
		code: false,
		codeBlock: false,
		horizontalRule: false,
		link: false,
		strike: false,
	}),
	LimitListDepth,
];

function renameTags(root: HTMLElement, from: string, to: string) {
	root.querySelectorAll(from).forEach((element) => {
		const renamed = document.createElement(to);
		renamed.append(...element.childNodes);
		element.replaceWith(renamed);
	});
}

/** The editor's HTML in the backend's form: `<b>` / `<i>`, and a list item's text directly inside `<li>`. */
function toBackendHtml(editor: Editor) {
	if (!editor.getText().trim()) return '';
	const { body } = new DOMParser().parseFromString(editor.getHTML(), 'text/html');
	renameTags(body, 'strong', 'b');
	renameTags(body, 'em', 'i');
	body.querySelectorAll('li').forEach((item) => {
		const paragraphs = item.querySelectorAll(':scope > p');
		if (paragraphs.length === 1) paragraphs[0].replaceWith(...paragraphs[0].childNodes);
	});
	// List attributes such as `start` aren't stored.
	body.querySelectorAll('*').forEach((element) => {
		[...element.attributes].forEach((attribute) => element.removeAttribute(attribute.name));
	});
	// The editor keeps an empty line after a closing list; it isn't part of the text.
	while (body.lastElementChild?.matches('p:empty')) body.lastElementChild.remove();
	return body.innerHTML;
}

interface RichTextEditorProps {
	/** Initial HTML; the editor keeps its own state afterwards. */
	value: string;
	onChange: (html: string) => void;
	ariaLabel?: string;
}

/** A small text editor: heading, bold, italic, underline and nested lists. */
export default function RichTextEditor({ value, onChange, ariaLabel }: RichTextEditorProps) {
	const editor = useEditor({
		extensions: EXTENSIONS,
		content: value,
		onUpdate: ({ editor }) => onChange(toBackendHtml(editor)),
		editorProps: {
			attributes: {
				role: 'textbox',
				'aria-multiline': 'true',
				'aria-label': ariaLabel ?? '',
				class: 'rich-text min-h-40 px-3 py-2 text-base text-ca-heading focus:outline-none lg:text-xs',
			},
		},
	});
	const state = useEditorState({
		editor,
		selector: ({ editor }) => ({
			heading: editor.isActive('heading'),
			bold: editor.isActive('bold'),
			italic: editor.isActive('italic'),
			underline: editor.isActive('underline'),
			orderedList: editor.isActive('orderedList'),
			bulletList: editor.isActive('bulletList'),
			canIndent: listDepth(editor) < MAX_LIST_DEPTH && editor.can().sinkListItem('listItem'),
			canOutdent: editor.can().liftListItem('listItem'),
		}),
	});

	const tool = (label: string, icon: ReactNode, onClick: () => void, active?: boolean, disabled = false) => (
		<button
			type='button'
			title={label}
			aria-label={label}
			aria-pressed={active}
			disabled={disabled}
			// Keeps the selection in the text while a button is pressed.
			onMouseDown={(e) => e.preventDefault()}
			onClick={onClick}
			className={cn(
				'flex h-9 w-9 items-center justify-center rounded-[3px] text-ca-heading hover:bg-ca-border disabled:opacity-40 lg:h-7 lg:w-7',
				active && 'bg-ca-theme text-white hover:bg-ca-theme-dark',
			)}
		>
			{icon}
		</button>
	);

	return (
		<div className='rounded-[3px] border border-ca-field-border bg-ca-silver-light focus-within:border-ca-field-border-strong'>
			<div className='flex flex-wrap gap-1 border-b border-ca-border bg-ca-silver p-1'>
				{tool('Sarlavha', <FaHeading />, () => editor.chain().focus().toggleHeading({ level: 3 }).run(), state.heading)}
				{tool('Qalin', <FaBold />, () => editor.chain().focus().toggleBold().run(), state.bold)}
				{tool('Kursiv', <FaItalic />, () => editor.chain().focus().toggleItalic().run(), state.italic)}
				{tool('Tagiga chizish', <FaUnderline />, () => editor.chain().focus().toggleUnderline().run(), state.underline)}
				{tool("Raqamli ro'yxat", <FaListOl />, () => editor.chain().focus().toggleOrderedList().run(), state.orderedList)}
				{tool("Belgili ro'yxat", <FaListUl />, () => editor.chain().focus().toggleBulletList().run(), state.bulletList)}
				{tool("Ichki ro'yxatga", <FaIndent />, () => editor.chain().focus().sinkListItem('listItem').run(), undefined, !state.canIndent)}
				{tool("Ro'yxatdan tashqariga", <FaOutdent />, () => editor.chain().focus().liftListItem('listItem').run(), undefined, !state.canOutdent)}
			</div>
			<EditorContent editor={editor} className='max-h-80 overflow-y-auto' />
		</div>
	);
}
