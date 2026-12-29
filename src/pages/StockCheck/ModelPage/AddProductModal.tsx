import { useState } from 'react';
import {
	Badge,
	Button,
	Modal,
	ModalBody,
	ModalContent,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Table,
	TableBody,
	TableRow,
} from '@/components/ui';
import { getApiErrorMessage } from '@/lib/errors';
import { SearchInput } from '@/pages/Logistics/components/FilterFields';
import { FormError, TableStatus, Td } from '@/pages/Logistics/components/shared';
import { useAddCheckProductMutation, useCheckProductsQuery } from '@/services/stock-check/stock-check.queries';
import type { CheckProduct } from '@/services/stock-check/stock-check.types';

interface AddProductModalProps {
	checkId: number;
	brand: number;
	modelName: string;
	onAdded: (product: CheckProduct) => void;
	onClose: () => void;
}

/** Goods found in the sklad that the database doesn't have there. */
export default function AddProductModal({ checkId, brand, modelName, onAdded, onClose }: AddProductModalProps) {
	const [search, setSearch] = useState('');
	const query = useCheckProductsQuery(checkId, brand, search);
	const mutation = useAddCheckProductMutation(checkId, brand);
	const products = query.data ?? [];

	return (
		<Modal open onOpenChange={(open) => !open && onClose()}>
			<ModalContent>
				<ModalHeader>
					<ModalTitle>Tovar qo'shish</ModalTitle>
				</ModalHeader>
				<ModalBody>
					<FormError message={mutation.error ? getApiErrorMessage(mutation.error, "Tovarni qo'shib bo'lmadi") : ''} />
					<p className='mb-3'>Bazada bu skladga yozilmagan, lekin skladda topilgan {modelName} tovari.</p>
					<SearchInput label='Tovar qidirish' placeholder="Nomi yoki o'lchami" value={search} onChange={setSearch} />
					<div className='mt-3 max-h-80 overflow-y-auto'>
						<Table>
							<TableBody>
								<TableStatus query={query} count={products.length} colSpan={2} empty='Tovar topilmadi' />
								{products.map((product) => (
									<TableRow key={product.warehouse}>
										<Td strong>
											{[product.name, product.size, product.type_name].filter(Boolean).join(', ')}{' '}
											{!product.is_active && <Badge>Faol emas</Badge>}
										</Td>
										<Td num>
											<Button
												type='button'
												variant='success'
												disabled={mutation.isPending}
												onClick={() => mutation.mutate(product.warehouse, { onSuccess: () => onAdded(product) })}
											>
												Qo'shish
											</Button>
										</Td>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				</ModalBody>
				<ModalFooter>
					<Button type='button' variant='white' onClick={onClose}>
						Yopish
					</Button>
				</ModalFooter>
			</ModalContent>
		</Modal>
	);
}
