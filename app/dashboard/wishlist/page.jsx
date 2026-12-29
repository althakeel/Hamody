'use client'
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "next/navigation";
import axios from "axios";
import Image from "@/components/SafeNextImage";
import { HeartIcon, ShoppingCartIcon, TrashIcon, StarIcon, CheckCircle2 } from "lucide-react";
import { useDispatch } from "react-redux";
import { addToCart } from "@/lib/features/cart/cartSlice";
import { openAddToCartPopup } from "@/lib/addToCartPopup";
import { trackProductAddToCart } from '@/lib/ecommerceTracking';
import { STORE_CURRENCY } from '@/lib/storeCurrency';
import Loading from "@/components/Loading";
import DashboardSidebar from "@/components/DashboardSidebar";
import Link from "next/link";
import { useStorefrontI18n } from "@/lib/useStorefrontI18n";
import { getProductThumbnailUrl } from "@/lib/productMedia";
import { cardImageSrc } from "@/lib/cardImage";
import { getLocalizedProductName } from "@/lib/displayText";

export default function DashboardWishlistPage() {
    const router = useRouter();
    const dispatch = useDispatch();
    const { isArabic, language } = useStorefrontI18n();
    const tx = (en, ar) => (isArabic ? ar : en);
    const [user, setUser] = useState(undefined);
    const [wishlist, setWishlist] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedItems, setSelectedItems] = useState([]);
    const [addingToCart, setAddingToCart] = useState(false);

    useEffect(() => {
        const unsub = onAuthStateChanged(auth, (u) => setUser(u ?? null));
        return () => unsub();
    }, []);

    useEffect(() => {
        if (user) {
            fetchWishlist();
        } else if (user === null) {
            setLoading(false);
        }
    }, [user]);

    const fetchWishlist = async () => {
        try {
            setLoading(true);
            const token = await user.getIdToken();
            const { data } = await axios.get('/api/wishlist', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setWishlist(data.wishlist);
        } catch (error) {
            console.error('Error fetching wishlist:', error);
        } finally {
            setLoading(false);
        }
    };

    const removeFromWishlist = async (productId) => {
        try {
            const token = await user.getIdToken();
            await axios.post('/api/wishlist', {
                productId,
                action: 'remove'
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setWishlist(wishlist.filter(item => item.productId !== productId));
            setSelectedItems(selectedItems.filter(id => id !== productId));
            
            // Dispatch event to update navbar count
            window.dispatchEvent(new Event('wishlistUpdated'));
        } catch (error) {
            console.error('Error removing from wishlist:', error);
        }
    };

    const handleAddToCart = (product) => {
        const productId = product?._id || product?.id;
        if (!productId) return;
        trackProductAddToCart({
            product,
            productId,
            name: product?.name || product?.title || 'Product',
            price: Number(product?.price) || 0,
            quantity: 1,
            currency: STORE_CURRENCY,
        });
        dispatch(addToCart({
            productId,
            price: Number(product?.price) || 0,
        }));
        openAddToCartPopup(product);
    };

    const toggleSelectItem = (productId) => {
        setSelectedItems(prev => 
            prev.includes(productId) 
                ? prev.filter(id => id !== productId)
                : [...prev, productId]
        );
    };

    const selectAllItems = () => {
        if (selectedItems.length === wishlist.length) {
            setSelectedItems([]);
        } else {
            setSelectedItems(wishlist.map(item => item.productId));
        }
    };

    const addSelectedToCart = async () => {
        if (selectedItems.length === 0) return;
        
        setAddingToCart(true);
        try {
            selectedItems.forEach(productId => {
                const item = wishlist.find(w => w.productId === productId);
                if (item) {
                    handleAddToCart(item.product);
                }
            });
            
            // Show success message
            alert(tx(`Added ${selectedItems.length} item(s) to cart!`, `تمت إضافة ${selectedItems.length} منتج إلى السلة.`));
        } catch (error) {
            console.error('Error adding to cart:', error);
            alert(tx('Failed to add some items to cart', 'تعذر إضافة بعض المنتجات إلى السلة'));
        } finally {
            setAddingToCart(false);
        }
    };

    const calculateTotal = () => {
        return selectedItems.reduce((total, productId) => {
            const item = wishlist.find(w => w.productId === productId);
            return total + (item?.product?.price || 0);
        }, 0);
    };

    if (user === undefined || loading) return <Loading />;

    if (user === null) {
        return (
            <div className="storefront-navbar-inner py-10 min-h-[50dvh]">
                <h1 className="text-2xl font-semibold text-slate-800 mb-3">{tx('My Wishlist', 'مفضلتي')}</h1>
                <p className="text-slate-600 mb-6">{tx('Please sign in to view your wishlist.', 'يرجى تسجيل الدخول لعرض مفضلتك.')}</p>
                <Link href="/" className="inline-block rounded-lg bg-[linear-gradient(180deg,#E2B85A_0%,#C4922E_100%)] px-4 py-2 text-white hover:brightness-105">{tx('Go to Home', 'العودة للرئيسية')}</Link>
            </div>
        );
    }

    return (
        <div className="storefront-navbar-inner py-8 min-h-[50dvh] grid grid-cols-1 md:grid-cols-4 gap-6" dir={isArabic ? 'rtl' : 'ltr'}>
            <DashboardSidebar />
            <main className="md:col-span-3">
                    <h1 className="text-2xl font-semibold text-slate-800 mb-6">{tx('My Wishlist', 'مفضلتي')}</h1>

                    {wishlist.length === 0 ? (
                        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-8 text-center">
                            <HeartIcon size={64} className="mx-auto text-gray-300 mb-4" />
                            <h2 className="text-xl font-bold text-gray-800 mb-2">{tx('Your wishlist is empty', 'قائمة المفضلة فارغة')}</h2>
                            <p className="text-gray-600 mb-6">{tx('Start adding products you love!', 'ابدأ بإضافة المنتجات التي تعجبك!')}</p>
                            <button
                                onClick={() => router.push('/shop')}
                                className="rounded-lg bg-[linear-gradient(180deg,#E2B85A_0%,#C4922E_100%)] px-6 py-3 text-white transition hover:brightness-105"
                            >
                                {tx('Browse Products', 'تصفح المنتجات')}
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* Selection Controls */}
                            <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <input
                                        type="checkbox"
                                        checked={selectedItems.length === wishlist.length}
                                        onChange={selectAllItems}
                                        className="h-4 w-4 accent-[#C4922E]"
                                    />
                                    <span className="text-sm text-slate-700">
                                        {selectedItems.length > 0 ? tx(`${selectedItems.length} selected`, `${selectedItems.length} محدد`) : tx('Select all', 'تحديد الكل')}
                                    </span>
                                </div>
                                {selectedItems.length > 0 && (
                                    <button
                                        onClick={addSelectedToCart}
                                        disabled={addingToCart}
                                        className="flex items-center gap-2 rounded-lg bg-[linear-gradient(180deg,#E2B85A_0%,#C4922E_100%)] px-4 py-2 text-white transition hover:brightness-105"
                                    >
                                        <ShoppingCartIcon size={16} />
                                        {addingToCart ? tx('Adding...', 'جارٍ الإضافة...') : tx('Add to Cart', 'أضف إلى السلة')}
                                    </button>
                                )}
                            </div>

                            {/* Wishlist Items */}
                            <div className="space-y-3">
                                {wishlist.map((item) => (
                                    <div key={item.productId} className="bg-white border border-slate-200 rounded-xl shadow-sm p-4">
                                        <div className="flex gap-4">
                                            <input
                                                type="checkbox"
                                                checked={selectedItems.includes(item.productId)}
                                                onChange={() => toggleSelectItem(item.productId)}
                                                className="mt-2 h-4 w-4 accent-[#C4922E]"
                                            />
                                            <div className="relative w-24 h-24 flex-shrink-0">
                                                <Image
                                                    src={cardImageSrc(getProductThumbnailUrl(item.product) || '/placeholder.png', 256)}
                                                    alt={getLocalizedProductName(item.product, language, item.product?.name || '')}
                                                    fill
                                                    className="object-cover rounded-lg"
                                                    onError={(event) => {
                                                        if (event.currentTarget.dataset.fallback === '1') return;
                                                        event.currentTarget.dataset.fallback = '1';
                                                        event.currentTarget.src = '/placeholder.png';
                                                    }}
                                                />
                                            </div>
                                            <div className="flex-1">
                                                <h3 className="font-semibold text-slate-800 mb-1">{getLocalizedProductName(item.product, language, item.product?.name || '')}</h3>
                                                <p className="text-sm text-slate-600 mb-2 line-clamp-2">{item.product?.description}</p>
                                                <div className="flex items-center gap-4">
                                                    <span className="text-lg font-bold text-slate-900">AED{item.product?.price}</span>
                                                    {item.product?.AED > item.product?.price && (
                                                        <span className="text-sm text-slate-500 line-through">AED{item.product?.AED}</span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex flex-col gap-2">
                                                <button
                                                    onClick={() => handleAddToCart(item.product)}
                                                    className="rounded-lg bg-[linear-gradient(180deg,#E2B85A_0%,#C4922E_100%)] px-4 py-2 text-sm text-white transition hover:brightness-105"
                                                >
                                                    {tx('Add to Cart', 'أضف إلى السلة')}
                                                </button>
                                                <button
                                                    onClick={() => removeFromWishlist(item.productId)}
                                                    className="rounded-lg border border-[#E7D7B8] bg-[#FBF7F0] px-4 py-2 text-sm text-[#6B5A4E] transition hover:border-[#C4922E]"
                                                >
                                                    {tx('Remove', 'إزالة')}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Summary */}
                            {selectedItems.length > 0 && (
                                <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-sm text-slate-600">{tx(`${selectedItems.length} items selected`, `${selectedItems.length} منتجات محددة`)}</p>
                                            <p className="text-xl font-bold text-slate-900">AED{calculateTotal().toFixed(2)}</p>
                                        </div>
                                        <button
                                            onClick={addSelectedToCart}
                                            disabled={addingToCart}
                                            className="flex items-center gap-2 rounded-lg bg-[linear-gradient(180deg,#E2B85A_0%,#C4922E_100%)] px-6 py-3 text-white transition hover:brightness-105"
                                        >
                                            <ShoppingCartIcon size={18} />
                                            {addingToCart ? tx('Adding...', 'جارٍ الإضافة...') : tx('Add Selected to Cart', 'أضف المحدد إلى السلة')}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </main>
            </div>
        );
}