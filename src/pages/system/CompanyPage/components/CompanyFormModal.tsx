import { zodResolver } from '@hookform/resolvers/zod';
import { lazy, Suspense, useEffect, useState, type ChangeEvent, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
   Button,
   Checkbox,
   Combobox,
   type ComboboxLoadParams,
   type ComboboxLoadResult,
   FormField,
   Input,
   Modal,
   ModalBody,
   ModalContent,
   ModalFooter,
   ModalHeader,
   ModalTitle,
   Skeleton,
   Textarea,
   useNotification,
} from '@/components/ui';
import { resolveMediaUrl } from '@/lib/media';
import { formatUzPhone, UZ_PHONE_REGEX } from '@/lib/phone';
import { useCreateCompanyMutation, useUpdateCompanyMutation } from '@/services/company/company.queries';
import type { Company, CompanyPayload } from '@/services/company/company.types';
import { districtService } from '@/services/district/district.service';
import { regionService } from '@/services/region/region.service';

import { getApiErrorMessage } from '@/lib/errors';

// Loaded only when the form opens: the editor is a large dependency used nowhere else.
const RichTextEditor = lazy(() => import('@/components/RichTextEditor'));

const MAX_RESPONSIBILITIES_LENGTH = 20_000;

/** The backend keeps these as strings of at most 255 characters. */
const optionalText = z.string().trim().max(255, "255 ta belgidan oshmasligi kerak");

/** An optional phone: empty, or a full "+998 XX XXX XX XX". */
const optionalPhone = z
   .string()
   .refine((v) => v === '' || UZ_PHONE_REGEX.test(v), "Telefon raqami to'liq kiritilishi shart");

const companyFormSchema = z.object({
   name: z.string().min(1, 'Nomi kiritilishi shart'),
   firma_name: optionalText,
   code: z.string().min(1, 'Kodi kiritilishi shart'),
   phone: z.string().regex(UZ_PHONE_REGEX, "Telefon raqami to'liq kiritilishi shart"),
   super_admin_name: optionalText,
   super_admin_phone: optionalPhone,
   admin_name: optionalText,
   admin_phone: optionalPhone,
   region: z.string().min(1, 'Viloyat tanlanishi shart'),
   district: z.string().min(1, 'Tuman tanlanishi shart'),
   address: z.string().min(1, 'Manzil kiritilishi shart'),
   active: z.boolean(),
   is_logistika: z.boolean(),
   is_order_sent_avto_telegram: z.boolean(),
   is_order_debt_sent_avto_telegram: z.boolean(),
   is_vozvrat_sent_avto_telegram: z.boolean(),
   telegram_bot_username: z.string(),
   telegram_channel_url: z.string(),
   instagram_url: z.string(),
   youtube_url: z.string(),
   employee_responsibilities: z
      .string()
      .max(MAX_RESPONSIBILITIES_LENGTH, "Matn juda uzun: formatlash bilan birga 20 000 belgidan oshmasligi kerak"),
});

/** Receipts the client may get through the Telegram bot without anyone pressing "Yuborish". */
const AUTO_TELEGRAM_FIELDS = [
   { name: 'is_order_sent_avto_telegram', label: 'Buyurtma chekini avtomatik yuborish' },
   { name: 'is_order_debt_sent_avto_telegram', label: "Qarz to'lovi chekini avtomatik yuborish" },
   { name: 'is_vozvrat_sent_avto_telegram', label: 'Vozvrat chekini avtomatik yuborish' },
] as const;

type CompanyFormValues = z.infer<typeof companyFormSchema>;

interface CompanyFormModalProps {
   open: boolean;
   setOpen: (open: boolean) => void;
   mode: 'create' | 'edit';
   item?: Company;
}

/** An optional phone field: stays empty until a digit is typed, and goes back to empty when all digits are erased. */
function toOptionalPhone(value: string) {
   const digits = value.replace(/\D/g, '').replace(/^998/, '');
   return digits ? formatUzPhone(value) : '';
}

function SectionTitle({ children }: { children: ReactNode }) {
   return (
      <div className='mb-2 mt-4 text-[11px] font-semibold tracking-wide text-ca-theme uppercase first:mt-0'>
         {children}
      </div>
   );
}

