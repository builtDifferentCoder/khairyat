# WhatsApp Manager templates

Submit each language variant separately using the exact name, language, body and button order below. Select positional variables and leave Header and Footer blank. All templates use the UTILITY category. Have a fluent Urdu speaker review the five variants marked needsReview before submitting.

WhatsApp Manager may ask for a sample for the dynamic URL. Use `https://khairyat.com/ack/00000000-0000-4000-8000-000000000000~1796200000~AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA` if it asks for the full URL, or just the part after `/ack/` if it asks for the variable sample. This example does not acknowledge an alert.

[Meta template setup](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview) · [Supported languages](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/supported-languages)

## `khairyat_daily_checkin` · en

- Language · English (`en`)
- Category · UTILITY
- needsReview · false
- Body variable `{{1}}` · parent's display name (example Ammi)
- Button 1 · Quick reply · I'm fine
- Button 2 · Quick reply · Need help

Body

```text
Hello {{1}}, it's time for your daily Khairyat check-in. How are you today?
```

## `khairyat_daily_checkin` · ur

- Language · Urdu (`ur`)
- Category · UTILITY
- needsReview · true
- Body variable `{{1}}` · parent's display name (example امی)
- Button 1 · Quick reply · میں ٹھیک ہوں
- Button 2 · Quick reply · مدد چاہیے

Body

```text
السلام علیکم {{1}}، خیریت پر روزانہ حال بتانے کا وقت ہے۔ آج آپ کیسے ہیں؟
```

## `khairyat_checkin_reminder` · en

- Language · English (`en`)
- Category · UTILITY
- needsReview · false
- Body variable `{{1}}` · parent's display name (example Ammi)
- Button 1 · Quick reply · I'm fine
- Button 2 · Quick reply · Need help

Body

```text
Hello {{1}}, this is a reminder to complete your scheduled Khairyat check-in. How are you today?
```

## `khairyat_checkin_reminder` · ur

- Language · Urdu (`ur`)
- Category · UTILITY
- needsReview · true
- Body variable `{{1}}` · parent's display name (example امی)
- Button 1 · Quick reply · میں ٹھیک ہوں
- Button 2 · Quick reply · مدد چاہیے

Body

```text
السلام علیکم {{1}}، یہ خیریت پر مقررہ وقت کا حال بتانے کی یاد دہانی ہے۔ آج آپ کیسے ہیں؟
```

## `khairyat_missed_checkin` · en

- Language · English (`en`)
- Category · UTILITY
- needsReview · false
- Body variable `{{1}}` · parent's display name (example Ammi)
- Button 1 · Visit website · Checked, all good
- URL type · Dynamic
- URL · `https://khairyat.com/ack/{{1}}`
- URL variable `{{1}}` · signed, expiring alert token

Body

```text
Khairyat check-in update: {{1}} hasn't replied to today's check-in. Please reach out to see how they're doing. After checking in with them, use the button below to update Khairyat.
```

## `khairyat_missed_checkin` · ur

- Language · Urdu (`ur`)
- Category · UTILITY
- needsReview · true
- Body variable `{{1}}` · parent's display name (example امی)
- Button 1 · Visit website · پوچھ لیا، سب ٹھیک ہے
- URL type · Dynamic
- URL · `https://khairyat.com/ack/{{1}}`
- URL variable `{{1}}` · signed, expiring alert token

Body

```text
خیریت کی اطلاع: {{1}} نے آج اپنا حال نہیں بتایا۔ براہ کرم ان سے رابطہ کر کے حال پوچھ لیجیے۔ بات کرنے کے بعد نیچے دیے گئے بٹن سے خیریت کو بتائیں۔
```

## `khairyat_need_help` · en

- Language · English (`en`)
- Category · UTILITY
- needsReview · false
- Body variable `{{1}}` · parent's display name (example Ammi)
- Button 1 · Visit website · Checked, all good
- URL type · Dynamic
- URL · `https://khairyat.com/ack/{{1}}`
- URL variable `{{1}}` · signed, expiring alert token

Body

```text
Khairyat check-in update: {{1}} selected Need help. Please reach out to ask what they need. After checking in with them, use the button below to update Khairyat.
```

## `khairyat_need_help` · ur

- Language · Urdu (`ur`)
- Category · UTILITY
- needsReview · true
- Body variable `{{1}}` · parent's display name (example امی)
- Button 1 · Visit website · پوچھ لیا، سب ٹھیک ہے
- URL type · Dynamic
- URL · `https://khairyat.com/ack/{{1}}`
- URL variable `{{1}}` · signed, expiring alert token

Body

```text
خیریت کی اطلاع: {{1}} نے مدد چاہیے کا انتخاب کیا ہے۔ براہ کرم ان سے رابطہ کر کے پوچھیں کہ کیا چاہیے۔ بات کرنے کے بعد نیچے دیے گئے بٹن سے خیریت کو بتائیں۔
```

## `khairyat_backup_contact` · en

- Language · English (`en`)
- Category · UTILITY
- needsReview · false
- Body variable `{{1}}` · parent's display name (example Ammi)
- Button 1 · Visit website · Checked, all good
- URL type · Dynamic
- URL · `https://khairyat.com/ack/{{1}}`
- URL variable `{{1}}` · signed, expiring alert token

Body

```text
You're the backup contact for {{1}} on Khairyat. No contact has confirmed today's check-in follow-up. Please reach out, then use the button below to update Khairyat.
```

## `khairyat_backup_contact` · ur

- Language · Urdu (`ur`)
- Category · UTILITY
- needsReview · true
- Body variable `{{1}}` · parent's display name (example امی)
- Button 1 · Visit website · پوچھ لیا، سب ٹھیک ہے
- URL type · Dynamic
- URL · `https://khairyat.com/ack/{{1}}`
- URL variable `{{1}}` · signed, expiring alert token

Body

```text
آپ خیریت پر {{1}} کے متبادل رابطہ ہیں۔ آج کسی رابطے نے حال پوچھنے کی تصدیق نہیں کی۔ براہ کرم ان سے رابطہ کریں، پھر نیچے دیے گئے بٹن سے خیریت کو بتائیں۔
```
