# إعداد الإدارة والنشر

صفحة الإدارة موجودة في `admin.html` ولا يظهر رابطها في منيو العملاء. الحماية تعتمد على Supabase Auth وRLS؛ إخفاء عنوان الصفحة وحده ليس وسيلة حماية.

## إعداد قاعدة البيانات

1. اختر مشروع Supabase المخصص لـ TIFA أو أنشئ مشروعًا جديدًا.
2. افتح SQL Editor وشغّل `admin-setup.sql`.
3. من Authentication → Users أنشئ مستخدمين مؤكّدين، واضبط كلمة مرور كل مدير هناك:

   ```text
   boka@tifa-admin.example
   atif@tifa-admin.example
   ```

   هذه معرفات داخلية وليست صناديق بريد. صفحة الإدارة تعرض اختيار اسم المدير وكلمة المرور فقط.
4. امنح الحسابين صلاحية الإدارة من SQL Editor:

   ```sql
   insert into public.menu_admins (user_id)
   select id from auth.users
   where email in ('boka@tifa-admin.example', 'atif@tifa-admin.example')
   on conflict (user_id) do nothing;
   ```

5. من إعدادات API انسخ Project URL وPublishable key. ضع القيم في `supabase-config.js` داخل `url` و`publishableKey`. لا تضع Secret أو service_role key في ملفات الواجهة.

## تشغيل الموقع

ارفع ملفات المشروع كما هي إلى استضافة ملفات ثابتة. العميل يقرأ النسخة المنشورة من `menu_config` عند توفر الاتصال، ويستخدم البيانات المضمنة كنسخة احتياطية عند تعذر الاتصال. افتح `admin.html` وسجّل الدخول. عدّل المنتج أو القسم أو معلومات المطعم، ثم اضغط «حفظ ونشر التغييرات».

قبل أول نشر من لوحة الإدارة، المنيو المضمن هو المعروض للعملاء. أول حفظ ينشئ سجل `main` في قاعدة البيانات.

## التشغيل المحلي

افتح `index.html` في متصفح أو استخدم خادم ملفات ثابت. صفحة الإدارة لن تقبل تسجيل الدخول قبل إعداد Supabase، لكن المنيو العام يعمل بالبيانات المحلية.
