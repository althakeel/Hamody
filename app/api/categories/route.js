import { NextResponse } from "next/server";
import connectDB from '@/lib/mongodb';
import Category from '@/models/Category';
import { resolveStorefrontLanguage } from '@/lib/storefrontLanguage';
import { getCachedData, setCachedData } from '@/lib/cache';
import { sanitizeCategoryFields, sanitizeCategoryTree } from '@/lib/displayText';
import { getPublishedCategoryAssignments, getPublishedCategoryProductCounts } from '@/lib/categoryPageData';
import { attachRelatedMenuChildren, categoryProductCount, omitUnstockedCategories, selectRelatedMenuChildren } from '@/lib/categoryProductStats';

const CACHE_KEY = 'public:categories:tree:v17-lite-slim';
const HIDDEN_STOREFRONT_SLUGS = new Set();

function slimLiteCategoryNode(category) {
    const children = Array.isArray(category?.children)
        ? category.children.map(slimLiteCategoryNode)
        : [];
    return {
        _id: category?._id,
        name: category?.name || '',
        nameAr: category?.nameAr || '',
        slug: category?.slug || '',
        image: category?.image || '',
        parentId: category?.parentId || null,
        level: category?.level,
        sortOrder: category?.sortOrder || 0,
        url: category?.url || '',
        legacySourceId: category?.legacySourceId || '',
        children,
    };
}

// GET - Fetch all categories (public endpoint)
export async function GET(req) {
    try {
        const language = resolveStorefrontLanguage(req);
        const searchParams = new URL(req.url).searchParams;
        const includeHidden = searchParams.get('includeHidden') === '1';
        const lite = searchParams.get('lite') === '1';
        const cacheKey = `${CACHE_KEY}:${language}${includeHidden ? ':all' : ''}${lite ? ':lite' : ''}`;
        const cached = getCachedData(cacheKey);
        if (cached) {
            return NextResponse.json(cached, {
                status: 200,
                headers: {
                    'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
                    'X-Cache': 'HIT',
                },
            });
        }

        await connectDB();
        const [productCounts, categoryAssignments] = lite
            ? [{}, []]
            : await Promise.all([
                getPublishedCategoryProductCounts(),
                getPublishedCategoryAssignments(),
            ]);

        const allCategories = await Category.find({ isActive: { $ne: false } })
            .select('name nameAr slug image parentId description descriptionAr legacySourceId level url sortOrder metaTitle metaDescription')
            .sort({ level: 1, sortOrder: 1, name: 1 })
            .lean();

        const categoryIdAliases = new Map();
        for (const category of allCategories) {
            const categoryId = String(category._id || '').trim();
            if (!categoryId) continue;
            categoryIdAliases.set(categoryId, categoryId);

            const legacySourceId = String(category.legacySourceId || '').trim();
            if (legacySourceId) {
                categoryIdAliases.set(legacySourceId, categoryId);
                const legacyTermMatch = legacySourceId.match(/^sql:term:(\d+)$/i);
                if (legacyTermMatch) {
                    categoryIdAliases.set(legacyTermMatch[1], categoryId);
                }
            }

            const slug = String(category.slug || '').trim().toLowerCase();
            if (slug) categoryIdAliases.set(slug, categoryId);
        }

        const resolveCategoryParentId = (rawParentId) => {
            const parentKey = String(rawParentId || '').trim();
            if (!parentKey) return '';
            return categoryIdAliases.get(parentKey)
                || categoryIdAliases.get(parentKey.toLowerCase())
                || parentKey;
        };

        const childrenByParent = new Map();
        for (const category of allCategories) {
            const parentId = resolveCategoryParentId(category.parentId);
            if (!parentId) continue;
            if (!childrenByParent.has(parentId)) {
                childrenByParent.set(parentId, []);
            }
            childrenByParent.get(parentId).push(category);
        }

        const localizeCategoryNode = (category) => sanitizeCategoryFields(category);

        const hiddenRootIds = includeHidden
            ? new Set()
            : new Set(
                allCategories
                    .filter((category) => HIDDEN_STOREFRONT_SLUGS.has(String(category.slug || '').trim().toLowerCase()))
                    .map((category) => String(category._id)),
            );
        const visibleCategories = allCategories.filter((category) => !hiddenRootIds.has(String(category._id)));

        const categoriesWithChildren = visibleCategories.map((category) => {
            const children = (childrenByParent.get(String(category._id)) || [])
                .sort((first, second) => (first.sortOrder || 0) - (second.sortOrder || 0)
                    || String(first.name || '').localeCompare(String(second.name || '')))
                .map((child) => localizeCategoryNode({
                    ...child,
                    ...(lite ? {} : { productCount: categoryProductCount(productCounts, child._id) }),
                }));

            return localizeCategoryNode({
                ...category,
                ...(lite ? {} : { productCount: categoryProductCount(productCounts, category._id) }),
                parentId: resolveCategoryParentId(category.parentId) || null,
                children,
            });
        });

        const stockedCategories = lite
            ? categoriesWithChildren
            : omitUnstockedCategories(categoriesWithChildren, productCounts);
        const relatedChildren = lite
            ? new Map()
            : selectRelatedMenuChildren(stockedCategories, categoryAssignments);
        const tree = sanitizeCategoryTree(attachRelatedMenuChildren(stockedCategories, relatedChildren));
        const payload = {
            categories: lite ? tree.map(slimLiteCategoryNode) : tree,
        };
        setCachedData(cacheKey, payload, 300);

        return NextResponse.json(payload, {
            status: 200,
            headers: {
                'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
                'X-Cache': 'MISS',
            },
        });
    } catch (error) {
        console.error("Error fetching categories:", error);
        return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
    }
}
