// Struttura delle categorie allineata a https://primeblocks.dev
// (categoria -> gruppo -> sottocategoria). Aggiornare qui se il sito cambia.

export type BlockCategoryId = 'application' | 'marketing' | 'ecommerce';

export interface BlockSubcategory {
    id: string;
    title: string;
    group: string;
}

export interface BlockCategory {
    id: BlockCategoryId;
    title: string;
    icon: string;
    description: string;
    groups: string[];
    subcategories: BlockSubcategory[];
}

export const BLOCK_CATEGORIES: BlockCategory[] = [
    {
        id: 'application',
        title: 'Application UI',
        icon: 'pi pi-desktop',
        description: 'Application shells, sample pages, list views, and statistical displays — key elements for building beautiful and responsive web applications.',
        groups: [
            'Application Shells',
            'Samples',
            'Headings',
            'Data Display',
            'Lists',
            'Form',
            'Feedback',
            'Navigation',
            'Overlays',
            'Pages',
            'Layout'
        ],
        subcategories: [
            {
                id: 'actionpanel',
                title: 'Action Panel',
                group: 'Form'
            },
            {
                id: 'alert',
                title: 'Alert',
                group: 'Feedback'
            },
            {
                id: 'breadcrumb',
                title: 'Breadcrumbs',
                group: 'Navigation'
            },
            {
                id: 'cardheading',
                title: 'Card Heading',
                group: 'Headings'
            },
            {
                id: 'commandmenu',
                title: 'Command Menu',
                group: 'Overlays'
            },
            {
                id: 'container',
                title: 'Container',
                group: 'Layout'
            },
            {
                id: 'dashboard',
                title: 'Dashboard',
                group: 'Samples'
            },
            {
                id: 'descriptionlist',
                title: 'Description List',
                group: 'Data Display'
            },
            {
                id: 'detailscreen',
                title: 'Detail',
                group: 'Samples'
            },
            {
                id: 'dialog',
                title: 'Dialog',
                group: 'Overlays'
            },
            {
                id: 'divider',
                title: 'Divider',
                group: 'Layout'
            },
            {
                id: 'feed',
                title: 'Feed',
                group: 'Lists'
            },
            {
                id: 'footer',
                title: 'Footer',
                group: 'Navigation'
            },
            {
                id: 'formlayout',
                title: 'Form Layout',
                group: 'Form'
            },
            {
                id: 'gridlist',
                title: 'Grid List',
                group: 'Lists'
            },
            {
                id: 'listcontainer',
                title: 'List Container',
                group: 'Layout'
            },
            {
                id: 'multicolumnlayout',
                title: 'Multi Column Layout',
                group: 'Application Shells'
            },
            {
                id: 'navbar',
                title: 'Navbar',
                group: 'Navigation'
            },
            {
                id: 'notification',
                title: 'Notification',
                group: 'Overlays'
            },
            {
                id: 'page-heading',
                title: 'Page Heading',
                group: 'Headings'
            },
            {
                id: 'pagenotfound',
                title: 'Page Not Found',
                group: 'Pages'
            },
            {
                id: 'panel',
                title: 'Panel',
                group: 'Layout'
            },
            {
                id: 'radiogroup',
                title: 'Radio Group',
                group: 'Form'
            },
            {
                id: 'sectionheading',
                title: 'Section Heading',
                group: 'Headings'
            },
            {
                id: 'settingscreen',
                title: 'Setting',
                group: 'Samples'
            },
            {
                id: 'sidebarlayout',
                title: 'Sidebar Layout',
                group: 'Application Shells'
            },
            {
                id: 'sidebarnav',
                title: 'Sidebar Navigation',
                group: 'Navigation'
            },
            {
                id: 'signin',
                title: 'Sign in',
                group: 'Form'
            },
            {
                id: 'slideover',
                title: 'SlideOver',
                group: 'Overlays'
            },
            {
                id: 'stackedlayout',
                title: 'Stacked Layout',
                group: 'Application Shells'
            },
            {
                id: 'stackedlist',
                title: 'Stacked List',
                group: 'Lists'
            },
            {
                id: 'stats',
                title: 'Stats',
                group: 'Data Display'
            },
            {
                id: 'steps',
                title: 'Step',
                group: 'Navigation'
            },
            {
                id: 'tabs',
                title: 'Tabs',
                group: 'Navigation'
            },
            {
                id: 'verticalnav',
                title: 'Vertical Navigation',
                group: 'Navigation'
            }
        ]
    },
    {
        id: 'marketing',
        title: 'Marketing',
        icon: 'pi pi-megaphone',
        description: 'Hero sections, call-to-actions, pricing tables, navigation bars, and blog layouts — essential sections for captivating marketing websites.',
        groups: [
            'Navigation',
            'Samples'
        ],
        subcategories: [
            {
                id: 'banner',
                title: 'Banner',
                group: 'Navigation'
            },
            {
                id: 'blog',
                title: 'Blog',
                group: 'Navigation'
            },
            {
                id: 'contact',
                title: 'Contact Us',
                group: 'Navigation'
            },
            {
                id: 'content',
                title: 'Content',
                group: 'Navigation'
            },
            {
                id: 'cta',
                title: 'CTA',
                group: 'Navigation'
            },
            {
                id: 'faq',
                title: 'FAQ',
                group: 'Navigation'
            },
            {
                id: 'feature',
                title: 'Feature',
                group: 'Navigation'
            },
            {
                id: 'footer',
                title: 'Footer',
                group: 'Navigation'
            },
            {
                id: 'hero',
                title: 'Hero',
                group: 'Navigation'
            },
            {
                id: 'landing',
                title: 'Landing Pages',
                group: 'Samples'
            },
            {
                id: 'logocloud',
                title: 'Logo Cloud',
                group: 'Navigation'
            },
            {
                id: 'navbar',
                title: 'Navbar',
                group: 'Navigation'
            },
            {
                id: 'newsletter',
                title: 'Newsletter',
                group: 'Navigation'
            },
            {
                id: 'pricing',
                title: 'Pricing',
                group: 'Navigation'
            },
            {
                id: 'stats',
                title: 'Stats',
                group: 'Navigation'
            },
            {
                id: 'team',
                title: 'Team',
                group: 'Navigation'
            },
            {
                id: 'testimonials',
                title: 'Testimonial',
                group: 'Navigation'
            }
        ]
    },
    {
        id: 'ecommerce',
        title: 'Ecommerce',
        icon: 'pi pi-shopping-bag',
        description: 'Checkout forms, product overviews, shopping carts, and order history pages — fundamental pieces for developing your next ecommerce front-end.',
        groups: [
            'Components',
            'Page Examples'
        ],
        subcategories: [
            {
                id: 'categoryfilter',
                title: 'Category Filters',
                group: 'Components'
            },
            {
                id: 'categorypage',
                title: 'Category Pages',
                group: 'Page Examples'
            },
            {
                id: 'categorypreview',
                title: 'Category Previews',
                group: 'Components'
            },
            {
                id: 'checkoutform',
                title: 'Checkout Forms',
                group: 'Components'
            },
            {
                id: 'checkoutpage',
                title: 'Checkout Page',
                group: 'Page Examples'
            },
            {
                id: 'incentive',
                title: 'Incentives',
                group: 'Components'
            },
            {
                id: 'orderdetailpage',
                title: 'Order Detail Page',
                group: 'Page Examples'
            },
            {
                id: 'orderhistory',
                title: 'Order History',
                group: 'Components'
            },
            {
                id: 'orderhistorypage',
                title: 'Order History Pages',
                group: 'Page Examples'
            },
            {
                id: 'ordersummary',
                title: 'Order Summaries',
                group: 'Components'
            },
            {
                id: 'productfeature',
                title: 'Product Features',
                group: 'Components'
            },
            {
                id: 'productlist',
                title: 'Product List',
                group: 'Components'
            },
            {
                id: 'productoverview',
                title: 'Product Overviews',
                group: 'Components'
            },
            {
                id: 'productpage',
                title: 'Product Pages',
                group: 'Page Examples'
            },
            {
                id: 'productquickview',
                title: 'Product Quickviews',
                group: 'Components'
            },
            {
                id: 'promosection',
                title: 'Promo Sections',
                group: 'Components'
            },
            {
                id: 'review',
                title: 'Reviews',
                group: 'Components'
            },
            {
                id: 'shoppingcart',
                title: 'Shopping Cart',
                group: 'Components'
            },
            {
                id: 'shoppingcartpage',
                title: 'Shopping Cart Pages',
                group: 'Page Examples'
            },
            {
                id: 'storenavigation',
                title: 'Store Navigation',
                group: 'Components'
            },
            {
                id: 'storefront',
                title: 'Storefront Pages',
                group: 'Components'
            }
        ]
    }
];
