import { useEffect, useState } from 'react';
import { FaDownload } from 'react-icons/fa';
import { Button, Modal, ModalContent, ModalFooter, ModalHeader, ModalTitle } from '@/components/ui';
import { downloadBlob } from '@/lib/blob';

export interface DocumentPreview {
	name: string;
	fileName: string;
	/** Typed by the file's extension: an image or a PDF. */
	blob: Blob;
}

export default function DocumentPreviewModal({ preview, onClose }: { preview: DocumentPreview; onClose: () => void }) {
	const { name, fileName, blob } = preview;
	const [url, setUrl] = useState<string>();

	useEffect(() => {
		const objectUrl = URL.createObjectURL(blob);
		setUrl(objectUrl);
		return () => URL.revokeObjectURL(objectUrl);
	}, [blob]);

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent className='max-w-5xl' aria-describedby={undefined}>
				<ModalHeader>
					<ModalTitle className='break-words'>{name}</ModalTitle>
				</ModalHeader>
				<div className='flex h-[75vh] items-center justify-center bg-ca-muted'>
					{url &&
						(blob.type === 'application/pdf' ? (
							<iframe src={url} title={name} className='h-full w-full' />
						) : (
							<img src={url} alt={name} className='max-h-full max-w-full object-contain' />
						))}
				</div>
				<ModalFooter>
					<Button type='button' variant='white' onClick={onClose}>
						Yopish
					</Button>
					<Button type='button' variant='theme' onClick={() => downloadBlob(blob, fileName)}>
						<FaDownload className='mr-1.5' /> Yuklash
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
