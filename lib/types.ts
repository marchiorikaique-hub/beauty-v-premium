export interface Category {
  id: number;
  slug: string;
  name: string;
  blurb: string;
  image: string;
  position: number;
  visible: boolean;
  /** null = categoria principal; senão é subcategoria dessa */
  parentId: number | null;
  /** produtos ativos (fora da lixeira) nessa categoria */
  productCount: number;
}

/** Categoria principal com as subcategorias dela (menu e filtros da loja). */
export interface CategoryNode {
  slug: string;
  name: string;
  children: { slug: string; name: string }[];
}

/** Uma opção do produto, ex.: a cor "Pêssego" de um gloss. */
export interface ProductVariant {
  name: string;
  /** #rrggbb pra bolinha de cor; vazio = mostra só o nome */
  color: string;
  /** foto do produto que mostra essa opção (uma das fotos dele) */
  image: string;
  inStock: boolean;
}

export interface ProductImage {
  url: string;
  /** PNG/WebP com fundo transparente: aparece recortado sobre o card */
  cutout: boolean;
  width: number | null;
  height: number | null;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  brand: string;
  categoryId: number | null;
  categorySlug: string | null;
  categoryName: string | null;
  /** categoria principal quando o produto está numa subcategoria */
  parentCategorySlug: string | null;
  parentCategoryName: string | null;
  blurb: string;
  description: string;
  detail: string;
  priceCents: number | null;
  compareAtCents: number | null;
  visible: boolean;
  inStock: boolean;
  featured: boolean;
  isNew: boolean;
  position: number;
  deletedAt: string | null;
  images: ProductImage[];
  /** nome do grupo de opções, ex.: "Cor" */
  variantLabel: string;
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

/** Um slide do topo da home (as "fotos que ficam passando"). */
export interface HeroSlide {
  /** linha fina de cima, ex.: "Sua beleza" */
  kicker: string;
  /** linha grande, ex.: "Elevada ao" */
  title: string;
  /** palavra em letra cursiva rose gold, ex.: "Extraordinário" */
  script: string;
  text: string;
  image: ProductImage | null;
  cta: string;
  /** pra onde o botão leva: "#catalogo", "/#cat-x" ou "/produto/x" */
  link: string;
}

/** Textos e fotos da página inicial, editáveis no painel. */
export interface HomeContent {
  heroSlides: HeroSlide[];
  categoriesTitle: string;
  catalogTitle: string;
  catalogText: string;
  storyTitle: string;
  storyHighlight: string;
  storyText1: string;
  storyText2: string;
  storyImage: string;
  storyPoints: string[];
  clubTitle: string;
  clubText: string;
  /** link do grupo VIP; vazio = bloco não aparece */
  clubLink: string;
}

/** Entrega: combinada na capital, retirada e frete dos Correios/transportadoras pelo SuperFrete. */
export interface ShippingSettings {
  /** CEP de onde sai o pacote (só dígitos); vazio = SuperFrete não calcula */
  originCep: string;
  /** cidade de São Paulo (capital): a cliente pode combinar a entrega (Uber, metrô, a dona leva) */
  localEnabled: boolean;
  localText: string;
  pickupEnabled: boolean;
  pickupText: string;
  /** pacote padrão por item, pro cálculo do frete */
  itemWeightG: number;
  itemHeightCm: number;
  itemWidthCm: number;
  itemLengthCm: number;
}

/** Uma forma de entrega oferecida no fechamento do pedido. */
export interface ShippingOption {
  id: string;
  kind: "local" | "pickup" | "carrier" | "quote";
  name: string;
  /** null = valor combinado no WhatsApp */
  priceCents: number | null;
  /** dias úteis, quando a transportadora informa */
  days: number | null;
  note: string;
  needsAddress: boolean;
}

export interface OrderItem {
  productId: number;
  name: string;
  variant: string;
  qty: number;
  /** null = valor a confirmar */
  unitCents: number | null;
}

export interface Order {
  id: number;
  code: string;
  createdAt: string;
  status: "novo" | "pago" | "enviado" | "cancelado";
  name: string;
  items: OrderItem[];
  subtotalCents: number;
  unpricedItems: number;
  shippingName: string;
  shippingCents: number | null;
  totalCents: number;
  cep: string;
  city: string;
  uf: string;
  address: string;
  note: string;
}

export interface StoreSettings {
  /** só dígitos, com DDI, ex. 5511999598625 */
  whatsapp: string;
  /** sem @ */
  instagram: string;
  city: string;
  announcements: string[];
  home: HomeContent;
  shipping: ShippingSettings;
}

export interface AdminUser {
  id: number;
  email: string;
  name: string;
  passwordChangedAt: string | null;
}

export type ProductFlag = "visible" | "inStock" | "featured" | "isNew";
