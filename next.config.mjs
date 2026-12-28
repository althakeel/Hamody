/** @type {import('next').NextConfig} */
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const productRedirects = require('./data/productRedirects.json');
const categoryRedirects = require('./data/categoryRedirects.json');

// Keep remotePatterns compact (Next hard-caps at 50). Prefer wildcards over
// listing every CDN host. Unknown hosts still render via SafeNextImage → <img>.
const imageRemotePatterns = [
    { protocol: 'https', hostname: '**.amazonaws.com', pathname: '/**' },
    { protocol: 'https', hostname: 'ik.imagekit.io', pathname: '/**' },
    { protocol: 'https', hostname: 'placehold.co', pathname: '/**' },
    { protocol: 'https', hostname: '**.flixcart.com', pathname: '/**' },
    { protocol: 'https', hostname: '**.nooncdn.com', pathname: '/**' },
    { protocol: 'http', hostname: '**.nooncdn.com', pathname: '/**' },
    { protocol: 'https', hostname: 'www.hamody.com', pathname: '/**' },
    { protocol: 'https', hostname: 'hamody.com', pathname: '/**' },
    { protocol: 'https', hostname: '**.media-amazon.com', pathname: '/**' },
    { protocol: 'https', hostname: '**.ssl-images-amazon.com', pathname: '/**' },
    { protocol: 'https', hostname: '**.images-amazon.com', pathname: '/**' },
    { protocol: 'https', hostname: 'images.amazon.com', pathname: '/**' },
    { protocol: 'https', hostname: '**.googleusercontent.com', pathname: '/**' },
    { protocol: 'https', hostname: 'graph.facebook.com', pathname: '/**' },
    { protocol: 'https', hostname: '**.fbsbx.com', pathname: '/**' },
    { protocol: 'https', hostname: 'platform-lookaside.fbsbx.com', pathname: '/**' },
    // Shopify / VIP Home Gallery imports (often http)
    { protocol: 'https', hostname: 'cdn.shopify.com', pathname: '/**' },
    { protocol: 'http', hostname: 'cdn.shopify.com', pathname: '/**' },
    { protocol: 'https', hostname: '**.myshopify.com', pathname: '/**' },
    { protocol: 'http', hostname: '**.myshopify.com', pathname: '/**' },
    { protocol: 'https', hostname: '**.viphomegallery.ae', pathname: '/**' },
    { protocol: 'http', hostname: '**.viphomegallery.ae', pathname: '/**' },
    { protocol: 'https', hostname: 'viphomegallery.ae', pathname: '/**' },
    { protocol: 'http', hostname: 'viphomegallery.ae', pathname: '/**' },
    // Imported Al Ghafa product photos. next/image rejects any host that is not listed,
    // including when the image is marked unoptimized.
    { protocol: 'https', hostname: 'www.alghafaa.com', pathname: '/**' },
    { protocol: 'https', hostname: 'alghafaa.com', pathname: '/**' },
    { protocol: 'https', hostname: 'www.store1920.com', pathname: '/**' },
    { protocol: 'https', hostname: 'store1920.com', pathname: '/**' },
];

try {
    const envImageHosts = [
        process.env.AWS_S3_PUBLIC_URL,
        process.env.NEXT_PUBLIC_AWS_S3_PUBLIC_URL,
        process.env.IMAGEKIT_URL_ENDPOINT,
        process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT,
    ];
    for (const value of envImageHosts) {
        if (!value) continue;
        const { protocol, hostname } = new URL(value);
        const proto = protocol.replace(':', '');
        if (proto !== 'http' && proto !== 'https') continue;
        const exists = imageRemotePatterns.some(
            (p) => p.protocol === proto && p.hostname === hostname,
        );
        if (!exists && imageRemotePatterns.length < 50) {
            imageRemotePatterns.push({ protocol: proto, hostname, pathname: '/**' });
        }
    }
} catch {}

