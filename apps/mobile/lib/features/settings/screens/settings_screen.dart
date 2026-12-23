import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Settings – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
