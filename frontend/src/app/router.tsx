import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router";
import { useAuthStore } from "@/features/auth/model/auth-store";
import { AppShell } from "@/widgets/app-shell/ui/AppShell";
import { CategoriesPage } from "@/pages/categories/ui/CategoriesPage";
import { DashboardPage } from "@/pages/dashboard/ui/DashboardPage";
import { LoginPage } from "@/pages/login/ui/LoginPage";
import { ProductsPage } from "@/pages/products/ui/ProductsPage";
import { ProfilePage } from "@/pages/profile/ui/ProfilePage";
import { PurchaseOrdersPage } from "@/pages/purchase-orders/ui/PurchaseOrdersPage";
import { ReportsPage } from "@/pages/reports/ui/ReportsPage";
import { ShipmentsPage } from "@/pages/shipments/ui/ShipmentsPage";
import { StockPage } from "@/pages/stock/ui/StockPage";
import { SuppliersPage } from "@/pages/suppliers/ui/SuppliersPage";
import { UsersPage } from "@/pages/users/ui/UsersPage";
import { WarehousesPage } from "@/pages/warehouses/ui/WarehousesPage";

const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: LoginPage,
  beforeLoad: () => {
    if (useAuthStore.getState().token) {
      throw redirect({ to: "/" });
    }
  },
});

const authenticatedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "_auth",
  component: AppShell,
  beforeLoad: () => {
    if (!useAuthStore.getState().token) {
      throw redirect({ to: "/login" });
    }
  },
});

const dashboardRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/",
  component: DashboardPage,
});

const profileRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/profile",
  component: ProfilePage,
});

const categoriesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/categories",
  component: CategoriesPage,
});

const productsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/products",
  component: ProductsPage,
});

const stockRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/stock",
  component: StockPage,
});

const warehousesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/warehouses",
  component: WarehousesPage,
});

const suppliersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/suppliers",
  component: SuppliersPage,
});

const purchaseOrdersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/purchase-orders",
  component: PurchaseOrdersPage,
});

const shipmentsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/shipments",
  component: ShipmentsPage,
});

const reportsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/reports",
  component: ReportsPage,
});

const usersRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: "/users",
  component: UsersPage,
});

const routeTree = rootRoute.addChildren([
  loginRoute,
  authenticatedRoute.addChildren([
    dashboardRoute,
    profileRoute,
    categoriesRoute,
    productsRoute,
    stockRoute,
    warehousesRoute,
    suppliersRoute,
    purchaseOrdersRoute,
    shipmentsRoute,
    reportsRoute,
    usersRoute,
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
