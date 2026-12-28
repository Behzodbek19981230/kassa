import {
   FaBuilding,
   FaEdit,
   FaExclamationTriangle,
   FaInstagram,
   FaMapMarkerAlt,
   FaPhone,
   FaTelegramPlane,
   FaUser,
   FaYoutube,
} from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Panel, Skeleton, Tooltip } from '@/components/ui';
import RichTextView from '@/components/RichTextView';
import { useCurrentCompany } from '@/lib/company';
import { getApiErrorMessage } from '@/lib/errors';
import { resolveMediaUrl } from '@/lib/media';
import { useCompanyQuery } from '@/services/company/company.queries';

/** Receipts the Telegram bot may send to the client by itself. */
const AUTO_RECEIPTS = [
   { key: 'is_order_sent_avto_telegram', label: 'Buyurtma cheki' },
   { key: 'is_order_debt_sent_avto_telegram', label: "Qarz to'lovi cheki" },
   { key: 'is_vozvrat_sent_avto_telegram', label: 'Vozvrat cheki' },
] as const;

function SectionTitle({ children }: { children: React.ReactNode }) {
   return <div className='mb-3 text-[11px] font-semibold tracking-wide text-ca-theme uppercase'>{children}</div>;
}

/** One labelled fact with a round icon; an empty value hides the whole item. */
function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value?: string | null }) {
   if (!value?.trim()) return null;
   return (
      <div className='flex items-start gap-3'>
         <div className='mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ca-theme/10 text-ca-theme'>
            {icon}
         </div>
         <div className='min-w-0'>
            <div className='text-xs text-ca-text'>{label}</div>
            <div className='text-sm wrap-break-word whitespace-pre-line font-semibold text-ca-heading'>
               <span>{value}</span>
            </div>
         </div>
      </div>
   );
}

/** A responsible person: name in bold, phone under it; whichever is empty is left out. */
function PersonItem({ name, phone }: { name?: string | null; phone?: string | null }) {
   return (
      <div className='flex items-start gap-3'>
         <div className='mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ca-theme/10 text-ca-theme'>
            <FaUser />
         </div>
         <div className='min-w-0'>
            {name?.trim() && <div className='text-sm font-semibold wrap-break-word text-ca-heading'>{name}</div>}
            {phone?.trim() && <div className='text-xs text-ca-text'>{phone}</div>}
         </div>
      </div>
   );
}

function SocialLink({
   href,
   label,
   icon,
   className,
}: {
   href?: string | null;
   label: string;
   icon: React.ReactNode;
   className: string;
}) {
   if (!href) return null;
   return (
      <Tooltip content={label}>
         <a
            href={href}
            target='_blank'
            rel='noreferrer'
            aria-label={label}
            className={`flex h-10 w-10 items-center justify-center rounded-full text-lg text-white shadow-sm transition-transform hover:scale-105 ${className}`}
         >
            {icon}
         </a>
      </Tooltip>
   );
}

