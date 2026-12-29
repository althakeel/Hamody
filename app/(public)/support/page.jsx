'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import axios from 'axios'
import { auth } from '@/lib/firebase'
import { onAuthStateChanged } from 'firebase/auth'
import {
  HAMODY_SUPPORT_EMAIL,
  HAMODY_CUSTOMER_SUPPORT_PHONE,
  HAMODY_CUSTOMER_SUPPORT_TEL,
  formatCustomerSupportPhoneDisplay,
} from '@/lib/storeContact'
import { HAMODY_SUPPORT_HOURS_EN, HAMODY_SUPPORT_HOURS_AR } from '@/lib/businessIdentity'
import { useStorefrontI18n } from '@/lib/useStorefrontI18n'

const SUPPORT_COPY = {
  en: {
    title: 'How Can We Help?',
    hours: `Support hours: ${HAMODY_SUPPORT_HOURS_EN}`,
    fillRequired: 'Please fill in all required fields',
    submitFailed: 'Failed to submit support ticket. Please try again.',
    options: [
      { icon: '❓', title: 'Quick Answers', desc: 'Find answers to common questions', link: '/faq' },
      { icon: '✓', title: 'Track Order', desc: 'Check your order status', link: '/track-order' },
      { icon: '↩️', title: 'Return or complain', desc: 'Signed-in return form, or guest form below', link: '/return-request' },
      { icon: '💬', title: 'FAQ & Help', desc: 'Browse our help center', link: '/help' },
    ],
    ticketTitle: 'Submit a Ticket',
    guestNote: 'No account needed. Use this form for a complaint or return request. Include your order number if you have one.',
    guestOrders: 'Signed-in customers can also start a return from',
    myOrders: 'My Orders',
    thanks: 'Thank you. We received your message and will reply during business hours.',
    viewTickets: 'View your tickets',
    name: 'Name *',
    namePlaceholder: 'Your name',
    email: 'Email *',
    issueType: 'Issue Type *',
    issues: [
      ['Return Request', 'Return Request'],
      ['Complaint', 'Complaint'],
      ['Order Issue', 'Order Issue'],
      ['Product Question', 'Product Question'],
      ['Payment Issue', 'Payment Issue'],
      ['Account Issue', 'Account Issue'],
      ['Other', 'Other'],
    ],
    priority: 'Priority *',
    priorities: [
      ['low', 'Low'],
      ['normal', 'Normal'],
      ['high', 'High'],
      ['urgent', 'Urgent'],
    ],
    orderNumber: 'Order Number (Optional)',
    orderPlaceholder: 'If related to an order',
    subject: 'Subject *',
    subjectPlaceholder: 'Brief subject',
    message: 'Message *',
    messagePlaceholder: 'Describe your issue in detail...',
    submitting: 'Submitting...',
    submitTicket: 'Submit Support Ticket',
    submitGuest: 'Submit complaint or return request',
    otherWays: 'Other Ways to Reach Us',
    emailLabel: 'Email',
    emailHint: 'We reply during business hours, usually the next business day',
    liveChat: 'Live Chat',
    liveChatHint: 'Chat with our team in real-time during business hours',
    businessHours: 'Business hours',
    phone: 'Phone:',
    not247: 'We are not a 24/7 desk. Messages sent after hours are answered on the next business day.',
    stillQuestions: 'Still have questions?',
    browseFaq: 'Browse our FAQ',
  },
  ar: {
    title: 'كيف يمكننا مساعدتك؟',
    hours: `ساعات الدعم: ${HAMODY_SUPPORT_HOURS_AR}`,
    fillRequired: 'يرجى تعبئة جميع الحقول المطلوبة',
    submitFailed: 'تعذر إرسال تذكرة الدعم. يرجى المحاولة مرة أخرى.',
    options: [
      { icon: '❓', title: 'إجابات سريعة', desc: 'اعثر على إجابات للأسئلة الشائعة', link: '/faq' },
      { icon: '✓', title: 'تتبع الطلب', desc: 'تحقق من حالة طلبك', link: '/track-order' },
      { icon: '↩️', title: 'إرجاع أو شكوى', desc: 'نموذج الإرجاع بعد تسجيل الدخول، أو النموذج أدناه للزوار', link: '/return-request' },
      { icon: '💬', title: 'الأسئلة والمساعدة', desc: 'تصفح مركز المساعدة', link: '/help' },
    ],
    ticketTitle: 'أرسل طلب دعم',
    guestNote: 'لا حاجة لحساب. استخدم هذا النموذج لشكوى أو طلب إرجاع. أضف رقم الطلب إن وُجد.',
    guestOrders: 'يمكن للعملاء المسجّلين أيضًا بدء الإرجاع من',
    myOrders: 'طلباتي',
    thanks: 'شكرًا لك. استلمنا رسالتك وسنرد خلال ساعات العمل.',
    viewTickets: 'عرض تذاكرك',
    name: 'الاسم *',
    namePlaceholder: 'اسمك',
    email: 'البريد الإلكتروني *',
    issueType: 'نوع المشكلة *',
    issues: [
      ['Return Request', 'طلب إرجاع'],
      ['Complaint', 'شكوى'],
      ['Order Issue', 'مشكلة في الطلب'],
      ['Product Question', 'سؤال عن منتج'],
      ['Payment Issue', 'مشكلة في الدفع'],
      ['Account Issue', 'مشكلة في الحساب'],
      ['Other', 'أخرى'],
    ],
    priority: 'الأولوية *',
    priorities: [
      ['low', 'منخفضة'],
      ['normal', 'عادية'],
      ['high', 'مرتفعة'],
      ['urgent', 'عاجلة'],
    ],
    orderNumber: 'رقم الطلب (اختياري)',
    orderPlaceholder: 'إذا كان مرتبطًا بطلب',
    subject: 'الموضوع *',
    subjectPlaceholder: 'موضوع مختصر',
    message: 'الرسالة *',
    messagePlaceholder: 'صف مشكلتك بالتفصيل...',
    submitting: 'جارٍ الإرسال...',
    submitTicket: 'إرسال تذكرة الدعم',
    submitGuest: 'إرسال شكوى أو طلب إرجاع',
    otherWays: 'طرق أخرى للتواصل',
    emailLabel: 'البريد الإلكتروني',
    emailHint: 'نرد خلال ساعات العمل، عادة في يوم العمل التالي',
    liveChat: 'الدردشة المباشرة',
    liveChatHint: 'تحدث مع فريقنا مباشرة خلال ساعات العمل',
    businessHours: 'ساعات العمل',
    phone: 'الهاتف:',
    not247: 'لسنا مكتبًا يعمل على مدار الساعة. تُجاب الرسائل بعد ساعات العمل في يوم العمل التالي.',
    stillQuestions: 'ما زالت لديك أسئلة؟',
    browseFaq: 'تصفح الأسئلة الشائعة',
  },
}

