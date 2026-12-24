import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../data/supabase_client/supabase_client.dart';

import '../../features/auth/screens/login_screen.dart';
import '../../features/auth/screens/forgot_password_screen.dart';
import '../../features/dashboard/screens/dashboard_screen.dart';
import '../../features/dairy/cows/screens/cow_list_screen.dart';
import '../../features/dairy/cows/screens/cow_detail_screen.dart';
import '../../features/dairy/milk/screens/milk_list_screen.dart';
import '../../features/poultry/batches/screens/batch_list_screen.dart';
import '../../features/poultry/batches/screens/batch_detail_screen.dart';
import '../../features/paper/machines/screens/machine_list_screen.dart';
import '../../features/paper/machines/screens/machine_detail_screen.dart';
import '../../features/finance/bills/screens/bills_list_screen.dart';
import '../../features/finance/payments/screens/payments_list_screen.dart';
import '../../features/finance/approvals/screens/approvals_screen.dart';
import '../../features/inventory/screens/inventory_screen.dart';
import '../../features/tasks/screens/tasks_screen.dart';
import '../../features/employees/screens/employees_screen.dart';
import '../../features/reports/screens/reports_screen.dart';
import '../../features/documents/screens/documents_screen.dart';
import '../../features/notifications/screens/notifications_screen.dart';
import '../../features/settings/screens/settings_screen.dart';
import '../../shared/screens/main_scaffold.dart';

final appRouterProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/dashboard',
    redirect: (context, state) {
      final isAuthenticated = hrGroupsApi.isAuthenticated;
      final isAuth = state.matchedLocation.startsWith('/auth');

      if (!isAuthenticated && !isAuth) {
        return '/auth/login';
      }
      if (isAuthenticated && isAuth) {
        return '/dashboard';
      }
      return null;
    },
    routes: [
      // Auth routes
      GoRoute(
        path: '/auth/login',
        builder: (context, state) => const LoginScreen(),
      ),
      GoRoute(
        path: '/auth/forgot-password',
        builder: (context, state) => const ForgotPasswordScreen(),
      ),

      // Main app shell
      ShellRoute(
        builder: (context, state, child) => MainScaffold(child: child),
        routes: [
          GoRoute(
            path: '/dashboard',
            builder: (context, state) => const DashboardScreen(),
          ),

          // Dairy
          GoRoute(
            path: '/dairy',
            builder: (context, state) => const CowListScreen(),
            routes: [
              GoRoute(
                path: 'cows/:id',
                builder: (context, state) => CowDetailScreen(
                  cowId: state.pathParameters['id']!,
                ),
              ),
            ],
          ),
          GoRoute(
            path: '/dairy/milk',
            builder: (context, state) => const MilkListScreen(),
          ),

          // Poultry
          GoRoute(
            path: '/poultry',
            builder: (context, state) => const BatchListScreen(),
            routes: [
              GoRoute(
                path: 'batches/:id',
                builder: (context, state) => BatchDetailScreen(
                  batchId: state.pathParameters['id']!,
                ),
              ),
            ],
          ),

          // Paper
          GoRoute(
            path: '/paper',
            builder: (context, state) => const MachineListScreen(),
            routes: [
              GoRoute(
                path: 'machines/:id',
                builder: (context, state) => MachineDetailScreen(
                  machineId: state.pathParameters['id']!,
                ),
              ),
            ],
          ),

          // Finance
          GoRoute(
            path: '/bills',
            builder: (context, state) => const BillsListScreen(),
          ),
          GoRoute(
            path: '/payments',
            builder: (context, state) => const PaymentsListScreen(),
          ),
          GoRoute(
            path: '/approvals',
            builder: (context, state) => const ApprovalsScreen(),
          ),

          // Operations
          GoRoute(
            path: '/inventory',
            builder: (context, state) => const InventoryScreen(),
          ),
          GoRoute(
            path: '/tasks',
            builder: (context, state) => const TasksScreen(),
          ),
          GoRoute(
            path: '/employees',
            builder: (context, state) => const EmployeesScreen(),
          ),

          // Info
          GoRoute(
            path: '/reports',
            builder: (context, state) => const ReportsScreen(),
          ),
          GoRoute(
            path: '/documents',
            builder: (context, state) => const DocumentsScreen(),
          ),
          GoRoute(
            path: '/notifications',
            builder: (context, state) => const NotificationsScreen(),
          ),
          GoRoute(
            path: '/settings',
            builder: (context, state) => const SettingsScreen(),
          ),
        ],
      ),
    ],
  );
});
