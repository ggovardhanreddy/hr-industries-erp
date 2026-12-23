import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class CowListScreen extends StatelessWidget {
  const CowListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Cow Register')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Cow Register – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
