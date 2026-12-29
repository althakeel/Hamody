'use client'
import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import axios from 'axios';
import toast from 'react-hot-toast';
import { Upload, X, RefreshCw, Undo2, StarIcon } from 'lucide-react';
import { OrderListSkeleton } from '@/components/home/HomeSectionSkeletons';
import PageTitle from '@/components/PageTitle';
import { useAuth } from '@/lib/useAuth';
import { getOrderLineItemDisplayName, getOrderLineProduct } from '@/lib/orderDisplay';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';


function ReturnRequestForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const orderId = searchParams.get('orderId');
    const { user, loading: authLoading, getToken } = useAuth();
    const isLoaded = !authLoading;
    const isSignedIn = Boolean(user);
    const { isArabic } = useStorefrontI18n();
    const tx = (en, ar) => (isArabic ? ar : en);

    const [loading, setLoading] = useState(true);
    const [order, setOrder] = useState(null);
    const [formData, setFormData] = useState({
        type: 'RETURN',
        reason: '',
        description: '',
        images: [],
        imageFiles: [],
        videos: [],
        videoFiles: [],
        fastProcess: false,
        productRating: 0,
        deliveryRating: 0,
        reviewText: '',
        items: [],
        refundMethod: 'ORIGINAL',
        pickupAddress: {
            name: '',
            phone: '',
            email: '',
            street: '',
            city: '',
            state: '',
            zip: '',
            country: 'United Arab Emirates',
            instructions: '',
        },
    });
    const [uploading, setUploading] = useState(false);
    const [daysSinceDelivery, setDaysSinceDelivery] = useState(null);
    const [submitted, setSubmitted] = useState(null);
    const [infoRequest, setInfoRequest] = useState(null);

    useEffect(() => {
        if (!isLoaded) return;
        if (!isSignedIn) {
            router.push('/sign-in');
            return;
        }
        if (!orderId) {
            toast.error(tx('Order ID is required', 'رقم الطلب مطلوب'));
            router.push('/orders');
            return;
        }
        fetchOrder();
    }, [isLoaded, isSignedIn, orderId, isArabic]);

    const fetchOrder = async () => {
        try {
            const token = await getToken();
            if (!token) {
                router.push('/sign-in');
                return;
            }
            const { data } = await axios.get(`/api/orders?orderId=${encodeURIComponent(orderId)}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const foundOrder = data.order;
            if (!foundOrder) {
                toast.error(tx('Order not found', 'الطلب غير موجود'));
                router.push('/orders');
                return;
            }
            if (foundOrder.status !== 'DELIVERED') {
                toast.error(tx('Only delivered orders can be returned/replaced', 'يمكن إرجاع أو استبدال الطلبات المسلّمة فقط'));
                router.push('/orders');
                return;
            }

            const deliveredDate = foundOrder.orderDelivered || foundOrder.whatsappSentAt?.orderDelivered || foundOrder.updatedAt
                ? new Date(foundOrder.orderDelivered || foundOrder.whatsappSentAt?.orderDelivered || foundOrder.updatedAt)
                : null;
            const dsd = deliveredDate ? Math.floor((new Date() - deliveredDate) / (1000 * 60 * 60 * 24)) : 999;
            setDaysSinceDelivery(dsd);

            const shipping = foundOrder.shippingAddress || foundOrder.addressId || {};
            const items = (foundOrder.orderItems || []).map((item, index) => ({
                itemIndex: index,
                selected: index === 0,
                quantity: 1,
                max: Number(item.quantity || 1),
            }));

            setFormData((prev) => ({
                ...prev,
                items,
                pickupAddress: {
                    name: shipping.name || foundOrder.guestName || '',
                    phone: shipping.phone || foundOrder.guestPhone || '',
                    email: shipping.email || foundOrder.guestEmail || '',
                    street: shipping.street || '',
                    city: shipping.city || '',
                    state: shipping.state || '',
                    zip: shipping.zip || '',
                    country: shipping.country || 'United Arab Emirates',
                    instructions: '',
                },
            }));
            setOrder(foundOrder);
            const existing = (foundOrder.returnRequests || []).find((row) => row.status === 'INFO_REQUIRED');
            if (existing) setInfoRequest(existing);
        } catch (error) {
            toast.error(error?.response?.data?.error || tx('Failed to fetch order', 'تعذر تحميل الطلب'));
            router.push('/orders');
        } finally {
            setLoading(false);
        }
    };

    const handleImageUpload = async (e) => {
        const files = Array.from(e.target.files);
        if (files.length + formData.images.length > 5) {
            toast.error(tx('Maximum 5 images allowed', 'يُسمح بـ 5 صور كحد أقصى'));
            return;
        }

        setUploading(true);
        try {
            // For preview only; actual upload will happen on submit via form-data
            const previews = files.map((file) => URL.createObjectURL(file));
            setFormData(prev => ({
                ...prev,
                images: [...prev.images, ...previews],
                imageFiles: [...prev.imageFiles, ...files]
            }));
        } catch (error) {
            toast.error(tx('Failed to upload images', 'تعذر رفع الصور'));
        } finally {
            setUploading(false);
        }
    };

    const handleVideoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 50 * 1024 * 1024) { // 50MB limit
            toast.error(tx('Video size must be less than 50MB', 'يجب أن يكون حجم الفيديو أقل من 50 ميغابايت'));
            return;
        }

        setUploading(true);
        try {
            // For preview; upload on submit
            const videoUrl = URL.createObjectURL(file);
            setFormData(prev => ({
                ...prev,
                videos: [...prev.videos, videoUrl],
                videoFiles: [...prev.videoFiles, file]
            }));
        } catch (error) {
            toast.error(tx('Failed to upload video', 'تعذر رفع الفيديو'));
        } finally {
            setUploading(false);
        }
    };

    const removeImage = (index) => {
        setFormData(prev => ({
            ...prev,
            images: prev.images.filter((_, i) => i !== index),
            imageFiles: prev.imageFiles.filter((_, i) => i !== index)
        }));
    };

    const removeVideo = (index) => {
        setFormData(prev => ({
            ...prev,
            videos: prev.videos.filter((_, i) => i !== index),
            videoFiles: prev.videoFiles.filter((_, i) => i !== index)
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.reason) {
            toast.error(tx('Please select a reason', 'يرجى اختيار سبب'));
            return;
        }

        const selectedItems = formData.items.filter((item) => item.selected);
        if (!selectedItems.length) {
            toast.error(tx('Select at least one product', 'اختر منتجًا واحدًا على الأقل'));
            return;
        }

        try {
            const token = await getToken();
            const fd = new FormData();
            fd.append('orderId', orderId);
            fd.append('type', formData.type);
            fd.append('reason', formData.reason);
            fd.append('description', formData.description || '');
            fd.append('fastProcess', String(!!formData.fastProcess));
            fd.append('refundMethod', formData.refundMethod);
            fd.append('pickupAddress', JSON.stringify(formData.pickupAddress));
            fd.append('items', JSON.stringify(selectedItems.map((item) => ({
                itemIndex: item.itemIndex,
                quantity: item.quantity,
            }))));
            if (formData.productRating) fd.append('productRating', String(formData.productRating));
            if (formData.deliveryRating) fd.append('deliveryRating', String(formData.deliveryRating));
            if (formData.reviewText) fd.append('reviewText', formData.reviewText);
            formData.imageFiles.forEach((file) => fd.append('images', file));
            formData.videoFiles.forEach((file) => fd.append('videos', file));

            const { data } = await axios.post('/api/return-request', fd, {
                headers: { Authorization: `Bearer ${token}` }
            });

            setSubmitted(data.request);
            if (data.eligible === false) {
                toast.error(data.eligibility?.reason || data.message || tx('Request is not eligible', 'الطلب غير مؤهل'));
            } else {
                toast.success(tx(
                  `Request ${data.request?.returnNumber} submitted`,
                  `تم إرسال الطلب ${data.request?.returnNumber}`,
                ));
            }
        } catch (error) {
            toast.error(error?.response?.data?.error || tx('Failed to submit request', 'تعذر إرسال الطلب'));
        }
    };

    if (!isLoaded || loading) return <OrderListSkeleton />;

    if (submitted) {
        return (
            <div className="bg-gray-50 py-8" dir={isArabic ? 'rtl' : 'ltr'}>
                <div className="storefront-navbar-inner min-h-[60vh]">
                <div className="max-w-3xl">
                    <PageTitle heading={tx('Return / Replace', 'إرجاع / استبدال')} text={tx('Your request has been recorded', 'تم تسجيل طلبك')} path="/orders" linkText={tx('Back to Orders', 'العودة إلى الطلبات')} />
                    <div className="bg-white rounded-xl shadow-lg p-6 mt-6 space-y-3">
                        <p className="text-lg font-semibold text-gray-900">{submitted.returnNumber}</p>
                        <p className="text-gray-700">{submitted.statusLabel}</p>
                        {submitted.eligibilityReason ? (
                            <p className="text-red-700">{submitted.eligibilityReason}</p>
                        ) : (
                            <p className="text-gray-600">{tx('We will notify you as the request is reviewed and pickup is scheduled.', 'سنُعلمك عند مراجعة الطلب وجدولة الاستلام.')}</p>
                        )}
                        <button
                            type="button"
                            onClick={() => router.push('/orders')}
                            className="mt-4 bg-orange-500 text-white py-3 px-6 rounded-lg hover:bg-orange-600"
                        >
                            {tx('Back to My Orders', 'العودة إلى طلباتي')}
                        </button>
                    </div>
                </div>
                </div>
            </div>
        );
    }

    if (infoRequest) {
        const handleExtra = async (e) => {
            e.preventDefault();
            try {
                const token = await getToken();
                const fd = new FormData();
                fd.append('id', infoRequest.id);
                fd.append('description', formData.description || '');
                formData.imageFiles.forEach((file) => fd.append('images', file));
                formData.videoFiles.forEach((file) => fd.append('videos', file));
                const { data } = await axios.patch('/api/return-request', fd, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                toast.success(data.message || tx('Additional information sent', 'تم إرسال المعلومات الإضافية'));
                setSubmitted(data.request);
                setInfoRequest(null);
            } catch (error) {
                toast.error(error?.response?.data?.error || tx('Failed to upload', 'تعذر الرفع'));
            }
        };
        return (
            <div className="bg-gray-50 py-8" dir={isArabic ? 'rtl' : 'ltr'}>
                <div className="storefront-navbar-inner min-h-[60vh]">
                <div className="max-w-3xl">
                    <PageTitle heading={tx('Return / Replace', 'إرجاع / استبدال')} text={tx(`${infoRequest.returnNumber} needs more information`, `${infoRequest.returnNumber} يحتاج إلى مزيد من المعلومات`)} path="/orders" linkText={tx('Back to Orders', 'العودة إلى الطلبات')} />
                    <div className="bg-white rounded-xl shadow-lg p-6 mt-6 space-y-4">
                        <p className="text-gray-700">{infoRequest.infoRequestedMessage}</p>
                        <textarea
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            rows="4"
                            className="w-full px-4 py-3 border rounded-lg"
                            placeholder={tx('Add more details...', 'أضف مزيدًا من التفاصيل...')}
                        />
                        <label className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-lg cursor-pointer">
                            <Upload size={20} />
                            <span>{tx('Upload additional photos', 'رفع صور إضافية')}</span>
                            <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
                        </label>
                        <button type="button" onClick={handleExtra} className="w-full bg-orange-500 text-white py-3 rounded-lg">
                            {tx('Submit additional information', 'إرسال المعلومات الإضافية')}
                        </button>
                    </div>
                </div>
                </div>
            </div>
        );
    }
    const returnEligible = order?.orderItems?.filter((item) => getOrderLineProduct(item).allowReturn !== false) || [];
    const replacementEligible = order?.orderItems?.filter((item) => getOrderLineProduct(item).allowReplacement !== false) || [];

    return (
        <div className="bg-gray-50 py-8" dir={isArabic ? 'rtl' : 'ltr'}>
            <div className="storefront-navbar-inner min-h-[60vh]">
            <div className="max-w-3xl">
                <PageTitle 
                    heading={tx('Return / Replace', 'إرجاع / استبدال')}
                    text={tx(
                      'Request a return within 7 calendar days after delivery for an eligible item. Wrong, damaged, defective or not-as-described items follow the Return Policy and are not limited by that commercial window.',
                      'اطلب الإرجاع خلال 7 أيام تقويمية بعد التسليم لمنتج مؤهل. المنتجات الخاطئة أو التالفة أو المعيبة أو غير المطابقة للوصف تتبع سياسة الإرجاع ولا تتقيد بهذه المدة التجارية.',
                    )}
                    linkText={tx('Back to Orders', 'العودة إلى الطلبات')}
                />

                {/* Product Eligibility Info */}
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mt-6">
                    <h3 className="font-semibold text-blue-900 mb-2">{tx('Product Eligibility', 'أهلية المنتج')}</h3>
                    <div className="text-sm text-blue-800 space-y-1">
                        <p>✓ <strong>{returnEligible.length}</strong> {tx('product(s) eligible for return', 'منتج مؤهل للإرجاع')}</p>
                        <p>✓ <strong>{replacementEligible.length}</strong> {tx('product(s) eligible for replacement', 'منتج مؤهل للاستبدال')}</p>
                        {returnEligible.length === 0 && replacementEligible.length === 0 && (
                            <p className="text-red-600 font-medium mt-2">{tx('No products in this order are eligible for return or replacement.', 'لا توجد منتجات في هذا الطلب مؤهلة للإرجاع أو الاستبدال.')}</p>
                        )}
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-lg p-6 mt-6">
                    {/* Request Type */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-3">
                            {tx('Request Type *', 'نوع الطلب *')}
                        </label>
                        <div className="flex gap-4">
                            <button
                                type="button"
                                onClick={() => returnEligible.length > 0 && daysSinceDelivery <= 7 && setFormData({...formData, type: 'RETURN'})}
                                disabled={returnEligible.length === 0 || (daysSinceDelivery !== null && daysSinceDelivery > 7)}
                                className={`flex-1 py-3 px-4 rounded-lg border-2 transition flex items-center justify-center gap-2 ${
                                    formData.type === 'RETURN'
                                        ? 'border-red-500 bg-red-50 text-red-700'
                                        : (returnEligible.length === 0 || (daysSinceDelivery !== null && daysSinceDelivery > 7))
                                        ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                                        : 'border-gray-300 hover:border-gray-400'
                                }`}
                            >
                                <Undo2 size={20} />
                                {tx('Return Product', 'إرجاع المنتج')}
                                {(returnEligible.length === 0 || (daysSinceDelivery !== null && daysSinceDelivery > 7)) && <span className="text-xs">{tx('(Not Available)', '(غير متاح)')}</span>}
                            </button>
                            <button
                                type="button"
                                onClick={() => replacementEligible.length > 0 && setFormData({...formData, type: 'REPLACEMENT'})}
                                disabled={replacementEligible.length === 0}
                                className={`flex-1 py-3 px-4 rounded-lg border-2 transition flex items-center justify-center gap-2 ${
                                    formData.type === 'REPLACEMENT'
                                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                                        : replacementEligible.length === 0
                                        ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                                        : 'border-gray-300 hover:border-gray-400'
                                }`}
                            >
                                <RefreshCw size={20} />
                                {tx('Replace Product', 'استبدال المنتج')}
                                {replacementEligible.length === 0 && <span className="text-xs">{tx('(Not Available)', '(غير متاح)')}</span>}
                            </button>
                        </div>
                        {daysSinceDelivery !== null && daysSinceDelivery > 7 && daysSinceDelivery <= 15 && (
                            <p className="mt-2 text-sm text-blue-600">{tx('Return period is over. You can still request a replacement within 15 days of delivery.', 'انتهت مدة الإرجاع. يمكنك طلب الاستبدال خلال 15 يومًا من التسليم.')}</p>
                        )}
                    </div>

                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-3">{tx('Product *', 'المنتج *')}</label>
                        <div className="space-y-3">
                            {(order?.orderItems || []).map((item, index) => {
                                const selected = formData.items.find((row) => row.itemIndex === index);
                                const product = getOrderLineProduct(item);
                                return (
                                    <label key={index} className="flex items-start gap-3 border border-gray-200 rounded-lg p-3">
                                        <input
                                            type="checkbox"
                                            className="mt-1"
                                            checked={Boolean(selected?.selected)}
                                            onChange={(e) => setFormData((prev) => ({
                                                ...prev,
                                                items: prev.items.map((row) => row.itemIndex === index
                                                    ? { ...row, selected: e.target.checked }
                                                    : row),
                                            }))}
                                        />
                                        <div className="flex-1">
                                            <p className="font-medium text-gray-900">{getOrderLineItemDisplayName(item, product)}</p>
                                            <p className="text-xs text-gray-500">{tx('SKU', 'رمز المنتج')} {product.sku || '—'} · {tx('Ordered', 'الكمية المطلوبة')} {item.quantity}</p>
                                            {selected?.selected && (
                                                <div className="mt-2 flex items-center gap-2">
                                                    <span className="text-sm text-gray-600">{tx('Quantity', 'الكمية')}</span>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        max={selected.max || item.quantity || 1}
                                                        value={selected.quantity}
                                                        onChange={(e) => setFormData((prev) => ({
                                                            ...prev,
                                                            items: prev.items.map((row) => row.itemIndex === index
                                                                ? { ...row, quantity: Math.max(1, Number(e.target.value || 1)) }
                                                                : row),
                                                        }))}
                                                        className="w-20 px-2 py-1 border border-gray-300 rounded"
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
                    </div>

                    {/* Reason */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {tx('Reason *', 'السبب *')}
                        </label>
                        <select
                            value={formData.reason}
                            onChange={(e) => setFormData({...formData, reason: e.target.value})}
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                            required
                        >
                            <option value="">{tx('Select a reason', 'اختر سببًا')}</option>
                            <option value="Defective Product">{tx('Defective Product', 'منتج معيب')}</option>
                            <option value="Wrong Item Received">{tx('Wrong Item Received', 'تم استلام منتج خاطئ')}</option>
                            <option value="Damaged During Shipping">{tx('Damaged During Shipping', 'تلف أثناء الشحن')}</option>
                            <option value="Not as Described">{tx('Not as Described', 'غير مطابق للوصف')}</option>
                            <option value="Quality Issue">{tx('Quality Issue', 'مشكلة في الجودة')}</option>
                            <option value="Size/Fit Issue">{tx('Size/Fit Issue', 'مشكلة في المقاس')}</option>
                            <option value="Changed Mind">{tx('Changed Mind', 'تغيير الرأي')}</option>
                            <option value="Other">{tx('Other', 'أخرى')}</option>
                        </select>
                    </div>

                    {/* Description */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {tx('Additional Details (Optional)', 'تفاصيل إضافية (اختياري)')}
                        </label>
                        <textarea
                            value={formData.description}
                            onChange={(e) => setFormData({...formData, description: e.target.value})}
                            rows="4"
                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                            placeholder={tx('Please provide more details about your request...', 'يرجى تقديم مزيد من التفاصيل عن طلبك...')}
                        />
                    </div>

                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">{tx('Pickup address *', 'عنوان الاستلام *')}</label>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {['name', 'phone', 'email', 'street', 'city', 'state', 'zip'].map((field) => (
                                <input
                                    key={field}
                                    value={formData.pickupAddress[field] || ''}
                                    onChange={(e) => setFormData((prev) => ({
                                        ...prev,
                                        pickupAddress: { ...prev.pickupAddress, [field]: e.target.value },
                                    }))}
                                    placeholder={({
                                      name: tx('Name', 'الاسم'),
                                      phone: tx('Phone', 'الهاتف'),
                                      email: tx('Email', 'البريد الإلكتروني'),
                                      street: tx('Street', 'الشارع'),
                                      city: tx('City', 'المدينة'),
                                      state: tx('Emirate', 'الإمارة'),
                                      zip: tx('ZIP', 'الرمز البريدي'),
                                    })[field]}
                                    className={`px-4 py-3 border border-gray-300 rounded-lg ${field === 'street' ? 'md:col-span-2' : ''}`}
                                />
                            ))}
                            <textarea
                                value={formData.pickupAddress.instructions || ''}
                                onChange={(e) => setFormData((prev) => ({
                                    ...prev,
                                    pickupAddress: { ...prev.pickupAddress, instructions: e.target.value },
                                }))}
                                rows="2"
                                placeholder={tx('Pickup instructions', 'تعليمات الاستلام')}
                                className="md:col-span-2 px-4 py-3 border border-gray-300 rounded-lg"
                            />
                        </div>
                    </div>

                    {formData.type === 'RETURN' && (
                        <div className="mb-6">
                            <label className="block text-sm font-medium text-gray-700 mb-2">{tx('Refund method *', 'طريقة الاسترداد *')}</label>
                            <select
                                value={formData.refundMethod}
                                onChange={(e) => setFormData({ ...formData, refundMethod: e.target.value })}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                            >
                                <option value="ORIGINAL">{tx('Original payment method', 'طريقة الدفع الأصلية')}</option>
                                <option value="WALLET">{tx('Wallet', 'المحفظة')}</option>
                            </select>
                        </div>
                    )}

                    {/* Images Upload */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {tx('Upload Images (Optional, Max 5)', 'رفع صور (اختياري، بحد أقصى 5)')}
                        </label>
                        <div className="flex flex-wrap gap-4 mb-4">
                            {formData.images.map((img, index) => (
                                <div key={index} className="relative">
                                    <img src={img} alt={`Upload ${index + 1}`} className="w-24 h-24 object-cover rounded-lg" />
                                    <button
                                        type="button"
                                        onClick={() => removeImage(index)}
                                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            ))}
                        </div>
                        {formData.images.length < 5 && (
                            <label className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-orange-500 transition">
                                <Upload size={20} />
                                <span>{tx('Upload Images', 'رفع الصور')}</span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    onChange={handleImageUpload}
                                    className="hidden"
                                    disabled={uploading}
                                />
                            </label>
                        )}
                    </div>

                    {/* Video Upload */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            {tx('Upload Video (Optional, Max 50MB)', 'رفع فيديو (اختياري، بحد أقصى 50 ميغابايت)')}
                        </label>
                        {formData.videos.length > 0 && (
                            <div className="mb-4">
                                {formData.videos.map((video, index) => (
                                    <div key={index} className="relative inline-block">
                                        <video src={video} className="w-48 h-48 object-cover rounded-lg" controls />
                                        <button
                                            type="button"
                                            onClick={() => removeVideo(index)}
                                            className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        {formData.videos.length === 0 && (
                            <label className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-orange-500 transition">
                                <Upload size={20} />
                                <span>{tx('Upload Video', 'رفع فيديو')}</span>
                                <input
                                    type="file"
                                    accept="video/*"
                                    onChange={handleVideoUpload}
                                    className="hidden"
                                    disabled={uploading}
                                />
                            </label>
                        )}
                    </div>

                    {/* Review and Ratings */}
                    <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">{tx('Product Rating (optional)', 'تقييم المنتج (اختياري)')}</label>
                            <div className="flex gap-1">
                                {[1,2,3,4,5].map(star => (
                                    <button
                                        key={`pr-${star}`}
                                        type="button"
                                        onClick={() => setFormData(prev => ({...prev, productRating: star}))}
                                        className="transition hover:scale-110"
                                        aria-label={tx(`Rate ${star} star`, `قيّم ${star} نجوم`)}
                                    >
                                        <StarIcon
                                            size={28}
                                            fill={formData.productRating >= star ? "#FFA500" : "#D1D5DB"}
                                            className="text-transparent"
                                        />
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">{tx('Delivery Rating (optional)', 'تقييم التوصيل (اختياري)')}</label>
                            <div className="flex gap-1">
                                {[1,2,3,4,5].map(star => (
                                    <button
                                        key={`dr-${star}`}
                                        type="button"
                                        onClick={() => setFormData(prev => ({...prev, deliveryRating: star}))}
                                        className="transition hover:scale-110"
                                        aria-label={tx(`Rate delivery ${star} star`, `قيّم التوصيل ${star} نجوم`)}
                                    >
                                        <StarIcon
                                            size={28}
                                            fill={formData.deliveryRating >= star ? "#FFA500" : "#D1D5DB"}
                                            className="text-transparent"
                                        />
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-2">{tx('Your feedback (optional)', 'ملاحظاتك (اختياري)')}</label>
                            <textarea
                                value={formData.reviewText}
                                onChange={(e) => setFormData(prev => ({...prev, reviewText: e.target.value}))}
                                rows="4"
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                                placeholder={tx('Share your thoughts about the product or delivery...', 'شاركنا رأيك عن المنتج أو التوصيل...')}
                            />
                        </div>
                    </div>

                    {/* Fast Process Option */}
                    <div className="mb-6">
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={formData.fastProcess}
                                onChange={(e) => setFormData({...formData, fastProcess: e.target.checked})}
                                className="w-5 h-5 text-orange-500 rounded focus:ring-orange-500"
                            />
                            <span className="text-sm font-medium text-gray-700">
                                {tx('Request Fast Processing (Priority handling)', 'طلب معالجة سريعة (أولوية)')}
                            </span>
                        </label>
                    </div>

                    {/* Submit Button */}
                    <button
                        onClick={handleSubmit}
                        disabled={uploading || !formData.reason}
                        className="w-full bg-orange-500 text-white py-3 px-6 rounded-lg hover:bg-orange-600 transition disabled:bg-gray-300 disabled:cursor-not-allowed font-medium"
                    >
                        {uploading ? tx('Uploading...', 'جارٍ الرفع...') : tx('Submit Request', 'إرسال الطلب')}
                    </button>
                </div>
            </div>
            </div>
        </div>
    );
}

export default function ReturnRequestPage() {
    return (
        <Suspense fallback={<OrderListSkeleton />}>
            <ReturnRequestForm />
        </Suspense>
    );
}
