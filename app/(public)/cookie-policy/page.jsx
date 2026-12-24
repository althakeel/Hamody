'use client';

import PolicyPageLayout from '@/components/PolicyPageLayout';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const PAGE_COPY = {
  en: {
    title: 'Cookie Policy',
    intro: 'Information about the cookies and similar technologies we use on hamody.com.',
    sections: [
      {
        title: '1. What Are Cookies?',
        body: 'Cookies are small text files stored on your device to help websites function, remember preferences, and analyze usage.',
      },
      {
        title: '2. Types of Cookies We Use',
        items: [
          'Essential cookies for core site functions',
          'Preference cookies to remember choices',
          'Analytics cookies to understand usage and improve services',
          'Marketing cookies where applicable, to show relevant content',
        ],
      },
      {
        title: '3. Managing Cookies',
        body: 'You can manage cookies via your browser settings. Disabling certain cookies may affect site functionality.',
      },
      {
        title: '4. Updates',
        body: 'We may update this policy to reflect changes in technology or regulations.',
      },
    ],
  },
  ar: {
    title: 'سياسة ملفات تعريف الارتباط',
    intro: 'معلومات عن ملفات تعريف الارتباط والتقنيات المشابهة التي نستخدمها على hamody.com.',
    sections: [
      {
        title: '1. ما هي ملفات تعريف الارتباط؟',
        body: 'ملفات تعريف الارتباط هي ملفات نصية صغيرة تُحفظ على جهازك لمساعدة المواقع على العمل وتذكّر التفضيلات وتحليل الاستخدام.',
      },
      {
        title: '2. أنواع ملفات تعريف الارتباط التي نستخدمها',
        items: [
          'ملفات أساسية لوظائف الموقع الرئيسية',
          'ملفات تفضيلات لتذكّر اختياراتك',
          'ملفات تحليل لفهم الاستخدام وتحسين الخدمات',
          'ملفات تسويق عند الاقتضاء لعرض محتوى ذي صلة',
        ],
      },
      {
        title: '3. إدارة ملفات تعريف الارتباط',
        body: 'يمكنك إدارة ملفات تعريف الارتباط من إعدادات المتصفح. تعطيل بعض الملفات قد يؤثر على عمل الموقع.',
      },
      {
        title: '4. التحديثات',
        body: 'قد نحدّث هذه السياسة لتعكس التغييرات في التقنية أو الأنظمة.',
      },
    ],
  },
};

export default function CookiePolicyPage() {
  const { isArabic } = useStorefrontI18n();
  const copy = isArabic ? PAGE_COPY.ar : PAGE_COPY.en;

  return (
    <PolicyPageLayout dir={isArabic ? 'rtl' : undefined}>
      <h1 className="text-3xl font-bold text-gray-900 mb-2">{copy.title}</h1>
      <p className="text-gray-600 mb-8">{copy.intro}</p>

      <div className="space-y-6 border border-gray-200 rounded-xl p-6">
        {copy.sections.map((section) => (
          <section key={section.title}>
            <h2 className="font-semibold text-gray-900 mb-2">{section.title}</h2>
            {section.body ? <p className="text-gray-700">{section.body}</p> : null}
            {section.items ? (
              <ul className="list-disc ps-5 text-gray-700 space-y-1">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </PolicyPageLayout>
  );
}
