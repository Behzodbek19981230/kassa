import { isAxiosError } from 'axios';
import { getApiErrorMessageAsync } from '@/lib/errors';

export const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** Allowed extensions and the type each is previewed with; null → the browser can't show it. */
const FILE_TYPES: Record<string, string | null> = {
	pdf: 'application/pdf',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
	doc: null,
	docx: null,
};

export const FILE_ACCEPT = Object.keys(FILE_TYPES)
	.map((extension) => `.${extension}`)
	.join(',');

export function fileExtension(fileName: string) {
	const dot = fileName.lastIndexOf('.');
	return dot < 0 ? '' : fileName.slice(dot + 1).toLowerCase();
}

export function previewType(fileName: string) {
	return FILE_TYPES[fileExtension(fileName)] ?? null;
}

/** The backend's own file rules, checked before a long upload. */
export function fileError(file: File): string | undefined {
	if (!(fileExtension(file.name) in FILE_TYPES)) return `Ruxsat etilgan turlar: ${Object.keys(FILE_TYPES).join(', ')}`;
	if (file.size > MAX_FILE_SIZE) return 'Fayl hajmi 10 MB dan oshmasligi kerak';
	return undefined;
}

export async function downloadErrorMessage(err: unknown) {
	if (isAxiosError(err) && err.response?.status === 404) return 'Fayl topilmadi';
	return getApiErrorMessageAsync(err, "Faylni yuklab bo'lmadi");
}
