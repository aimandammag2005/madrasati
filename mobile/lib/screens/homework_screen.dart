import 'package:flutter/material.dart';

import '../api_service.dart';
import '../widgets.dart';

/// شاشة الواجبات — للطالب وولي الأمر والمعلم والإدارة.
class HomeworkScreen extends StatefulWidget {
  const HomeworkScreen({super.key});

  @override
  State<HomeworkScreen> createState() => _HomeworkScreenState();
}

class _HomeworkScreenState extends State<HomeworkScreen> {
  late Future<Map<String, dynamic>> _future;
  String? _childId;

  @override
  void initState() {
    super.initState();
    _future = _fetch();
  }

  Future<Map<String, dynamic>> _fetch() {
    final query = _childId == null ? '' : '?childId=$_childId';
    return ApiService.get('/api/mobile/homework$query');
  }

  Future<void> _reload() async {
    setState(() {
      _future = _fetch();
    });
    try {
      await _future;
    } catch (_) {
      // يُعرض الخطأ من خلال FutureBuilder.
    }
  }

  void _selectChild(String? id) {
    if (id == null || id == _childId) return;
    setState(() {
      _childId = id;
      _future = _fetch();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kSurface,
      appBar: AppBar(
        backgroundColor: kNavy,
        foregroundColor: Colors.white,
        title: const Text('الواجبات', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
      ),
      body: FutureBuilder<Map<String, dynamic>>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const LoadingView(label: 'جارٍ تحميل الواجبات...');
          }
          if (snapshot.hasError) {
            final err = snapshot.error;
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                SizedBox(height: MediaQuery.of(context).size.height * 0.22),
                ErrorView(
                  message: err is ApiException ? err.message : 'تعذّر تحميل الواجبات.',
                  onRetry: _reload,
                ),
              ],
            );
          }

          final data = snapshot.data ?? <String, dynamic>{};
          final scope = (data['scope'] ?? '').toString();
          final children = ((data['children'] as List?) ?? const [])
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
          final student =
              data['student'] is Map ? Map<String, dynamic>.from(data['student'] as Map) : null;
          final homework = ((data['homework'] as List?) ?? const [])
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
          final upcoming = homework.where((h) => h['isUpcoming'] == true).length;

          return RefreshIndicator(
            color: kBrand,
            onRefresh: _reload,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
              children: [
                if (scope == 'parent' && children.isNotEmpty) ...[
                  if (children.length > 1)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: ChildrenChips(
                        children: children,
                        selectedId: student?['id']?.toString(),
                        onChanged: _selectChild,
                      ),
                    ),
                  if (student != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Text(
                        'واجبات: ${student['name']}',
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: Color(0xFF475569)),
                      ),
                    ),
                ],
                Row(
                  children: [
                    Expanded(
                      child: StatTile(label: 'إجمالي الواجبات', value: '${homework.length}', hint: 'واجبات مسجلة', tone: 'brand'),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: StatTile(label: 'واجبات قادمة', value: '$upcoming', hint: 'لم ينته موعدها', tone: 'amber'),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                SectionTitle(
                  title: scope == 'teacher' ? 'واجباتي' : 'قائمة الواجبات',
                  subtitle: '${homework.length} واجب',
                  icon: Icons.menu_book_rounded,
                ),
                if (homework.isEmpty)
                  const AppCard(
                    child: EmptyView(
                      title: 'لا توجد واجبات حالياً',
                      subtitle: 'ستظهر الواجبات هنا فور إضافتها من المعلمين.',
                      icon: Icons.menu_book_rounded,
                    ),
                  )
                else
                  ...homework.map((h) {
                    final isUpcoming = h['isUpcoming'] == true;
                    final color = isUpcoming ? const Color(0xFFD97706) : const Color(0xFF64748B);
                    final description = (h['description'] ?? '').toString();
                    final teacher = (h['createdByName'] ?? '').toString();
                    return AppCard(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Container(
                                width: 40,
                                height: 40,
                                decoration: BoxDecoration(
                                  color: color.withOpacity(0.10),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Icon(
                                  isUpcoming ? Icons.assignment_rounded : Icons.assignment_turned_in_rounded,
                                  color: color,
                                  size: 21,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      (h['title'] ?? '').toString(),
                                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: kNavy),
                                    ),
                                    const SizedBox(height: 5),
                                    Wrap(
                                      spacing: 6,
                                      runSpacing: 5,
                                      children: [
                                        Pill(text: (h['subject'] ?? '').toString(), color: const Color(0xFF047857), background: const Color(0xFFECFDF5)),
                                        Pill(
                                          text: isUpcoming ? 'قادم' : 'منتهي',
                                          color: color,
                                          background: color.withOpacity(0.09),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          if (description.isNotEmpty) ...[
                            const SizedBox(height: 10),
                            Text(
                              description,
                              style: const TextStyle(fontSize: 12.5, color: Color(0xFF475569), height: 1.55),
                            ),
                          ],
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 12,
                            runSpacing: 5,
                            children: [
                              _MetaChip(icon: Icons.event_rounded, text: 'التسليم: ${h['dueDate']}'),
                              if ((h['classRoom'] ?? '').toString().isNotEmpty)
                                _MetaChip(icon: Icons.class_rounded, text: h['classRoom'].toString()),
                              if (teacher.isNotEmpty) _MetaChip(icon: Icons.person_rounded, text: teacher),
                            ],
                          ),
                        ],
                      ),
                    );
                  }),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _MetaChip extends StatelessWidget {
  const _MetaChip({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: const Color(0xFF94A3B8)),
        const SizedBox(width: 4),
        Text(text, style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w700)),
      ],
    );
  }
}