export default function AboutPage() {
   const navigate = useNavigate();
   const { companyId, isSuperAdmin } = useCurrentCompany();
   const { data: company, isLoading, isFetching, isError, error, refetch } = useCompanyQuery(companyId);

   const region = company?.region_detail?.name;
   const district = company?.district_detail?.name;
   const location = [region, district].filter(Boolean).join(', ');
   const telegramUsername = company?.telegram_bot_username?.replace(/^@/, '');
   const hasSocialLinks =
      !!telegramUsername || !!company?.telegram_channel_url || !!company?.instagram_url || !!company?.youtube_url;
   // "Mas'ul shaxslar": the name is the heading, the phone sits under it; a person with neither is hidden.
   const responsiblePeople = [
      { name: company?.super_admin_name, phone: company?.super_admin_phone },
      { name: company?.admin_name, phone: company?.admin_phone },
   ].filter((p) => p.name?.trim() || p.phone?.trim());

   return (
      <>

         <Panel
            title="Tashkilot ma'lumotlari"
            actions={
               isSuperAdmin &&
               company && (
                  <Button
                     variant='warning'
                     size='icon'
                     aria-label='Tahrirlash'
                     onClick={() => navigate('/system/about/edit')}
                  >
                     <FaEdit />
                  </Button>
               )
            }
            onReload={() => {
               refetch();
            }}
         >
            {isLoading || isFetching ? (
               <div className='flex flex-col gap-5 sm:flex-row'>
                  <Skeleton className='h-28 w-28 shrink-0 rounded-2xl' />
                  <div className='flex flex-1 flex-col gap-3'>
                     <Skeleton className='h-5 w-56' />
                     <Skeleton className='h-3 w-32' />
                     <Skeleton className='mt-3 h-3 w-full' />
                     <Skeleton className='h-3 w-full' />
                     <Skeleton className='h-3 w-2/3' />
                  </div>
               </div>
            ) : isError ? (
               <div className='flex flex-col items-center gap-2 py-10 text-center text-ca-text'>
                  <FaExclamationTriangle className='text-4xl text-ca-red' />
                  <div>{getApiErrorMessage(error, 'Xatolik yuz berdi')}</div>
               </div>
            ) : !company ? (
               <div className='py-10 text-center text-ca-text'>Tashkilot topilmadi</div>
            ) : (
               <div>
                  <div className='flex flex-col gap-5 sm:flex-row sm:items-start'>
                     {company.logo ? (
                        <img
                           src={resolveMediaUrl(company.logo)}
                           alt={company.name}
                           className='h-28 w-28 shrink-0 self-start rounded-2xl border border-ca-border object-contain '
                        />
                     ) : (
                        <div className='flex h-28 w-28 shrink-0 items-center justify-center self-start rounded-2xl bg-ca-theme/10 text-4xl text-ca-theme'>
                           <FaBuilding />
                        </div>
                     )}

                     <div className='min-w-0 flex-1'>
                        <div className='text-xl font-semibold '>{company.name}</div>
                        {company.firma_name?.trim() && (
                           <div className='mt-1 text-sm text-ca-text'>
                              Firma: <span className='font-semibold text-ca-heading'>{company.firma_name}</span>
                           </div>
                        )}
                        <div className='mt-1.5 flex flex-wrap items-center gap-2'>
                           {company.code && <span className='text-xs text-ca-text'>Kod: {company.code}</span>}
                           <Badge variant={company.is_active ? 'success' : 'danger'}>
                              {company.is_active ? 'Faol' : 'Nofaol'}
                           </Badge>
                           {company.is_logistika && <Badge variant='inverse'>Logistika</Badge>}
                        </div>

                        {hasSocialLinks && (
                           <div className='mt-4 flex flex-wrap items-center gap-2.5'>
                              <SocialLink
                                 href={telegramUsername ? `https://t.me/${telegramUsername}` : null}
                                 label='Telegram bot'
                                 icon={<FaTelegramPlane />}
                                 className='bg-[#26A5E4]'
                              />
                              <SocialLink
                                 href={company.telegram_channel_url}
                                 label='Telegram kanal'
                                 icon={<FaTelegramPlane />}
                                 className='bg-[#26A5E4]'
                              />
                              <SocialLink
                                 href={company.instagram_url}
                                 label='Instagram'
                                 icon={<FaInstagram />}
                                 className='bg-linear-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7]'
                              />
                              <SocialLink
                                 href={company.youtube_url}
                                 label='YouTube'
                                 icon={<FaYoutube />}
                                 className='bg-[#FF0000]'
                              />
                           </div>
                        )}
                     </div>
                  </div>

                  <div className='mt-6 grid grid-cols-1 gap-x-6 gap-y-5 border-t border-ca-border pt-5 sm:grid-cols-2 lg:grid-cols-4'>
                     <InfoItem icon={<FaPhone />} label='Telefon' value={company.phone} />
                     {responsiblePeople.map((person, i) => (
                        <PersonItem key={i} name={person.name} phone={person.phone} />
                     ))}
                     <InfoItem icon={<FaMapMarkerAlt />} label='Hudud' value={location} />
                  </div>
                  {company.address?.trim() && (
                     <div className='mt-5'>
                        <InfoItem icon={<FaBuilding />} label='Manzil' value={company.address} />
                     </div>
                  )}

                  <div className='mt-6 border-t border-ca-border pt-5'>
                     <SectionTitle>Cheklarni mijozga avtomatik yuborish</SectionTitle>
                     <div className='flex flex-wrap gap-x-8 gap-y-3'>
                        {AUTO_RECEIPTS.map(({ key, label }) => (
                           <div key={key} className='flex items-center gap-2 text-sm text-ca-heading'>
                              {label}
                              <Badge variant={company[key] ? 'success' : 'danger'}>
                                 {company[key] ? 'Yoqilgan' : "O'chirilgan"}
                              </Badge>
                           </div>
                        ))}
                     </div>
                  </div>

                  {company.employee_responsibilities?.trim() && (
                     <div className='mt-6 border-t border-ca-border pt-5'>
                        <SectionTitle>Hodim mas'uliyatlari</SectionTitle>
                        <RichTextView
                           html={company.employee_responsibilities}
                           className='max-w-5xl text-sm text-ca-heading'
                        />
                     </div>
                  )}
               </div>
            )}
         </Panel>
      </>
   );
}
