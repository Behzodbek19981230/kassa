import { type InfiniteData, useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { mergeBrandGroups, warehouseService } from '@/services/warehouse/warehouse.service'
import { skladProductKeys } from '@/services/sklad-product/sklad-product.queries'
import type {
  WarehouseAllListParams,
  WarehouseBulkCreatePayload,
  WarehouseEditRealPricePayload,
  WarehouseListParams,
  WarehousePayload,
  WarehousePromoPayload,
  WarehouseSkladListParams,
  WarehouseSkladProductsPayload,
} from '@/services/warehouse/warehouse.types'

const warehouseKeys = {
  all: ['warehouse'] as const,
  list: (params?: WarehouseListParams) => ['warehouse', 'list', params] as const,
  allList: (params?: WarehouseAllListParams) => ['warehouse', 'all-list', params] as const,
  allListInfinite: (params?: WarehouseAllListParams) => ['warehouse', 'all-list', 'infinite', params] as const,
  detail: (id: number) => ['warehouse', 'detail', id] as const,
  skladListInfinite: (params?: WarehouseSkladListParams) => ['warehouse', 'sklad-list', 'infinite', params] as const,
  skladProducts: (id: number) => ['warehouse', 'sklad-products', id] as const,
}

export function useWarehouseListQuery(params?: WarehouseListParams, enabled = true) {
  return useQuery({
    queryKey: warehouseKeys.list(params),
    queryFn: () => warehouseService.list(params),
    placeholderData: (prev) => prev,
    enabled,
  })
}

export function useWarehouseAllListQuery(params?: WarehouseAllListParams, enabled = true) {
  return useQuery({
    queryKey: warehouseKeys.allList(params),
    queryFn: () => warehouseService.allList(params),
    placeholderData: (prev) => prev,
    enabled,
  })
}

type AllListPage = Awaited<ReturnType<typeof warehouseService.allListPage>>

// Every loaded page holds some brand groups, so they are merged before the table renders them.
// `total` covers the whole filtered catalog, not just the loaded pages.
const selectBrandGroups = (data: InfiniteData<AllListPage>) => {
  const rawGroups = data.pages.flatMap((page) => page.results)
  return {
    groups: mergeBrandGroups(rawGroups),
    /** The groups in the order they arrived, before merging. */
    rawGroups,
    total: data.pages[0]?.total ?? null,
  }
}

// Loads the warehouse list 50 rows at a time; call fetchNextPage when the table is scrolled to the bottom.
export function useWarehouseAllListInfiniteQuery(params?: WarehouseAllListParams) {
  return useInfiniteQuery({
    queryKey: warehouseKeys.allListInfinite(params),
    queryFn: ({ pageParam }) => warehouseService.allListPage(params, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    select: selectBrandGroups,
    placeholderData: (prev) => prev,
  })
}

// Same as useWarehouseAllListInfiniteQuery, limited to one sklad; disabled until a sklad is picked.
export function useWarehouseSkladListInfiniteQuery(params?: WarehouseSkladListParams) {
  return useInfiniteQuery({
    queryKey: warehouseKeys.skladListInfinite(params),
    queryFn: ({ pageParam }) => warehouseService.skladListPage(params as WarehouseSkladListParams, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    select: selectBrandGroups,
    placeholderData: (prev) => prev,
    enabled: params !== undefined,
  })
}

// Detail rows for the given warehouse ids, for places that only receive an id (e.g. cart items).
export function useWarehouseDetailQueries(ids: number[]) {
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: warehouseKeys.detail(id),
      queryFn: () => warehouseService.get(id),
    })),
  })
}

export function useWarehouseQuery(id?: number) {
  return useQuery({
    queryKey: warehouseKeys.detail(id ?? 0),
    queryFn: () => warehouseService.get(id as number),
    enabled: typeof id === 'number',
  })
}

export function useCreateWarehouseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: WarehousePayload) => warehouseService.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
    },
  })
}

export function useBulkCreateWarehouseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: WarehouseBulkCreatePayload) => warehouseService.bulkCreate(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
      queryClient.invalidateQueries({ queryKey: ['sklad-products'] })
    },
  })
}

export function useUpdateWarehouseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: WarehousePayload }) => warehouseService.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
      queryClient.invalidateQueries({ queryKey: skladProductKeys.list })
    },
  })
}

export function useDeleteWarehouseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => warehouseService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
    },
  })
}

export function useUpdateWarehousePromoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: WarehousePromoPayload }) =>
      warehouseService.updatePromo(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
    },
  })
}

export function useEditWarehouseRealPriceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: WarehouseEditRealPricePayload }) =>
      warehouseService.editRealPrice(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
    },
  })
}

export function useWarehouseSkladProductsQuery(id: number) {
  return useQuery({
    queryKey: warehouseKeys.skladProducts(id),
    queryFn: () => warehouseService.getSkladProducts(id),
  })
}

export function useUpdateWarehouseSkladProductsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: WarehouseSkladProductsPayload }) =>
      warehouseService.updateSkladProducts(id, payload),
    onSuccess: (data, { id }) => {
      queryClient.setQueryData(warehouseKeys.skladProducts(id), data)
      queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
      queryClient.invalidateQueries({ queryKey: skladProductKeys.list })
    },
  })
}
