'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Package,
  PackagePlus,
  FolderTree,
  Scale,
  Truck,
  FileText,
  PackageCheck,
  ChefHat,
  Trash2,
  ClipboardCheck,
  ArrowLeftRight,
  Boxes,
  AlertTriangle,
  DollarSign,
  BarChart3,
  History,
} from 'lucide-react';

type PermissionKey =
  | 'inventory'
  | 'inventoryItems'
  | 'inventoryCategories'
  | 'inventoryUnits'
  | 'inventorySuppliers'
  | 'inventoryPurchaseOrders'
  | 'inventoryReceiving'
  | 'inventoryRecipes'
  | 'inventoryWastage'
  | 'inventoryStockCounts'
  | 'inventoryTransfers'
  | 'inventoryStock'
  | 'inventoryAlerts'
  | 'inventoryValuation'
  | 'inventoryReports'
  | 'inventoryAudit';

interface NavLink {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: PermissionKey;
  /** Brand-only pages are hidden from branch managers and staff. */
  brandOnly?: boolean;
}

const NAV_LINKS: NavLink[] = [
  { href: '/restaurant-admin/inventory', label: 'Overview', icon: Package, permission: 'inventory' },
  { href: '/restaurant-admin/inventory/items', label: 'Items', icon: PackagePlus, permission: 'inventoryItems' },
  { href: '/restaurant-admin/inventory/categories', label: 'Categories', icon: FolderTree, permission: 'inventoryCategories', brandOnly: true },
  { href: '/restaurant-admin/inventory/units', label: 'Units', icon: Scale, permission: 'inventoryUnits', brandOnly: true },
  { href: '/restaurant-admin/inventory/suppliers', label: 'Suppliers', icon: Truck, permission: 'inventorySuppliers', brandOnly: true },
  { href: '/restaurant-admin/inventory/purchase-orders', label: 'Purchase Orders', icon: FileText, permission: 'inventoryPurchaseOrders' },
  { href: '/restaurant-admin/inventory/receiving', label: 'Receiving', icon: PackageCheck, permission: 'inventoryReceiving' },
  { href: '/restaurant-admin/inventory/recipes', label: 'Recipes', icon: ChefHat, permission: 'inventoryRecipes', brandOnly: true },
  { href: '/restaurant-admin/inventory/wastage', label: 'Wastage', icon: Trash2, permission: 'inventoryWastage' },
  { href: '/restaurant-admin/inventory/stock-counts', label: 'Stock Counts', icon: ClipboardCheck, permission: 'inventoryStockCounts' },
  { href: '/restaurant-admin/inventory/transfers', label: 'Transfers', icon: ArrowLeftRight, permission: 'inventoryTransfers' },
  { href: '/restaurant-admin/inventory/stock', label: 'Stock & Ledger', icon: Boxes, permission: 'inventoryStock' },
  { href: '/restaurant-admin/inventory/alerts', label: 'Alerts', icon: AlertTriangle, permission: 'inventoryAlerts' },
  { href: '/restaurant-admin/inventory/valuation', label: 'Valuation', icon: DollarSign, permission: 'inventoryValuation', brandOnly: true },
  { href: '/restaurant-admin/inventory/reports', label: 'Reports', icon: BarChart3, permission: 'inventoryReports', brandOnly: true },
  { href: '/restaurant-admin/inventory/audit', label: 'Audit Trail', icon: History, permission: 'inventoryAudit', brandOnly: true },
];

/** Staff-only inventory pages (mirrors the sidebar whitelist). */
const STAFF_PAGES = [
  '/restaurant-admin/inventory',
  '/restaurant-admin/inventory/stock',
  '/restaurant-admin/inventory/alerts',
  '/restaurant-admin/inventory/wastage',
  '/restaurant-admin/inventory/stock-counts',
  '/restaurant-admin/inventory/transfers',
  '/restaurant-admin/inventory/receiving',
];

/**
 * Horizontal sub-navigation for the inventory module. Shown at the top of
 * every inventory page so users can jump between inventory sections without
 * scrolling the main sidebar. Role/permission filtering mirrors AdminSidebar.
 */
export default function InventoryNav() {
  const pathname = usePathname();
  const { currentUser, isBrandOwner, profileLoading } = useAuth();

  const role = currentUser?.role?.toLowerCase();

  const visible = NAV_LINKS.filter((link) => {
    // brand-only pages are hidden from branch managers and staff
    if (link.brandOnly && !profileLoading && !isBrandOwner) {
      if (role !== 'owner' && role !== 'admin' && role !== 'super_admin') return false;
    }
    // staff see only their branch operational pages
    if (role === 'staff') {
      return STAFF_PAGES.includes(link.href);
    }
    if (!currentUser) return false;
    if (role === 'owner' || role === 'admin' || role === 'branch_manager') return true;
    return currentUser.permissions?.[link.permission] === true;
  });

  if (visible.length === 0) return null;

  return (
    <div className="bg-white border border-gray-100 rounded-xl p-1.5 shadow-sm">
      <nav className="flex items-center gap-1 overflow-x-auto scrollbar-thin scrollbar-thumb-primary/10" aria-label="Inventory sections">
        {visible.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`
                flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all duration-200 shrink-0
                ${isActive
                  ? 'bg-[#513012] text-white shadow-sm'
                  : 'text-gray-600 hover:bg-[#513012]/10 hover:text-[#513012]'
                }
              `}
              aria-current={isActive ? 'page' : undefined}
            >
              <link.icon className="w-3.5 h-3.5 shrink-0" />
              <span>{link.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}