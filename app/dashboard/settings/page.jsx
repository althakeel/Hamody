"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getAuth } from 'firebase/auth';
import toast from 'react-hot-toast';
import PageTitle from '@/components/PageTitle';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

export default function SettingsPage() {
  const { isArabic } = useStorefrontI18n();
  const tx = (en, ar) => (isArabic ? ar : en);
  const [settings, setSettings] = useState({
    emailNotifications: true,
    smsNotifications: false,
    orderUpdates: true,
    promotionalEmails: false,
    newsletter: true,
    language: 'en',
    currency: 'AED'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const auth = getAuth();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (!user) {
        router.push('/sign-in');
      } else {
        fetchSettings(user.uid);
      }
    });
    return () => unsubscribe();
  }, [auth, router]);

  const fetchSettings = async (userId) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/user-settings?userId=${userId}`);
      if (response.ok) {
        const data = await response.json();
        setSettings(prev => ({ ...prev, ...data.settings }));
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (key) => {
    setSettings(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleSelectChange = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleSave = async () => {
    const user = auth.currentUser;
    
    if (!user) {
      toast.error('Please sign in first');
      return;
    }

    try {
      setSaving(true);
      const response = await fetch('/api/user-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.uid,
          settings
        })
      });

      if (response.ok) {
        toast.success('Settings saved successfully');
      } else {
        toast.error('Failed to save settings');
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Error saving settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8 px-4 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">{tx('Loading settings...', 'جارٍ تحميل الإعدادات...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <PageTitle title={tx('Account Settings', 'إعدادات الحساب')} />
      
      <div className="storefront-navbar-inner">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">{tx('Account Settings', 'إعدادات الحساب')}</h1>

        {/* Notification Preferences */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">{tx('Notification Preferences', 'تفضيلات الإشعارات')}</h2>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-gray-200">
              <div>
                <p className="font-medium text-gray-900">{tx('Email Notifications', 'إشعارات البريد')}</p>
                <p className="text-sm text-gray-600">{tx('Receive updates via email', 'استلم التحديثات عبر البريد')}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.emailNotifications}
                  onChange={() => handleToggle('emailNotifications')}
                  className="sr-only peer"
                />
                <div className={`w-11 h-6 rounded-full transition ${
                  settings.emailNotifications ? 'bg-[#C8F404]' : 'bg-gray-300'
                }`} />
                <span className={`absolute left-1 w-4 h-4 bg-white rounded-full transition ${
                  settings.emailNotifications ? 'translate-x-5' : ''
                }`} />
              </label>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-gray-200">
              <div>
                <p className="font-medium text-gray-900">{tx('SMS Notifications', 'إشعارات الرسائل')}</p>
                <p className="text-sm text-gray-600">{tx('Receive updates via SMS', 'استلم التحديثات عبر الرسائل')}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.smsNotifications}
                  onChange={() => handleToggle('smsNotifications')}
                  className="sr-only peer"
                />
                <div className={`w-11 h-6 rounded-full transition ${
                  settings.smsNotifications ? 'bg-[#C8F404]' : 'bg-gray-300'
                }`} />
                <span className={`absolute left-1 w-4 h-4 bg-white rounded-full transition ${
                  settings.smsNotifications ? 'translate-x-5' : ''
                }`} />
              </label>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-gray-200">
              <div>
                <p className="font-medium text-gray-900">{tx('Order Updates', 'تحديثات الطلبات')}</p>
                <p className="text-sm text-gray-600">{tx('Get notified about your order status', 'احصل على إشعارات بحالة طلبك')}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.orderUpdates}
                  onChange={() => handleToggle('orderUpdates')}
                  className="sr-only peer"
                />
                <div className={`w-11 h-6 rounded-full transition ${
                  settings.orderUpdates ? 'bg-[#C8F404]' : 'bg-gray-300'
                }`} />
                <span className={`absolute left-1 w-4 h-4 bg-white rounded-full transition ${
                  settings.orderUpdates ? 'translate-x-5' : ''
                }`} />
              </label>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-gray-200">
              <div>
                <p className="font-medium text-gray-900">{tx('Promotional Emails', 'الرسائل الترويجية')}</p>
                <p className="text-sm text-gray-600">{tx('Receive special offers and deals', 'استلم العروض الخاصة')}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.promotionalEmails}
                  onChange={() => handleToggle('promotionalEmails')}
                  className="sr-only peer"
                />
                <div className={`w-11 h-6 rounded-full transition ${
                  settings.promotionalEmails ? 'bg-[#C8F404]' : 'bg-gray-300'
                }`} />
                <span className={`absolute left-1 w-4 h-4 bg-white rounded-full transition ${
                  settings.promotionalEmails ? 'translate-x-5' : ''
                }`} />
              </label>
            </div>

            <div className="flex items-center justify-between py-3">
              <div>
                <p className="font-medium text-gray-900">{tx('Newsletter', 'النشرة البريدية')}</p>
                <p className="text-sm text-gray-600">{tx('Subscribe to our weekly newsletter', 'اشترك في نشرتنا الأسبوعية')}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.newsletter}
                  onChange={() => handleToggle('newsletter')}
                  className="sr-only peer"
                />
                <div className={`w-11 h-6 rounded-full transition ${
                  settings.newsletter ? 'bg-[#C8F404]' : 'bg-gray-300'
                }`} />
                <span className={`absolute left-1 w-4 h-4 bg-white rounded-full transition ${
                  settings.newsletter ? 'translate-x-5' : ''
                }`} />
              </label>
            </div>
          </div>
        </div>

        {/* Preferences */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">{tx('Preferences', 'التفضيلات')}</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-2">
                {tx('Language', 'اللغة')}
              </label>
              <select
                value={settings.language}
                onChange={(e) => handleSelectChange('language', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-[#C8F404]"
              >
                <option value="en">{tx('English', 'الإنجليزية')}</option>
                <option value="ar">{tx('Arabic', 'العربية')}</option>
                <option value="hi">{tx('Hindi', 'الهندية')}</option>
                <option value="es">{tx('Spanish', 'الإسبانية')}</option>
                <option value="fr">{tx('French', 'الفرنسية')}</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-900 mb-2">
                {tx('Currency', 'العملة')}
              </label>
              <select
                value={settings.currency}
                onChange={(e) => handleSelectChange('currency', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-[#C8F404]"
              >
                <option value="AED">UAE Dirhams (AED)</option>
                <option value="USD">US Dollars ($)</option>
                <option value="EUR">Euro (€)</option>
                <option value="GBP">British Pounds (£)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex gap-4">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 bg-[#C8F404] text-[#05090D] px-6 py-3 rounded-lg hover:bg-[#ADD300] transition font-medium disabled:opacity-50"
          >
            {saving ? tx('Saving...', 'جارٍ الحفظ...') : tx('Save Settings', 'حفظ الإعدادات')}
          </button>
          <button
            onClick={() => router.back()}
            className="flex-1 bg-[#F8FAFA] text-[#05090D] px-6 py-3 rounded-lg hover:bg-[#F8FEE6] transition font-medium"
          >
            {tx('Cancel', 'إلغاء')}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
