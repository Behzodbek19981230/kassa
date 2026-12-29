import { useInfiniteQuery, useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ListParams } from '@/services/api/types';
import { stockCheckService } from '@/services/stock-check/stock-check.service';
import type {
	CheckDocumentParams,
	CheckDocumentPayload,
	CheckItemFilters,
	CheckItemListResponse,
	CheckItemPayload,
	CheckModelFilters,
	StockCheckFilters,
	StockCheckPayload,
} from '@/services/stock-check/stock-check.types';

export const STOCK_CHECK_KEY = 'stock-check';
const KEY = STOCK_CHECK_KEY;

/** Totals are kept on every level (check, model, list), so any change refreshes the whole section. */
function useStockCheckMutation<Variables, Result>(mutationFn: (variables: Variables) => Promise<Result>) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn,
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: [KEY] });
		},
	});
}

// ---------- Checks ----------

export function useStockCheckListQuery(params: StockCheckFilters & ListParams) {
	return useQuery({
		queryKey: [KEY, 'list', params],
		queryFn: () => stockCheckService.list(params),
		placeholderData: (prev) => prev,
	});
}

export function useStockCheckQuery(id: number) {
	return useQuery({ queryKey: [KEY, 'check', id], queryFn: () => stockCheckService.get(id) });
}

export function useCreateStockCheckMutation() {
	return useStockCheckMutation((payload: StockCheckPayload) => stockCheckService.create(payload));
}

export function useUpdateStockCheckNoteMutation(id: number) {
	return useStockCheckMutation((note: string) => stockCheckService.updateNote(id, note));
}

export function useDeleteStockCheckMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: stockCheckService.remove,
		// Only the lists: the deleted check's own page is still open and would ask for it again.
		onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY, 'list'] }),
	});
}

export function useCloseStockCheckMutation() {
	return useStockCheckMutation(stockCheckService.close);
}

// ---------- Models ----------

export function useCheckModelListQuery(id: number, params: CheckModelFilters & ListParams) {
	return useQuery({
		queryKey: [KEY, 'models', id, params],
		queryFn: () => stockCheckService.models(id, params),
		placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[2] === id ? prev : undefined),
	});
}

/** Preview of finishing a model; of a finished one, its saved result. */
export function useCheckModelResultQuery(id: number, brand: number, enabled = true) {
	return useQuery({
		queryKey: [KEY, 'result', id, brand],
		queryFn: () => stockCheckService.modelResult(id, brand),
		enabled,
	});
}

export function useFinishModelMutation(id: number, brand: number) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => stockCheckService.finishModel(id, brand),
		// Stock and salaries change as well, and those pages always refetch when opened. On a failure the preview is
		// asked for again: it has the reasons.
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: [KEY] });
		},
	});
}

// ---------- Counting ----------

export function useCheckItemListQuery(
	id: number,
	brand: number,
	params: CheckItemFilters & ListParams,
	enabled: boolean,
) {
	return useQuery({
		queryKey: [KEY, 'items', id, brand, params],
		queryFn: () => stockCheckService.items(id, brand, params),
		placeholderData: (prev, prevQuery) =>
			prevQuery?.queryKey[2] === id && prevQuery.queryKey[3] === brand ? prev : undefined,
		enabled,
	});
}

/**
 * Totals and tab counters of a model, asked for apart from its rows: they change with every count, while the rows must
 * stay where they are until the user leaves the page of the list.
 */
export function useCheckModelTotalsQuery(id: number, brand: number) {
	return useQuery({
		queryKey: [KEY, 'totals', id, brand],
		queryFn: async () => {
			const { model, tabs, types } = await stockCheckService.items(id, brand, { page: 1, limit: 1 });
			return { model, tabs, types };
		},
	});
}

const saveItemKey = (id: number, brand: number) => [KEY, 'save-item', id, brand];

/** Saves one product. Saves of the same product wait for each other, so the last one entered wins. */
export function useSaveCheckItemMutation(id: number, brand: number, skladProduct: number) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationKey: saveItemKey(id, brand),
		scope: { id: `stock-check-${id}-${skladProduct}` },
		mutationFn: (payload: CheckItemPayload) => stockCheckService.saveItem(id, skladProduct, payload),
		onSuccess: (saved) => {
			queryClient.setQueriesData<CheckItemListResponse>({ queryKey: [KEY, 'items', id, brand] }, (list) =>
				list && {
					...list,
					results: list.results.map((item) => (item.sklad_product === saved.sklad_product ? saved : item)),
				},
			);
			void queryClient.invalidateQueries({ queryKey: [KEY, 'totals', id, brand] });
			void queryClient.invalidateQueries({ queryKey: [KEY, 'result', id, brand] });
		},
	});
}

/** Whether counts of the model are still being saved. */
export function useIsSavingItems(id: number, brand: number) {
	return useIsMutating({ mutationKey: saveItemKey(id, brand) }) > 0;
}

export function useCheckMovementQuery(id: number, skladProduct: number) {
	return useQuery({
		queryKey: [KEY, 'movement', id, skladProduct],
		queryFn: () => stockCheckService.movement(id, skladProduct),
	});
}

export function useCheckProductsQuery(id: number, brand: number, search: string) {
	return useQuery({
		queryKey: [KEY, 'products', id, brand, search],
		queryFn: () => stockCheckService.products(id, brand, search),
		placeholderData: (prev) => prev,
	});
}

export function useAddCheckProductMutation(id: number, brand: number) {
	return useStockCheckMutation((warehouse: number) => stockCheckService.addProduct(id, brand, warehouse));
}

// ---------- Employees ----------

export function useCheckEmployeesQuery(params: { search?: string; role?: number }) {
	return useInfiniteQuery({
		queryKey: [KEY, 'employees', params],
		queryFn: ({ pageParam }) => stockCheckService.employees({ ...params, page: pageParam, limit: 50 }),
		initialPageParam: 1,
		getNextPageParam: ({ pagination }) =>
			pagination && pagination.currentPage < pagination.lastPage ? pagination.currentPage + 1 : undefined,
		placeholderData: (prev) => prev,
	});
}

// ---------- Documents ----------

export function useCheckDocumentsQuery(id: number, params: CheckDocumentParams, enabled = true) {
	return useQuery({
		queryKey: [KEY, 'documents', id, params],
		queryFn: () => stockCheckService.documents(id, params),
		placeholderData: (prev) => prev,
		enabled,
	});
}

export function useMarkDocumentsMutation(id: number) {
	return useStockCheckMutation((payload: CheckDocumentPayload) => stockCheckService.markDocuments(id, payload));
}

// ---------- Deleted penalties ----------

export function useCancelledPenaltiesQuery(params: { user: number; year: number; month: number }, enabled: boolean) {
	return useQuery({
		queryKey: [KEY, 'cancelled-penalties', params],
		queryFn: () => stockCheckService.cancelledPenalties(params),
		enabled,
	});
}
