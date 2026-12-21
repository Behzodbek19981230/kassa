# Backend uchun qo'llanma: mijozlarga Telegram orqali chek yuborish

> **Holat: frontda tayyor, backend kutilmoqda.** Hozircha faqat `is_staff=True` foydalanuvchilarga ko'rinadi (test). Backend ham shu endpointlarni hozircha `is_staff` bilan cheklashi kerak.

"Mijoz buyurtmalar tarixi" sahifasida:

- **Buyurtmalar** va **To'langan qarzlar** tablarida panel sarlavhasida "Telegramga yuborish" tugmasi va jadvalda "Telegram" ustuni bor.
- Yangi **Telegram yuborishlar** tabi bor: kunlar bo'yicha yig'indi → kun ichidagi cheklar → bitta chek (rasm + yuborish tarixi), qayta yuborish va Telegramdan o'chirish.

Barcha yangi endpointlar `/api/v1/telegram/receipts/` ostida. Chek turi (`receipt_type`):

| qiymat | manba |
|---|---|
| `order` | `OrderAccountHistory` (buyurtma cheki) |
| `debt_repayment` | `DebtRepayment` (qarz to'lovi cheki) |

Chek har doim **`receipt_type` + `object_id`** (buyurtma yoki to'lov `id`si) bilan aniqlanadi. Hali yuborilmagan chek uchun ham shu juftlik ishlatiladi, shuning uchun alohida "receipt id" kerak emas.

## Holatlar (`status`)

| qiymat | UI matni | ma'nosi |
|---|---|---|
| `not_sent` | Yuborilmagan | hech qachon yuborilmagan, mijoz botga ulangan |
| `queued` | Navbatda | batch ichida navbatda kutyapti |
| `sent` | Yuborildi | xabar mijoz chatiga tushdi |
| `failed` | Xato | Telegram qabul qilmadi (`error` da sababi, masalan "Mijoz botni bloklagan") |
| `deleted` | O'chirilgan | xabar mijoz chatidan o'chirildi |
| `not_connected` | Botga ulanmagan | mijozning tasdiqlangan bot chati yo'q, yuborib bo'lmaydi |

`not_connected` yozib qo'yilgan holat emas, har safar hisoblanadi: mijoz botga ulanmagan va chek hali yuborilmagan bo'lsa shu qaytadi.

## 1. Mavjud ro'yxatlarga qo'shimcha

### `GET /order-account-history/grouped/` va `GET /debt-repayment/grouped/`

Har bir qatorga `telegram_receipt` qo'shilsin:

```json
"telegram_receipt": { "status": "sent", "sent_at": "2026-12-18T10:05:00+05:00", "error": null }
```

Yangi filtr parametri: `telegram_status=<status>`.

## 2. Bir kunning cheklari

```
GET /telegram/receipts/?date=2026-12-12&receipt_type=order&status=failed&search=akrom&page=1&limit=10
```

`receipt_type`, `status`, `search` (mijoz FIO) ixtiyoriy. Javob:

```json
{
  "pagination": { "currentPage": 1, "lastPage": 1, "perPage": 10, "total": 10 },
  "summary": { "total": 10, "sent": 6, "failed": 1, "deleted": 1, "not_sent": 0, "not_connected": 2, "queued": 0 },
  "results": [
    {
      "receipt_type": "order",
      "object_id": 191,
      "number": 191,
      "date": "2026-12-12",
      "client": 45,
      "client_name": "Xusniddin aka Jumabozor",
      "total_amount": "1024.80",
      "paid_amount": "719.56",
      "remaining_debt": "305.24",
      "status": "sent",
      "error": null,
      "sent_at": "2026-12-21T09:42:00+05:00",
      "sent_by_name": "savdosoft",
      "attempts": 1,
      "can_delete": true
    }
  ]
}
```

- `summary` **filtrlarsiz** (`status`, `search` hisobga olinmaydi, `receipt_type` olinadi) butun kun bo'yicha hisoblanadi: kartochkalar va "Oldin yuborilgan / Botga ulanmagan" sonlari shundan olinadi.
- `total_amount`: buyurtmada "Mahsulot summasi", to'lovda to'langan summa.
- `remaining_debt`: mijozning shu chekdan keyingi qolgan qarzi.
- `can_delete`: `status == "sent"` va yuborilganiga 48 soat bo'lmagan.
- Draftga olingan (`is_delete`) buyurtma/to'lovlar ro'yxatga kirmaydi.

Bu endpoint "Telegramga yuborish" modalida ham ishlatiladi (`date` + `receipt_type` + `search`).

## 3. Kunlar bo'yicha yig'indi

```
GET /telegram/receipts/days/?start_date=2026-12-09&end_date=2026-12-13&receipt_type=order&page=1&limit=10
```

Kamida bitta chek bo'lgan kunlar, yangi sanadan eskisiga:

```json
{
  "pagination": { "currentPage": 1, "lastPage": 1, "perPage": 10, "total": 5 },
  "results": [
    {
      "date": "2026-12-12",
      "order_count": 10,
      "debt_repayment_count": 0,
      "total": 10,
      "sent": 6,
      "failed": 1,
      "deleted": 1,
      "not_sent": 0,
      "not_connected": 2,
      "last_sent_at": "2026-12-21T09:42:00+05:00"
    }
  ]
}
```

## 4. Namuna (preview)

```
GET /telegram/receipts/preview/?receipt_type=order&object_id=191
```

```json
{
  "caption": "🟢 BUYURTMA CHEKI\n━━━━━━━━━━━━━━\nMijoz: Xusniddin aka Jumabozor\nSana: 12.12.2026\nMahsulot summasi: 1 024.80 $\nTo'langan: 719.56 $\nQolgan qarz: 305.24 $\n\nXaridingiz uchun rahmat!",
  "image_url": "https://.../receipt-191.png"
}
```

Mijozga aynan shu rasm (`sendPhoto`) va shu `caption` boradi. Rasm hozirgi ma'lumotdan yasaladi (mavjud PDF chek bilan bir xil ko'rinish). Qarz to'lovi uchun sarlavha, masalan, `🟢 QARZ TO'LOVI CHEKI`.

## 5. Bitta chek tafsiloti

```
GET /telegram/receipts/detail/?receipt_type=order&object_id=191
```

2-banddagi qator + `image_url` + `history`:

```json
{
  "...": "2-banddagi barcha maydonlar",
  "image_url": "https://.../receipt-191.png",
  "history": [
    { "at": "2026-12-21T09:42:00+05:00", "text": "Mijozga yuborildi", "is_error": false },
    { "at": "2026-12-20T18:00:00+05:00", "text": "Xato: Mijoz botni bloklagan", "is_error": true }
  ]
}
```

## 6. Yuborish / qayta yuborish

```
POST /telegram/receipts/send/
{
  "items": [ { "receipt_type": "order", "object_id": 192 }, { "receipt_type": "order", "object_id": 191 } ],
  "delete_previous": true
}
```

- Fon vazifasi (celery va hokazo) yaratiladi, javob darhol batch bilan qaytadi (7-band shakli, `status: "processing"`).
- `not_connected` mijozlarning cheklari batchga kirmaydi (yoki darhol `not_connected` holatida qaytadi).
- `delete_previous: true` bo'lsa, oldin yuborilgan xabar (48 soat ichida bo'lsa) avval o'chiriladi, keyin yangisi yuboriladi. Mijoz chatida bitta, eng yangi chek qoladi.
- Rasm yuborish paytida hozirgi ma'lumotdan qayta yasaladi.
- Har urinishda `attempts` +1, `sent_by` = so'rov yuborgan foydalanuvchi, `history` ga yozuv.
- Telegram xatosi (`403 bot was blocked by the user` va hokazo) `failed` holatiga, o'qiladigan `error` matni bilan yoziladi.

## 7. Batch holati va to'xtatish

```
GET  /telegram/receipts/batches/{id}/
POST /telegram/receipts/batches/{id}/cancel/
```

```json
{
  "id": 17,
  "status": "processing",
  "date": "2026-12-12",
  "total": 7,
  "sent_count": 3,
  "failed_count": 1,
  "queued_count": 3,
  "items": [
    { "receipt_type": "order", "object_id": 190, "number": 190, "client_name": "Jaxongir aka Sayram", "status": "failed", "error": "Mijoz botni bloklagan" },
    { "receipt_type": "order", "object_id": 192, "number": 192, "client_name": "Akrom aka Quva", "status": "sent", "error": null },
    { "receipt_type": "order", "object_id": 187, "number": 187, "client_name": "267-dokon Donyor aka", "status": "queued", "error": null }
  ]
}
```

- `status`: `processing` → `done`, yoki `cancel` dan keyin `cancelled`.
- Front `processing` paytida har 2 soniyada so'raydi.
- `cancel`: navbatdagilar yuborilmaydi (`not_sent` ga qaytadi), yuborilganlari qoladi.
- `date`: batchdagi cheklar sanasi ("Yuborilganlarni ko'rish" shu kunni ochadi). Cheklar har xil kundan bo'lsa `null`.

## 8. Telegramdan o'chirish

```
POST /telegram/receipts/delete/
{ "items": [ { "receipt_type": "order", "object_id": 191 } ] }
```

```json
{
  "deleted": 1,
  "failed": 0,
  "results": [ { "receipt_type": "order", "object_id": 191, "status": "deleted", "error": null } ]
}
```

`deleteMessage` chaqiriladi (faqat 48 soat ichida ishlaydi). Buyurtma yoki to'lovning o'zi o'zgarmaydi. O'chirilgan chekni keyin qayta yuborish mumkin.

## Ruxsatlar

Hozircha (test) barcha endpointlar va ro'yxatlardagi `telegram_receipt` / `telegram_status` faqat `request.user.is_staff` uchun. Boshqalarga `403`.
