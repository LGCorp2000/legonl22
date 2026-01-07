import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const STORE_URL = "https://next-bricks.com";
const STORE_NAME = "NextBricks";
const BRAND = "LEGO";
const GOOGLE_PRODUCT_CATEGORY_ID = "2847";

function escapeXml(str: string | null | undefined): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getAgeGroup(minAge: number | null): string {
  if (minAge === null) return 'kids';
  if (minAge < 1) return 'infant';
  if (minAge < 5) return 'toddler';
  if (minAge < 13) return 'kids';
  return 'adult';
}

function getProductType(themeName: string | null): string {
  const base = 'Toys & Games > Building Toys > LEGO';
  if (!themeName) return base;
  return `${base} > ${themeName}`;
}

function getPriceRange(price: number): string {
  if (price < 15) return 'budget';
  if (price < 30) return 'value';
  if (price < 60) return 'mid_range';
  if (price < 100) return 'premium';
  return 'collector';
}

function getDiscountTier(discountPercentage: number | null): string {
  if (!discountPercentage || discountPercentage === 0) return 'full_price';
  if (discountPercentage < 20) return 'small_discount';
  if (discountPercentage < 40) return 'good_deal';
  return 'big_sale';
}

function getSetSize(pieceCount: number | null): string {
  if (!pieceCount || pieceCount === 0) return 'unknown';
  if (pieceCount < 100) return 'small_set';
  if (pieceCount < 500) return 'medium_set';
  if (pieceCount < 1000) return 'large_set';
  return 'mega_set';
}

interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  long_description: string | null;
  price: number;
  original_price: number | null;
  discount_percentage: number | null;
  images: string[] | null;
  stock_quantity: number | null;
  piece_count: number | null;
  theme: { name: string } | null;
  age_range: { min_age: number; label: string } | null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: products, error } = await supabase
      .from('products')
      .select(`
        id,
        sku,
        name,
        description,
        long_description,
        price,
        original_price,
        discount_percentage,
        images,
        stock_quantity,
        piece_count,
        theme:themes(name),
        age_range:age_ranges(min_age, label)
      `)
      .gt('stock_quantity', 0)
      .gt('price', 0)
      .order('name');

    if (error) throw error;

    const items = (products as Product[]).map(product => {
      const themeName = product.theme?.name || null;
      const minAge = product.age_range?.min_age || null;
      const imageUrl = product.images?.[0] || '';
      const availability = (product.stock_quantity && product.stock_quantity > 0) ? 'in_stock' : 'out_of_stock';
      const hasDiscount = product.discount_percentage && product.discount_percentage > 0;
      const salePrice = hasDiscount ? product.price : null;
      const regularPrice = product.original_price || product.price;
      
      const ageGroup = getAgeGroup(minAge);
      const productType = getProductType(themeName);
      
      const customLabel0 = themeName || 'Other';
      const customLabel1 = getPriceRange(Number(product.price));
      const customLabel2 = getDiscountTier(product.discount_percentage ? Number(product.discount_percentage) : null);
      const customLabel3 = getSetSize(product.piece_count);
      const customLabel4 = ageGroup;

      const description = product.long_description || product.description || product.name;
      const cleanDescription = description.length > 5000 ? description.substring(0, 4997) + '...' : description;

      let itemXml = `
    <item>
      <g:id>${escapeXml(product.sku)}</g:id>
      <g:title><![CDATA[${product.name}]]></g:title>
      <g:description><![CDATA[${cleanDescription}]]></g:description>
      <g:link>${STORE_URL}/products/${escapeXml(product.sku)}</g:link>
      <g:image_link>${escapeXml(imageUrl)}</g:image_link>
      <g:availability>${availability}</g:availability>
      <g:price>${Number(regularPrice).toFixed(2)} EUR</g:price>`;

      if (salePrice) {
        itemXml += `
      <g:sale_price>${Number(salePrice).toFixed(2)} EUR</g:sale_price>`;
      }

      itemXml += `
      <g:brand>${BRAND}</g:brand>
      <g:mpn>${escapeXml(product.sku)}</g:mpn>
      <g:identifier_exists>false</g:identifier_exists>
      <g:condition>new</g:condition>
      <g:product_type><![CDATA[${productType}]]></g:product_type>
      <g:google_product_category>${GOOGLE_PRODUCT_CATEGORY_ID}</g:google_product_category>
      <g:age_group>${ageGroup}</g:age_group>
      <g:adult>false</g:adult>`;

      itemXml += `
      <g:shipping>
        <g:country>NL</g:country>
        <g:service>Standard</g:service>
        <g:price>0.00 EUR</g:price>
      </g:shipping>
      <g:shipping>
        <g:country>BE</g:country>
        <g:service>Standard</g:service>
        <g:price>0.00 EUR</g:price>
      </g:shipping>
      <g:shipping>
        <g:country>DE</g:country>
        <g:service>Standard</g:service>
        <g:price>0.00 EUR</g:price>
      </g:shipping>
      <g:shipping>
        <g:country>FR</g:country>
        <g:service>Standard</g:service>
        <g:price>0.00 EUR</g:price>
      </g:shipping>
      <g:shipping>
        <g:country>ES</g:country>
        <g:service>Standard</g:service>
        <g:price>0.00 EUR</g:price>
      </g:shipping>`;

      itemXml += `
      <g:custom_label_0>${escapeXml(customLabel0)}</g:custom_label_0>
      <g:custom_label_1>${customLabel1}</g:custom_label_1>
      <g:custom_label_2>${customLabel2}</g:custom_label_2>
      <g:custom_label_3>${customLabel3}</g:custom_label_3>
      <g:custom_label_4>${customLabel4}</g:custom_label_4>`;

      if (product.images && product.images.length > 1) {
        product.images.slice(1, 10).forEach(img => {
          itemXml += `
      <g:additional_image_link>${escapeXml(img)}</g:additional_image_link>`;
        });
      }

      itemXml += `
    </item>`;

      return itemXml;
    }).join('');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${STORE_NAME} Product Feed</title>
    <link>${STORE_URL}</link>
    <description>Official LEGO sets at great prices - ${STORE_NAME}</description>${items}
  </channel>
</rss>`;

    return new Response(xml, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });

  } catch (error) {
    console.error('Error generating product feed:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to generate feed', details: error instanceof Error ? error.message : String(error) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});