export default function CompanyFormModal({ open, setOpen, mode, item }: CompanyFormModalProps) {
   const { notify } = useNotification();
   const [formError, setFormError] = useState('');
   const [logoFile, setLogoFile] = useState<File | null>(null);
   const [logoPreview, setLogoPreview] = useState<string | undefined>(resolveMediaUrl(item?.logo));

   const {
      register,
      control,
      handleSubmit,
      setValue,
      watch,
      formState: { errors },
   } = useForm<CompanyFormValues>({
      resolver: zodResolver(companyFormSchema),
      defaultValues:
         mode === 'edit' && item
            ? {
               name: item.name,
               firma_name: item.firma_name ?? '',
               code: item.code,
               phone: formatUzPhone(item.phone ?? ''),
               super_admin_name: item.super_admin_name ?? '',
               super_admin_phone: toOptionalPhone(item.super_admin_phone ?? ''),
               admin_name: item.admin_name ?? '',
               admin_phone: toOptionalPhone(item.admin_phone ?? ''),
               region: item.region ? String(item.region) : '',
               district: item.district ? String(item.district) : '',
               address: item.address,
               active: item.is_active,
               is_logistika: item.is_logistika ?? true,
               is_order_sent_avto_telegram: item.is_order_sent_avto_telegram ?? false,
               is_order_debt_sent_avto_telegram: item.is_order_debt_sent_avto_telegram ?? false,
               is_vozvrat_sent_avto_telegram: item.is_vozvrat_sent_avto_telegram ?? false,
               telegram_bot_username: item.telegram_bot_username ?? '',
               telegram_channel_url: item.telegram_channel_url ?? '',
               instagram_url: item.instagram_url ?? '',
               youtube_url: item.youtube_url ?? '',
               employee_responsibilities: item.employee_responsibilities ?? '',
            }
            : {
               name: '',
               firma_name: '',
               code: '',
               phone: '+998',
               super_admin_name: '',
               super_admin_phone: '',
               admin_name: '',
               admin_phone: '',
               region: '',
               district: '',
               address: '',
               active: true,
               is_logistika: true,
               is_order_sent_avto_telegram: false,
               is_order_debt_sent_avto_telegram: false,
               is_vozvrat_sent_avto_telegram: false,
               telegram_bot_username: '',
               telegram_channel_url: '',
               instagram_url: '',
               youtube_url: '',
               employee_responsibilities: '',
            },
   });

   const regionValue = watch('region');

   const createMutation = useCreateCompanyMutation();
   const updateMutation = useUpdateCompanyMutation();
   const isSaving = createMutation.isPending || updateMutation.isPending;

   useEffect(() => {
      return () => {
         if (logoFile && logoPreview) URL.revokeObjectURL(logoPreview);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [logoFile]);

   const loadRegionOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
      const result = await regionService.list({ search: search || undefined, page, limit: 20 });
      return {
         options: result.results.map((r) => ({ value: String(r.id), label: r.name })),
         hasMore: result.pagination.currentPage < result.pagination.lastPage,
      };
   };

   const loadDistrictOptions = async ({ search, page }: ComboboxLoadParams): Promise<ComboboxLoadResult> => {
      if (!regionValue) return { options: [], hasMore: false };
      const result = await districtService.list({
         region: Number(regionValue),
         search: search || undefined,
         page,
         limit: 20,
      });
      return {
         options: result.results.map((d) => ({ value: String(d.id), label: d.name })),
         hasMore: result.pagination.currentPage < result.pagination.lastPage,
      };
   };

   const handleRegionChange = (value: string) => {
      setValue('region', value);
      setValue('district', '');
   };

   const handleLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0] ?? null;
      setLogoFile(file);
      setLogoPreview(file ? URL.createObjectURL(file) : resolveMediaUrl(item?.logo));
   };

   const onSubmit = handleSubmit(async (values) => {
      setFormError('');
      const payload: CompanyPayload = {
         name: values.name.trim(),
         firma_name: values.firma_name,
         code: values.code.trim(),
         phone: values.phone.trim(),
         super_admin_name: values.super_admin_name,
         super_admin_phone: values.super_admin_phone,
         admin_name: values.admin_name,
         admin_phone: values.admin_phone,
         region: Number(values.region),
         district: Number(values.district),
         address: values.address.trim(),
         is_active: values.active,
         is_logistika: values.is_logistika,
         is_order_sent_avto_telegram: values.is_order_sent_avto_telegram,
         is_order_debt_sent_avto_telegram: values.is_order_debt_sent_avto_telegram,
         is_vozvrat_sent_avto_telegram: values.is_vozvrat_sent_avto_telegram,
         telegram_bot_username: values.telegram_bot_username.trim(),
         telegram_channel_url: values.telegram_channel_url.trim(),
         instagram_url: values.instagram_url.trim(),
         youtube_url: values.youtube_url.trim(),
      };
      // An empty text is sent only to clear a saved one, so a new company keeps the backend's default.
      if (values.employee_responsibilities || item?.employee_responsibilities) {
         payload.employee_responsibilities = values.employee_responsibilities;
      }

      try {
         if (mode === 'edit' && item) {
            await updateMutation.mutateAsync({ id: item.id, payload, logo: logoFile });
            notify({ title: 'Tashkilot yangilandi' });
         } else {
            await createMutation.mutateAsync({ payload, logo: logoFile });
            notify({ title: "Tashkilot qo'shildi" });
         }
         setOpen(false);
      } catch (err) {
         setFormError(getApiErrorMessage(err, 'Saqlashda xatolik yuz berdi'));
      }
   });

   /** One responsible person: number badge, name and phone. */
   const responsiblePerson = (index: number, nameKey: 'super_admin_name' | 'admin_name', phoneKey: 'super_admin_phone' | 'admin_phone') => (
      <div className='mb-3 flex items-start gap-3'>
         <div className='mt-7 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ca-theme/15 text-[11px] font-semibold text-ca-theme'>
            {index}
         </div>
         <div className='grid flex-1 grid-cols-2 gap-3'>
            <FormField label='Ism' error={errors[nameKey]?.message} horizontal={false} className='mb-0'>
               <Input placeholder='Ism familiya' {...register(nameKey)} />
            </FormField>
            <FormField label='Telefon raqami' error={errors[phoneKey]?.message} horizontal={false} className='mb-0'>
               <Controller
                  name={phoneKey}
                  control={control}
                  render={({ field }) => (
                     <Input
                        inputMode='numeric'
                        placeholder='+998 __ ___ __ __'
                        value={field.value}
                        onChange={(e) => field.onChange(toOptionalPhone(e.target.value))}
                        onBlur={field.onBlur}
                     />
                  )}
               />
            </FormField>
         </div>
      </div>
   );

   return (
      <Modal open={open} onOpenChange={setOpen}>
         <ModalContent className='max-w-2xl'>
            <ModalHeader>
               <ModalTitle>{mode === 'edit' ? 'Tashkilotni tahrirlash' : "Tashkilot qo'shish"}</ModalTitle>
            </ModalHeader>
            <form onSubmit={onSubmit} noValidate>
               <ModalBody>
                  {formError && (
                     <div className='mb-3 rounded border border-ca-danger-border bg-ca-danger-bg px-3 py-2 text-xs text-ca-red'>
                        {formError}
                     </div>
                  )}

                  <SectionTitle>Asosiy ma'lumotlar</SectionTitle>
                  <FormField label='Logo' horizontal={false} className='mb-3'>
                     <div className='flex items-center gap-3'>
                        {logoPreview ? (
                           <img
                              src={logoPreview}
                              alt='Logo'
                              className='h-14 w-14 rounded-lg border border-ca-border object-contain'
                           />
                        ) : (
                           <div className='flex h-14 w-14 items-center justify-center rounded-lg border border-ca-border bg-ca-silver text-[11px] text-ca-text'>
                              Logo
                           </div>
                        )}
                        <input type='file' accept='image/*' onChange={handleLogoChange} className='text-xs' />
                     </div>
                  </FormField>
                  <div className='mb-3 grid grid-cols-2 gap-3'>
                     <FormField label='Nomi' error={errors.name?.message} required horizontal={false} className='mb-0'>
                        <Input {...register('name')} />
                     </FormField>
                     <FormField label='Firma nomi' error={errors.firma_name?.message} horizontal={false} className='mb-0'>
                        <Input placeholder='Masalan: Elegant Chinni MChJ' {...register('firma_name')} />
                     </FormField>
                  </div>
                  <div className='mb-3 grid grid-cols-2 gap-3'>
                     <FormField label='Kodi' error={errors.code?.message} required horizontal={false} className='mb-0'>
                        <Input {...register('code')} />
                     </FormField>
                     <FormField label='Telefon' error={errors.phone?.message} required horizontal={false} className='mb-0'>
                        <Controller
                           name='phone'
                           control={control}
                           render={({ field }) => (
                              <Input
                                 inputMode='numeric'
                                 placeholder='+998 XX XXX XX XX'
                                 value={field.value}
                                 onChange={(e) => field.onChange(formatUzPhone(e.target.value))}
                                 onBlur={field.onBlur}
                              />
                           )}
                        />
                     </FormField>
                  </div>

                  <SectionTitle>Mas'ul shaxslar</SectionTitle>
                  {responsiblePerson(1, 'super_admin_name', 'super_admin_phone')}
                  {responsiblePerson(2, 'admin_name', 'admin_phone')}

                  <SectionTitle>Manzil</SectionTitle>
                  <div className='mb-3 grid grid-cols-2 gap-3'>
                     <FormField label='Viloyat' error={errors.region?.message} required horizontal={false} className='mb-0'>
                        <Controller
                           name='region'
                           control={control}
                           render={({ field }) => (
                              <Combobox
                                 value={field.value}
                                 onChange={handleRegionChange}
                                 loadOptions={loadRegionOptions}
                                 selectedLabel={item?.region_detail?.name}
                                 placeholder='Tanlang...'
                                 searchPlaceholder='Viloyat qidirish...'
                                 clearable
                              />
                           )}
                        />
                     </FormField>
                     <FormField label='Tuman' error={errors.district?.message} required horizontal={false} className='mb-0'>
                        <Controller
                           name='district'
                           control={control}
                           render={({ field }) => (
                              <Combobox
                                 value={field.value}
                                 onChange={field.onChange}
                                 loadOptions={loadDistrictOptions}
                                 selectedLabel={item?.district_detail?.name}
                                 placeholder='Tanlang...'
                                 searchPlaceholder='Tuman qidirish...'
                                 disabled={!regionValue}
                                 clearable
                              />
                           )}
                        />
                     </FormField>
                  </div>
                  <FormField label='Manzil' error={errors.address?.message} required horizontal={false} className='mb-3'>
                     <Textarea rows={2} {...register('address')} />
                  </FormField>

                  <SectionTitle>Ijtimoiy tarmoqlar</SectionTitle>
                  <div className='mb-3 grid grid-cols-2 gap-3'>
                     <FormField label='Telegram bot' error={errors.telegram_bot_username?.message} horizontal={false} className='mb-0'>
                        <Input placeholder='@username' {...register('telegram_bot_username')} />
                     </FormField>
                     <FormField label='Telegram kanal' error={errors.telegram_channel_url?.message} horizontal={false} className='mb-0'>
                        <Input placeholder='https://t.me/...' {...register('telegram_channel_url')} />
                     </FormField>
                  </div>
                  <div className='mb-4 grid grid-cols-2 gap-3'>
                     <FormField label='Instagram' error={errors.instagram_url?.message} horizontal={false} className='mb-0'>
                        <Input placeholder='https://instagram.com/...' {...register('instagram_url')} />
                     </FormField>
                     <FormField label='YouTube' error={errors.youtube_url?.message} horizontal={false} className='mb-0'>
                        <Input placeholder='https://youtube.com/...' {...register('youtube_url')} />
                     </FormField>
                  </div>

                  <SectionTitle>Cheklarni mijozga avtomatik yuborish</SectionTitle>
                  <div className='mb-4'>
                     {AUTO_TELEGRAM_FIELDS.map(({ name, label }) => (
                        <Controller
                           key={name}
                           name={name}
                           control={control}
                           render={({ field }) => (
                              <Checkbox label={label} checked={field.value} onCheckedChange={(v) => field.onChange(!!v)} />
                           )}
                        />
                     ))}
                     <p className='text-[11px] text-ca-text'>
                        Faqat botga ulangan va tasdiqlangan mijozlarga boradi. Yoqilguncha yaratilgan yozuvlar o'zi
                        yuborilmaydi.
                     </p>
                  </div>

                  <SectionTitle>Hodim mas'uliyatlari</SectionTitle>
                  <FormField
                     label="Hodim ma'lumotnomasi (PDF) uchun matn"
                     error={errors.employee_responsibilities?.message}
                     horizontal={false}
                     className='mb-4'
                  >
                     <Controller
                        name='employee_responsibilities'
                        control={control}
                        render={({ field }) => (
                           <Suspense fallback={<Skeleton className='h-52' />}>
                              <RichTextEditor value={field.value} onChange={field.onChange} ariaLabel="Hodim mas'uliyatlari" />
                           </Suspense>
                        )}
                     />
                     {mode === 'create' && (
                        <p className='mt-1 text-[11px] text-ca-text'>Bo'sh qoldirilsa, tayyor boshlang'ich matn qo'yiladi.</p>
                     )}
                  </FormField>

                  <div className='flex items-center gap-6'>
                     <Controller
                        name='active'
                        control={control}
                        render={({ field }) => (
                           <Checkbox inline label='Faol' checked={field.value} onCheckedChange={(v) => field.onChange(!!v)} />
                        )}
                     />
                     <Controller
                        name='is_logistika'
                        control={control}
                        render={({ field }) => (
                           <Checkbox
                              inline
                              label='Logistika'
                              checked={field.value}
                              onCheckedChange={(v) => field.onChange(!!v)}
                           />
                        )}
                     />
                  </div>
               </ModalBody>
               <ModalFooter>
                  <Button type='button' variant='white' onClick={() => setOpen(false)}>
                     Bekor qilish
                  </Button>
                  <Button type='submit' variant='success' loading={isSaving}>
                     Saqlash
                  </Button>
               </ModalFooter>
            </form>
         </ModalContent>
      </Modal>
   );
}
