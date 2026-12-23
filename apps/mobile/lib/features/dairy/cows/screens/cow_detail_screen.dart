import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class CowDetailScreen extends StatelessWidget {
  final String cowId;
  const CowDetailScreen({super.key, required this.cowId});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Cow Profile')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Cow Profile – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
