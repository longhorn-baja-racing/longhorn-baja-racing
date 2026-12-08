import type { Metadata } from "next"
import { ProductCard } from "@/components/home/merch"
import PageShell from "@/components/site/page-shell"
import { products, storeUrl } from "@/lib/merch"
import Arrow from "@/components/site/arrow"
import { shareImage, siteConfig } from "@/lib/site"

export const metadata: Metadata = {
  title: "Merch",
  description: "Shop Longhorn Baja Racing team gear on Printful.",
  alternates: { canonical: "/merch/" },
  openGraph: { type: "website", url: "/merch/", siteName: siteConfig.name, images: [shareImage] },
}

export default function Page() {
  return (
    <PageShell
      label="Merch"
      title="Merch"
      lede="Longhorn Baja Racing apparel and accessories, sold through our Printful store. See the store for sizes, colors, and current pricing."
      action={<a href={storeUrl} target="_blank" rel="noopener noreferrer" className="button button--primary">Visit the full store <Arrow /></a>}
    >
      <div className="product-grid">
        {products.map((product) => <ProductCard key={product.id} product={product} as="article" />)}
      </div>
    </PageShell>
  )
}
