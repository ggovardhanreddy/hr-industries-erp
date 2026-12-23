import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Notifications')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Notifications – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
