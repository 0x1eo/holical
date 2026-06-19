import { createRouter, createWebHistory } from 'vue-router';
import { auth, bootstrapAuth } from './stores/auth';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('./views/LoginView.vue'), meta: { public: true } },
    { path: '/forgot-password', name: 'forgot', component: () => import('./views/ForgotPasswordView.vue'), meta: { public: true } },
    { path: '/reset-password', name: 'reset', component: () => import('./views/ResetPasswordView.vue'), meta: { public: true } },

    { path: '/', name: 'dashboard', component: () => import('./views/DashboardView.vue') },
    { path: '/requests', name: 'requests', component: () => import('./views/RequestsView.vue') },
    { path: '/calendar', name: 'calendar', component: () => import('./views/CalendarView.vue') },
    { path: '/team', name: 'team', component: () => import('./views/TeamView.vue') },
    { path: '/team/overview', name: 'team-overview', component: () => import('./views/TeamDashboardView.vue'), meta: { manager: true } },
    { path: '/feeds', name: 'feeds', component: () => import('./views/FeedsView.vue') },

    { path: '/admin/users', name: 'admin-users', component: () => import('./views/admin/UsersAdmin.vue'), meta: { admin: true } },
    { path: '/admin/departments', name: 'admin-departments', component: () => import('./views/admin/DepartmentsAdmin.vue'), meta: { admin: true } },
    { path: '/admin/leave-types', name: 'admin-leave-types', component: () => import('./views/admin/LeaveTypesAdmin.vue'), meta: { admin: true } },
    { path: '/admin/holidays', name: 'admin-holidays', component: () => import('./views/admin/HolidaysAdmin.vue'), meta: { admin: true } },
    { path: '/admin/settings', name: 'admin-settings', component: () => import('./views/admin/SettingsAdmin.vue'), meta: { admin: true } },
    { path: '/admin/reports', name: 'admin-reports', component: () => import('./views/admin/ReportsAdmin.vue'), meta: { admin: true } },
    { path: '/admin/audit', name: 'admin-audit', component: () => import('./views/admin/AuditAdmin.vue'), meta: { admin: true } },

    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('./views/NotFoundView.vue') },
  ],
});

router.beforeEach(async (to) => {
  if (!auth.ready) await bootstrapAuth();
  if (!to.meta.public && !auth.user) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  if (to.name === 'login' && auth.user) return { name: 'dashboard' };
  if (to.meta.admin && !auth.user?.is_admin) return { name: 'dashboard' };
  if (to.meta.manager && !auth.user?.is_manager) return { name: 'dashboard' };
});

export default router;
