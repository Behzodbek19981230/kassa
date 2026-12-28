import { createElement, Fragment, useMemo, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** The tags `RichTextEditor` saves; any other tag is dropped and only its text is kept. */
const ALLOWED_TAGS = new Set(['p', 'h3', 'ol', 'ul', 'li', 'b', 'i', 'u', 'br']);

function toReact(node: Node, key: number): ReactNode {
	if (node.nodeType === Node.TEXT_NODE) return node.textContent;
	if (!(node instanceof Element)) return null;
	const tag = node.tagName.toLowerCase();
	if (tag === 'script' || tag === 'style') return null;
	if (tag === 'br') return <br key={key} />;
	const children = [...node.childNodes].map(toReact);
	// Attributes are never copied, so saved HTML can't bring links, styles or handlers.
	return createElement(ALLOWED_TAGS.has(tag) ? tag : Fragment, { key }, ...children);
}

/** Read-only text saved by `RichTextEditor`. */
export default function RichTextView({ html, className }: { html: string; className?: string }) {
	const content = useMemo(
		() => [...new DOMParser().parseFromString(html, 'text/html').body.childNodes].map(toReact),
		[html],
	);
	return <div className={cn('rich-text wrap-break-word', className)}>{content}</div>;
}
