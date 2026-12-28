import type { ListParams } from '@/services/api/types';

export interface UserDocumentPerson {
	id: number;
	username: string;
	first_name: string;
	last_name: string;
}

/** A file kept on an employee (passport copy, diploma...). The file itself is private: see `userDocumentService.download`. */
export interface UserDocument {
	id: number;
	user: number;
	user_detail?: UserDocumentPerson | null;
	name: string;
	/** Document name with the file's extension, e.g. "Pasport nusxasi.pdf". */
	file_name: string;
	/** Needs the token, so it can't be used as an `href` or `src`. */
	download_url: string;
	created_time: string;
	updated_time: string;
	created_by: number | null;
	created_by_detail?: UserDocumentPerson | null;
}

export interface UserDocumentPayload {
	user: number;
	name: string;
	file: File;
}

export interface UserDocumentListParams extends ListParams {
	user: number;
}
