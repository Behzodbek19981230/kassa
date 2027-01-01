import { useSearchParams } from 'react-router-dom';
import ArchiveList from '@/components/archive/ArchiveList';
import { Tabs } from '@/components/ui';
import { usePermissions } from '@/lib/permissions';
import ModelsTab from '@/pages/system/ModelsPage/ModelsTab';
import ProductCategoriesTab from '@/pages/system/ProductCategoriesPage/ProductCategoriesTab';
import type { BrandSize } from '@/services/brand-size/brand-size.types';

export default function ProductCategoriesPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const { isSuperAdmin } = usePermissions();
	const tab = searchParams.get('tab');
	const activeTab = tab === 'categories' || (tab === 'sizes' && isSuperAdmin) ? tab : 'models';

	// Sizes are edited inside the category form, so this tab holds only their archive.
	const sizeArchive = (
		<ArchiveList<BrandSize>
			resource='brand-size'
			columns={[
				{ header: 'Model', value: (row) => row.brand_detail?.name ?? row.brand },
				{ header: 'Mahsulot toifasi', value: (row) => row.product_category_detail?.name ?? row.product_category },
				{ header: "O'lchami", value: (row) => row.size },
				{ header: 'Turi', value: (row) => row.type_detail?.name ?? row.type },
			]}
		/>
	);

	return (
		<>

			<Tabs
				value={activeTab}
				onValueChange={(tab) => setSearchParams(tab === 'models' ? {} : { tab }, { replace: true })}
				items={[
					{ value: 'models', label: 'Modellar', content: <ModelsTab /> },
					{ value: 'categories', label: 'Mahsulot toifalari', content: <ProductCategoriesTab /> },
					...(isSuperAdmin ? [{ value: 'sizes', label: "O'lchamlar arxivi", content: sizeArchive }] : []),
				]}
			/>
		</>
	);
}
