import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../data/supabase_client/supabase_client.dart';
import '../theme/app_theme.dart';

class MainScaffold extends StatelessWidget {
  final Widget child;

  const MainScaffold({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      drawer: const _AppDrawer(),
      body: child,
    );
  }
}

class _AppDrawer extends StatelessWidget {
  const _AppDrawer();

  @override
  Widget build(BuildContext context) {
    final currentRoute = GoRouterState.of(context).matchedLocation;

    return Drawer(
      backgroundColor: AppColors.primaryNavy,
      child: SafeArea(
        child: Column(
          children: [
            // Brand header
            Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Image.asset(
                        'assets/images/logo.jpg',
                        fit: BoxFit.contain,
                        errorBuilder: (ctx, _, __) => const Icon(
                          Icons.business,
                          color: Color(0xFF142B45),
                          size: 24,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'HR Industries',
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 15,
                          ),
                        ),
                        Text(
                          'Group of Companies',
                          style: TextStyle(
                            color: Colors.white54,
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const Divider(color: Colors.white12, height: 1),
            const SizedBox(height: 8),

            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                children: _navItems(context, currentRoute),
              ),
            ),

            const Divider(color: Colors.white12, height: 1),
            _DrawerItem(
              icon: Icons.logout_rounded,
              label: 'Sign Out',
              route: '/auth/login',
              currentRoute: currentRoute,
              onTap: () async {
                await hrGroupsApi.clearToken();
                if (context.mounted) context.go('/auth/login');
              },
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  List<Widget> _navItems(BuildContext context, String currentRoute) {
    final items = [
      _NavItem(icon: Icons.dashboard_rounded, label: 'Dashboard', route: '/dashboard'),
      _NavItem(icon: Icons.water_drop_rounded, label: 'Dairy – HR Farms', route: '/dairy', color: AppColors.dairyAmber),
      _NavItem(icon: Icons.egg_alt_rounded, label: 'Poultry', route: '/poultry', color: AppColors.poultryPurple),
      _NavItem(icon: Icons.precision_manufacturing_rounded, label: 'Paper Industry', route: '/paper', color: AppColors.paperEmerald),
      const _Divider(),
      _NavItem(icon: Icons.attach_money_rounded, label: 'Finance', route: '/finance'),
      _NavItem(icon: Icons.receipt_long_rounded, label: 'Bills & Invoices', route: '/bills'),
      _NavItem(icon: Icons.account_balance_rounded, label: 'Bank & Cash', route: '/bank'),
      _NavItem(icon: Icons.payment_rounded, label: 'Payments', route: '/payments'),
      _NavItem(icon: Icons.people_rounded, label: 'Partners', route: '/partners'),
      _NavItem(icon: Icons.check_circle_rounded, label: 'Approvals', route: '/approvals'),
      const _Divider(),
      _NavItem(icon: Icons.inventory_2_rounded, label: 'Inventory', route: '/inventory'),
      _NavItem(icon: Icons.task_alt_rounded, label: 'Activities', route: '/activities'),
      _NavItem(icon: Icons.pending_actions_rounded, label: 'Pending Works', route: '/tasks'),
      _NavItem(icon: Icons.people_alt_rounded, label: 'Employees', route: '/employees', color: AppColors.info),
      const _Divider(),
      _NavItem(icon: Icons.bar_chart_rounded, label: 'Reports', route: '/reports'),
      _NavItem(icon: Icons.folder_rounded, label: 'Documents', route: '/documents'),
      _NavItem(icon: Icons.notifications_rounded, label: 'Notifications', route: '/notifications'),
      _NavItem(icon: Icons.settings_rounded, label: 'Settings', route: '/settings'),
    ];

    return items.map((item) {
      if (item is _Divider) {
        return const Padding(
          padding: EdgeInsets.symmetric(vertical: 4),
          child: Divider(color: Colors.white12, height: 1),
        );
      }
      final nav = item as _NavItem;
      return _DrawerItem(
        icon: nav.icon,
        label: nav.label,
        route: nav.route,
        color: nav.color,
        currentRoute: currentRoute,
        onTap: () {
          Navigator.of(context).pop();
          context.go(nav.route);
        },
      );
    }).toList();
  }
}

class _NavItem {
  final IconData icon;
  final String label;
  final String route;
  final Color? color;
  const _NavItem({required this.icon, required this.label, required this.route, this.color});
}

class _Divider {
  const _Divider();
}

class _DrawerItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final String route;
  final String currentRoute;
  final Color? color;
  final VoidCallback onTap;

  const _DrawerItem({
    required this.icon,
    required this.label,
    required this.route,
    required this.currentRoute,
    required this.onTap,
    this.color,
  });

  @override
  Widget build(BuildContext context) {
    final isActive = currentRoute == route || currentRoute.startsWith('$route/');
    final itemColor = color ?? Colors.white;

    return Container(
      margin: const EdgeInsets.symmetric(vertical: 1),
      decoration: BoxDecoration(
        color: isActive ? Colors.white.withOpacity(0.12) : Colors.transparent,
        borderRadius: BorderRadius.circular(8),
      ),
      child: ListTile(
        dense: true,
        onTap: onTap,
        leading: Icon(
          icon,
          color: isActive ? itemColor : Colors.white54,
          size: 20,
        ),
        title: Text(
          label,
          style: TextStyle(
            color: isActive ? Colors.white : Colors.white70,
            fontSize: 13.5,
            fontWeight: isActive ? FontWeight.w600 : FontWeight.w400,
          ),
        ),
      ),
    );
  }
}