const nextConfig = {
    // Phones on this Wi-Fi open the dev server by its LAN address.
    allowedDevOrigins: ['10.255.254.113'],
    // EC2 home has its own package-lock.json; keep tracing inside this repo.
    outputFileTracingRoot: projectRoot,
    // Keep SEO metadata in the initial <head> for every user agent. Next's
    // streamed metadata can otherwise place title, description, and canonical
    // tags after <body>, which causes strict HTML/SEO audits to flag them.
    // Paired with scripts/patch-next-streaming-metadata.mjs so empty-UA
    // ISR/export paths also stay blocking (Next otherwise forces streaming).
    htmlLimitedBots: /.*/,
    images: {
        unoptimized: false,
        remotePatterns: imageRemotePatterns,
        formats: ['image/avif', 'image/webp'],
        deviceSizes: [320, 420, 640, 768, 1024, 1280, 1536, 1920],
        imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
        qualities: [65, 70, 75, 85],
        // Keep optimized CDN images warm so warm requests are not re-fetched often.
        minimumCacheTTL: 60 * 60 * 24 * 7,
    },
    compress: true,
    experimental: {
        // Keep CSS out of <head> so title/canonical stay early for HTML crawlers
        // (Screaming Frog flagged metadata when the head was 300KB+ of inline CSS).
        inlineCss: false,
        proxyClientMaxBodySize: '200mb',
        serverActions: {
            bodySizeLimit: '200mb'
        },
        optimizePackageImports: [
            'lucide-react',
            'react-icons',
            'date-fns',
            'recharts',
            '@tiptap/react',
            '@tiptap/starter-kit',
            'firebase/auth',
            'firebase/app',
            'react-redux',
        ],
    },
    serverExternalPackages: ['mongoose', 'firebase-admin', 'sharp', 'mjml', 'html-minifier'],
    turbopack: {},

    async rewrites() {
        return [
            {
                source: '/sitemap.xml',
                destination: '/sitemap-index.xml',
            },
            // Email marketing open/click trackers (public paths; keep legacy /api URLs working)
            {
                source: '/api/email/track/click',
                destination: '/e/click',
            },
            {
                source: '/api/email/track/open',
                destination: '/e/open',
            },
            // Named sitemap splits — serve full <urlset> via route handlers (not index-only).
            {
                source: '/sitemap-pages.xml',
                destination: '/sitemap-chunk/pages',
            },
            {
                source: '/sitemap-categories.xml',
                destination: '/sitemap-chunk/categories',
            },
            {
                source: '/sitemap-brands.xml',
                destination: '/sitemap-chunk/brands',
            },
            {
                source: '/sitemap-blog.xml',
                destination: '/sitemap-chunk/blog',
            },
            {
                source: '/sitemap-products.xml',
                destination: '/sitemap-chunk/products',
            },
            {
                source: '/sitemap-products-:chunk.xml',
                destination: '/sitemap-chunk/products-:chunk',
            },
        ];
    },

    async redirects() {
        // Specific legacy slug maps MUST come before generic trailing-slash /
        // add-to-cart rules, otherwise SEO URLs only hop to the same broken slug.
        const productSlugRedirects = Object.entries(productRedirects || {}).flatMap(([fromSlug, destination]) => {
            const sourceSlug = String(fromSlug || '').trim().replace(/^\/+/, '');
            const dest = String(destination || '').trim();
            if (!sourceSlug || !dest) return [];
            return [
                {
                    source: `/product/${sourceSlug}`,
                    destination: dest,
                    permanent: true,
                },
                {
                    source: `/product/${sourceSlug}/`,
                    destination: dest,
                    permanent: true,
                },
                {
                    source: `/products/${sourceSlug}`,
                    destination: dest,
                    permanent: true,
                },
                {
                    source: `/products/${sourceSlug}/`,
                    destination: dest,
                    permanent: true,
                },
            ];
        });

        const categoryPathRedirects = Object.entries(categoryRedirects || {}).flatMap(([fromPath, destination]) => {
            const sourcePath = String(fromPath || '').trim().replace(/^\/+/, '').replace(/^category\//i, '');
            const dest = String(destination || '').trim();
            if (!sourcePath || !dest) return [];
            return [
                {
                    source: `/category/${sourcePath}`,
                    destination: dest,
                    permanent: true,
                },
                {
                    source: `/category/${sourcePath}/`,
                    destination: dest,
                    permanent: true,
                },
            ];
        });

        // Fallback for unknown product/category URLs that only differ by trailing slash.
        const trailingSlashRedirects = [
            {
                source: '/product/products',
                destination: '/shop',
                permanent: false,
            },
            {
                source: '/product/products/',
                destination: '/shop',
                permanent: false,
            },
            {
                source: '/product/shop',
                destination: '/shop',
                permanent: false,
            },
            {
                source: '/product/shop/',
                destination: '/shop',
                permanent: false,
            },
            {
                source: '/product/:slug+/',
                destination: '/product/:slug+',
                permanent: true,
            },
            {
                source: '/products/:slug+/',
                destination: '/product/:slug+',
                permanent: true,
            },
            {
                source: '/products/:slug+',
                destination: '/product/:slug+',
                permanent: true,
            },
            {
                source: '/category/:path+/',
                destination: '/category/:path+',
                permanent: true,
            },
        ];

        // Stub / unfinished aliases → canonical policy pages
        const policyCanonicalRedirects = [
            { source: '/privacy', destination: '/privacy-policy', permanent: true },
            { source: '/privacy/', destination: '/privacy-policy', permanent: true },
            { source: '/shipping', destination: '/shipping-policy', permanent: true },
            { source: '/shipping/', destination: '/shipping-policy', permanent: true },
            { source: '/terms', destination: '/terms-and-conditions', permanent: true },
            { source: '/terms/', destination: '/terms-and-conditions', permanent: true },
            // Master Return / Refund / Exchange / Cancellation policy
            { source: '/refund-policy', destination: '/return-policy', permanent: true },
            { source: '/refund-policy/', destination: '/return-policy', permanent: true },
            { source: '/cancellation-and-refunds', destination: '/return-policy', permanent: true },
            { source: '/cancellation-and-refunds/', destination: '/return-policy', permanent: true },
            { source: '/cancellation-policy', destination: '/return-policy', permanent: true },
            { source: '/cancellation-policy/', destination: '/return-policy', permanent: true },
            { source: '/fast-delivery', destination: '/', permanent: true },
            { source: '/fast-delivery/', destination: '/', permanent: true },
            { source: '/products', destination: '/shop', permanent: true },
            { source: '/products/', destination: '/shop', permanent: true },
        ];

        // Apex host → www (HTML pages only). Leave /api on the requested host
        // so Stripe / Tabby / Tamara / Waslah webhooks keep working if they
        // are still registered on https://hamody.com/api/...
        const apexToWwwRedirects = [
            {
                source: '/',
                has: [{ type: 'host', value: 'hamody.com' }],
                destination: 'https://www.hamody.com/',
                permanent: true,
            },
            {
                source: '/:path((?!api/).*)',
                has: [{ type: 'host', value: 'hamody.com' }],
                destination: 'https://www.hamody.com/:path',
                permanent: true,
            },
        ];

        return [
            ...apexToWwwRedirects,
            ...productSlugRedirects,
            ...categoryPathRedirects,
            ...policyCanonicalRedirects,
            ...trailingSlashRedirects,
        ];
    },

    webpack: (config, { dev }) => {
        config.module.rules.push({
            test: /\.mp3$/i,
            type: 'asset/resource',
        });
        if (dev) {
            // Avoid EPERM cache rename failures on Windows when multiple tools touch .next/cache
            config.cache = { type: 'memory' };
        }
        return config;
    },

    // Skip static generation for authenticated routes
    async headers() {
        return [
            {
                // Apply security headers to all routes
                source: '/:path*',
                headers: [
                    {
                        key: 'X-DNS-Prefetch-Control',
                        value: 'on'
                    },
                    {
                        key: 'Strict-Transport-Security',
                        value: 'max-age=31536000; includeSubDomains'
                    },
                    {
                        key: 'X-Frame-Options',
                        value: 'SAMEORIGIN'
                    },
                    {
                        key: 'X-Content-Type-Options',
                        value: 'nosniff'
                    },
                    {
                        key: 'X-XSS-Protection',
                        value: '1; mode=block'
                    },
                    {
                        key: 'Referrer-Policy',
                        value: 'strict-origin-when-cross-origin'
                    },
                    {
                        key: 'Permissions-Policy',
                        value: 'camera=(), microphone=(), geolocation=()'
                    }
                ],
            },
            {
                source: '/store/:path*',
                headers: [
                    {
                        key: 'X-Robots-Tag',
                        value: 'noindex',
                    },
                    {
                        key: 'Cache-Control',
                        value: 'private, no-cache, no-store, must-revalidate'
                    }
                ],
            },
            {
                source: '/admin/:path*',
                headers: [
                    {
                        key: 'X-Robots-Tag',
                        value: 'noindex',
                    },
                    {
                        key: 'Cache-Control',
                        value: 'private, no-cache, no-store, must-revalidate'
                    }
                ],
            },
            {
                source: '/',
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'no-store',
                    },
                ],
            },
            {
                source: '/product/:slug*',
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'public, s-maxage=120, stale-while-revalidate=600',
                    },
                ],
            },
            {
                source: '/products/:slug*',
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'public, s-maxage=120, stale-while-revalidate=600',
                    },
                ],
            },
            {
                source: '/shop',
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'public, s-maxage=120, stale-while-revalidate=600',
                    },
                ],
            },
            {
                source: '/categories',
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'no-store',
                    },
                ],
            },
            {
                source: '/category/:path*',
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'no-store',
                    },
                ],
            },
            {
                // API routes security
                source: '/api/:path*',
                headers: [
                    {
                        key: 'X-Content-Type-Options',
                        value: 'nosniff'
                    },
                    {
                        key: 'X-Frame-Options',
                        value: 'DENY'
                    }
                ]
            }
        ];
    },
};

export default nextConfig;
