# AhmedAI - Project State

## الهدف
مساعد ذكاء اصطناعي عام يعمل محلياً على Android، بواجهة شات عربية، مع إمكانية إضافة الإنترنت والصوت والذاكرة لاحقاً.

## البيئة
- الجهاز: Android / Redmi Note 15 5G
- المشروع: ~/AhmedAI
- الواجهة: React + TypeScript + Vite
- النموذج: Nile-Chat-4B Q4_K_M
- محرك التشغيل: llama.cpp
- ملف النموذج: ~/storage/downloads/Nile-Chat-4B-Q4_K_M.gguf

## حالة النموذج
- llama-server تم بناؤه وتشغيله بنجاح.
- العنوان المحلي: http://127.0.0.1:8080
- اختبار API للمحادثة نجح.
- لا نعرّض السيرفر للإنترنت حالياً.

## حالة الواجهة
- واجهة Claude هي التصميم الأساسي المعتمد.
- ممنوع إعادة تصميمها دون طلب.
- تم استرجاع src/index.css من src_backup_studio.
- آخر عملية build نجحت.
- يجب التأكد من شكل الواجهة فعلياً قبل أي تعديل جديد.

## الربط
- ملف الربط: frontend/src/services/aiAdapter.ts
- Vite proxy يوجّه /api إلى localhost:8080.
- يجب فحص توافق aiAdapter.ts مع App.tsx قبل اعتماد الربط نهائياً.

## النسخ الاحتياطية
- frontend/src_backup_studio/
- frontend/src_backup/
- frontend/backup-ui/
- frontend/vite.config.backup.ts
- frontend/src/services/aiAdapter.backup.ts

## طريقة العمل
- فحص قبل التعديل.
- نسخة احتياطية قبل التغييرات المهمة.
- الحفاظ على الواجهة والوظائف الموجودة.
- اختبار build بعد كل مرحلة.
- مزامنة نسخة Termux مع نسخة Acode في shared storage عند الحاجة.

## الخطوة التالية
1. فحص ملفات App.tsx و aiAdapter.ts و types/ahmedai.ts.
2. التأكد من أن الواجهة كما صممها Claude.
3. إكمال ربط الواجهة بالنموذج المحلي واختباره من داخل الشات.
4. بعد نجاح المحادثة، نبدأ تعليمات هوية AhmedAI ثم نظام الذاكرة.
