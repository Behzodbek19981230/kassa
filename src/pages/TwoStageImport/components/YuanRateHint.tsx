import { useCurrentCompany } from '@/lib/company';
import { toYuanPerDollar } from '@/pages/Logistics/money';

/** Shown under ¥ inputs: today's yuan rate, which the paired $ field is converted with. */
export default function YuanRateHint() {
   const { yuanExchangeRate } = useCurrentCompany();
   const yuanPerDollar = toYuanPerDollar(yuanExchangeRate?.dollar_per_yuan);

   if (!yuanPerDollar) {
      return <p className='mt-1 text-[11px] text-ca-red'>Bugungi yuan kursi belgilanmagan</p>;
   }
   return (
      <p className='mt-1 text-[11px] text-ca-text'>
         1 $ = <span className='font-semibold text-ca-heading'>{yuanPerDollar} ¥</span>
      </p>
   );
}
