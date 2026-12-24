import "./globals.css";
import "../styles/hamody-storefront.css";
import React from "react";
import { cookies, headers } from "next/headers";
import { Montserrat, Poppins, Shadows_Into_Light } from "next/font/google";
import localFont from "next/font/local";
import ClientLayout from "./ClientLayout";
import StorefrontLanguageInitScript from "@/components/StorefrontLanguageInitScript";
import EarlyHeadScripts from "@/components/EarlyHeadScripts";
import {
  DEFAULT_STOREFRONT_LANGUAGE,
  STOREFRONT_LANGUAGE_COOKIE,
} from "@/lib/storefrontLanguage";
import { META_PIXEL_ID, getMetaPixelNoscriptSrc } from "@/lib/metaPixelConfig";
import { TIKTOK_PIXEL_ID, getTikTokPixelBootstrapScript } from "@/lib/tiktokPixelConfig";
import OrganizationJsonLd from "@/components/OrganizationJsonLd";
import { SITE_URL } from "@/lib/sitemapData";
import { getRequestHostFromHeaders, isStagingStoreHost } from "@/lib/stagingHost";
import { STRIP_EXTENSION_HYDRATION_SCRIPT } from "@/lib/stripExtensionHydrationAttrs";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-poppins",
  preload: true,
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-montserrat",
  preload: false,
});

const shadowsIntoLight = Shadows_Into_Light({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-shadows-into-light",
  preload: false,
});

const hafferRegular = localFont({
  src: "./fonts/Haffer-TRIAL-Regular.otf",
  weight: "400",
  style: "normal",
  display: "swap",
  variable: "--font-haffer-regular",
  preload: true,
});

const hafferHeading = localFont({
  src: "./fonts/Haffer-TRIAL-MediumItalic.otf",
  weight: "500",
  style: "italic",
  display: "swap",
  variable: "--font-haffer-heading",
  preload: true,
});

export async function generateMetadata() {
  const requestHeaders = await headers();
  const staging = isStagingStoreHost(getRequestHostFromHeaders(requestHeaders));

  return {
    metadataBase: new URL(SITE_URL),
    alternates: {
      canonical: "./",
    },
    title: "Hamody - Shop smarter",
    description:
      'Shop traditional sculptures and outdoor camping gear at Hamody. UAE delivery on eligible items.',
    verification: {
      google: "6_NMAlJb-plXJUzALtGyiXfM4NGylL8AZWUKwguRxzM",
    },
    robots: staging
      ? {
          index: false,
          follow: false,
          nocache: true,
          googleBot: {
            index: false,
            follow: false,
            noimageindex: true,
          },
        }
      : {
          index: true,
          follow: true,
        },
  };
}

// Performance optimization - Prevent auto-zoom on mobile
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  minimumScale: 1,
  userScalable: false,
  themeColor: '#ffffff',
  viewportFit: 'cover',
};

export default async function RootLayout({ children }) {
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  const cookieLanguage = cookieStore.get(STOREFRONT_LANGUAGE_COOKIE)?.value;
  const requestPath = String(requestHeaders.get('x-hamody-pathname') || '');
  const dashboardPath = requestPath === '/store' || requestPath.startsWith('/store/') || requestPath === '/admin' || requestPath.startsWith('/admin/');
  const storefrontLanguage = dashboardPath
    ? 'en'
    : cookieLanguage === 'ar' || cookieLanguage === 'en'
      ? cookieLanguage
      : DEFAULT_STOREFRONT_LANGUAGE;
  const isArabic = storefrontLanguage === 'ar';
  const s3PublicUrl = process.env.AWS_S3_PUBLIC_URL || process.env.NEXT_PUBLIC_AWS_S3_PUBLIC_URL;
  let s3Origin = null;
  try {
    if (s3PublicUrl) s3Origin = new URL(s3PublicUrl).origin;
  } catch {}

  const imageKitEndpoint = process.env.IMAGEKIT_URL_ENDPOINT || process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT;
  let imageKitOrigin = null;
  try {
    if (imageKitEndpoint) imageKitOrigin = new URL(imageKitEndpoint).origin;
  } catch {}

  return (
    <html
      lang={storefrontLanguage}
      dir={isArabic ? 'rtl' : 'ltr'}
      className={`${hafferRegular.variable} ${hafferHeading.variable} ${poppins.variable} ${montserrat.variable} ${shadowsIntoLight.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          id="hamody-strip-ext-attrs"
          dangerouslySetInnerHTML={{ __html: STRIP_EXTENSION_HYDRATION_SCRIPT }}
        />
        <script
          id="tiktok-pixel"
          data-pixel-name="HAMOODY PIXEL"
          dangerouslySetInnerHTML={{ __html: getTikTokPixelBootstrapScript(TIKTOK_PIXEL_ID) }}
        />
        {/* S3 media preconnect */}
        {s3Origin && (
          <>
            <link rel="dns-prefetch" href={s3Origin} />
            <link rel="preconnect" href={s3Origin} crossOrigin="anonymous" />
          </>
        )}
        {imageKitOrigin && (
          <>
            <link rel="dns-prefetch" href={imageKitOrigin} />
            <link rel="preconnect" href={imageKitOrigin} crossOrigin="anonymous" />
          </>
        )}
        {/* Analytics preconnects intentionally omitted — pixels load after idle/interaction. */}
        <link rel="sitemap" type="application/xml" title="Sitemap" href="/sitemap.xml" />
      </head>
      <body className={`${hafferRegular.className} overflow-x-clip antialiased`} suppressHydrationWarning>
        <div id="hamody-root" suppressHydrationWarning>
          <EarlyHeadScripts />
          <StorefrontLanguageInitScript />
          <ClientLayout initialStorefrontLanguage={storefrontLanguage}>{children}</ClientLayout>
          <OrganizationJsonLd />
        </div>
        <noscript
          dangerouslySetInnerHTML={{
            __html: `<img height="1" width="1" style="display:none" src="${getMetaPixelNoscriptSrc(META_PIXEL_ID)}" alt="" />`,
          }}
        />
      </body>
    </html>
  );
}