export default function SupportPage() {
  const { isArabic } = useStorefrontI18n()
  const copy = isArabic ? SUPPORT_COPY.ar : SUPPORT_COPY.en
  const [user, setUser] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    orderNumber: '',
    subject: '',
    message: '',
    issue: 'Other',
    priority: 'normal'
  })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u ?? null)
      if (u) {
        setFormData(prev => ({
          ...prev,
          name: u.displayName || '',
          email: u.email || ''
        }))
      }
    })
    return () => unsub()
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.name || !formData.email || !formData.subject || !formData.message) {
      setError(copy.fillRequired)
      return
    }

    setLoading(true)
    setError('')
    setSuccess(false)

    try {
      // Prepare ticket data matching the API format
      const looksLikeObjectId = /^[a-fA-F0-9]{24}$/.test(String(formData.orderNumber || '').trim())
      const ticketData = {
        subject: formData.subject,
        category: formData.issue,
        description: formData.orderNumber && !looksLikeObjectId
          ? `Order: ${formData.orderNumber}\n\n${formData.message}`
          : formData.message,
        priority: formData.priority || 'normal',
        orderId: looksLikeObjectId ? formData.orderNumber : undefined
      }

      if (user) {
        const token = await auth.currentUser.getIdToken(true)
        await axios.post('/api/tickets', ticketData, {
          headers: { Authorization: `Bearer ${token}` }
        })
      } else {
        await axios.post('/api/contact', {
          name: formData.name,
          email: formData.email,
          topic: formData.issue,
          orderNumber: formData.orderNumber,
          message: `${formData.subject}\n\n${formData.message}`,
        })
      }

      setSuccess(true)
      setFormData({ 
        name: user?.displayName || '', 
        email: user?.email || '', 
        orderNumber: '', 
        subject: '', 
        message: '', 
        issue: 'Other',
        priority: 'normal'
      })
      setTimeout(() => setSuccess(false), 5000)
    } catch (err) {
      console.error('Submit error:', err)
      setError(err.response?.data?.error || copy.submitFailed)
    } finally {
      setLoading(false)
    }
  }

  const supportOptions = copy.options

  const fieldClass = 'w-full px-4 py-2.5 rounded-lg border border-[#E2E7E8] bg-white text-[#05090D] placeholder:text-[#879198]/45 focus:border-[#C8F404] focus:ring-2 focus:ring-[#C8F404]/25 outline-none transition'

  return (
    <div className="bg-white" dir={isArabic ? 'rtl' : 'ltr'}>
      <div className="bg-[#05090D] text-white py-12">
        <div className="storefront-navbar-inner">
          <h1 className="text-4xl font-bold mb-2">{copy.title}</h1>
          <p className="text-[#C8F404] text-lg">{copy.hours}</p>
        </div>
      </div>

      <div className="storefront-navbar-inner py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
          {supportOptions.map((option, idx) => (
            <Link key={idx} href={option.link} className="group">
              <div className="bg-white rounded-xl p-5 border border-[#E2E7E8] hover:border-[#05090D] hover:shadow-lg transition text-center">
                <div className="text-3xl mb-3 text-[#05090D] group-hover:scale-110 transition">{option.icon}</div>
                <h3 className="font-semibold text-[#05090D] mb-1">{option.title}</h3>
                <p className="text-[#5E6870] text-sm">{option.desc}</p>
              </div>
            </Link>
          ))}
        </div>

        <div className="grid lg:grid-cols-2 gap-8 mb-12">
          {/* Contact Form */}
          <div className="bg-white rounded-2xl border border-[#E2E7E8] p-8 shadow-sm">
            <h2 className="text-2xl font-bold text-[#05090D] mb-6">{copy.ticketTitle}</h2>
            
            {!user && (
              <div className="mb-6 p-4 bg-[#F8FAFA] border border-[#E2E7E8] rounded-lg text-[#05090D]">
                {copy.guestNote}
                {' '}{copy.guestOrders}{' '}
                <Link href="/orders" className="font-semibold text-[#05090D] underline">{copy.myOrders}</Link>.
              </div>
            )}

            {success && (
              <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg text-green-800">
                ✓ {copy.thanks}
                {user ? (
                  <>
                    {' '}
                    <Link href="/dashboard/tickets" className="font-semibold text-[#05090D] underline">{copy.viewTickets}</Link>
                  </>
                ) : null}
              </div>
            )}

            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
                ✗ {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#5E6870] mb-2">{copy.name}</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder={copy.namePlaceholder}
                    readOnly={!!user}
                    className={`${fieldClass} ${user ? 'bg-[#F8FAFA] cursor-not-allowed' : ''}`}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#5E6870] mb-2">{copy.email}</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="your@email.com"
                    readOnly={!!user}
                    className={`${fieldClass} ${user ? 'bg-[#F8FAFA] cursor-not-allowed' : ''}`}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#5E6870] mb-2">{copy.issueType}</label>
                  <select
                    name="issue"
                    value={formData.issue}
                    onChange={handleChange}
                    className={fieldClass}
                  >
                    {copy.issues.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#5E6870] mb-2">{copy.priority}</label>
                  <select
                    name="priority"
                    value={formData.priority}
                    onChange={handleChange}
                    className={fieldClass}
                  >
                    {copy.priorities.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#5E6870] mb-2">{copy.orderNumber}</label>
                <input
                  type="text"
                  name="orderNumber"
                  value={formData.orderNumber}
                  onChange={handleChange}
                  placeholder={copy.orderPlaceholder}
                  className={fieldClass}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#5E6870] mb-2">{copy.subject}</label>
                <input
                  type="text"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  placeholder={copy.subjectPlaceholder}
                  className={fieldClass}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#5E6870] mb-2">{copy.message}</label>
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  placeholder={copy.messagePlaceholder}
                  rows="5"
                  className={`${fieldClass} resize-none`}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#C8F404] hover:bg-[#ADD300] disabled:bg-slate-400 disabled:cursor-not-allowed text-[#05090D] font-semibold py-3 rounded-lg transition"
              >
                {loading ? copy.submitting : user ? copy.submitTicket : copy.submitGuest}
              </button>
            </form>
          </div>

          {/* Contact Information */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#E2E7E8] p-8 shadow-sm">
              <h2 className="text-2xl font-bold text-[#05090D] mb-6">{copy.otherWays}</h2>
              
              <div className="space-y-6">
                <div>
                  <div className="flex items-start gap-3 mb-2">
                    <span className="text-2xl">📧</span>
                    <div>
                      <p className="font-medium text-[#05090D]">{copy.emailLabel}</p>
                      <a href={`mailto:${HAMODY_SUPPORT_EMAIL}`} className="text-[#05090D] hover:underline">{HAMODY_SUPPORT_EMAIL}</a>
                      <p className="text-sm text-[#5E6870] mt-1">{copy.emailHint}</p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#E2E7E8] pt-6">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">💬</span>
                    <div>
                      <p className="font-medium text-[#05090D]">{copy.liveChat}</p>
                      <p className="text-[#5E6870] text-sm mt-1">{copy.liveChatHint}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#F8FAFA] rounded-2xl border border-[#E2E7E8] p-8">
              <h3 className="text-lg font-bold text-[#05090D] mb-3">{copy.businessHours}</h3>
              <p className="text-[#05090D] text-sm mb-3">{isArabic ? HAMODY_SUPPORT_HOURS_AR : HAMODY_SUPPORT_HOURS_EN}</p>
              <p className="text-[#05090D] text-sm mb-3">
                {copy.phone}{' '}
                <a href={HAMODY_CUSTOMER_SUPPORT_TEL} dir="ltr" className="font-semibold text-[#05090D] underline">
                  {formatCustomerSupportPhoneDisplay(HAMODY_CUSTOMER_SUPPORT_PHONE)}
                </a>
              </p>
              <p className="text-[#5E6870] text-sm">
                {copy.not247}
              </p>
            </div>
          </div>
        </div>

        {/* FAQ Link */}
        <div className="text-center py-8 border-t border-[#E2E7E8]">
          <p className="text-[#5E6870] mb-4">{copy.stillQuestions}</p>
          <Link href="/faq" className="inline-flex items-center gap-2 bg-[#C8F404] hover:bg-[#ADD300] text-[#05090D] font-medium px-6 py-3 rounded-lg transition">
            {copy.browseFaq}
          </Link>
        </div>
      </div>
    </div>
  );
}
