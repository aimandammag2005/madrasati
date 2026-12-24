import 'package:flutter/material.dart';

import '../api_service.dart';
import '../widgets.dart';

/// شاشة النتائج — للطالب وولي الأمر (كما وردت من الخادم).
class ResultsScreen extends StatefulWidget {
  const ResultsScreen({super.key});

  @override
  State<ResultsScreen> createState() => _ResultsScreenState();
}

class _ResultsScreenState extends State<ResultsScreen> {
  late Future<Map<String, dynamic>> _future;
  String? _childId;

  @override
  void initState() {
    super.initState();
    _future = _fetch();
  }

  Future<Map<String, dynamic>> _fetch() {
    final query = _childId == null ? '' : '?childId=$_childId';
    return ApiService.get('/api/mobile/results$query');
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

  static Color _pctColor(int pct) {
    if (pct >= 90) return const Color(0xFF059669);
    if (pct >= 75) return const Color(0xFF0284C7);
    if (pct >= 60) return const Color(0xFFD97706);
    return const Color(0xFFE11D48);
  }

  static String _gradeLabel(int pct) {
    if (pct >= 90) return 'ممتاز';
    if (pct >= 80) return 'جيد جداً';
    if (pct >= 70) return 'جيد';
    if (pct >= 60) return 'مقبول';
    return 'ضعيف';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kSurface,
      appBar: AppBar(
        backgroundColor: kNavy,
        foregroundColor: Colors.white,
        title: const Text('النتائج والدرجات', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
      ),
      body: FutureBuilder<Map<String, dynamic>>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const LoadingView(label: 'جارٍ تحميل النتائج...');
          }
          if (snapshot.hasError) {
            final err = snapshot.error;
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                SizedBox(height: MediaQuery.of(context).size.height * 0.22),
                ErrorView(
                  message: err is ApiException ? err.message : 'تعذّر تحميل النتائج.',
                  onRetry: _reload,
                ),
              ],
            );
          }

          final data = snapshot.data ?? <String, dynamic>{};
          final children = ((data['children'] as List?) ?? const [])
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
          final student =
              data['student'] is Map ? Map<String, dynamic>.from(data['student'] as Map) : null;
          final summary = data['summary'] is Map
              ? Map<String, dynamic>.from(data['summary'] as Map)
              : <String, dynamic>{};
          final results = ((data['results'] as List?) ?? const [])
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();

          if (student == null) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [
                SizedBox(height: 120),
                EmptyView(
                  title: 'لا توجد نتائج متاحة',
                  subtitle: 'لم يتم ربط حسابك بملف طالب أو لا يوجد أبناء مرتبطون بحسابك.',
                  icon: Icons.emoji_events_rounded,
                ),
              ],
            );
          }

          final average = (summary['averagePercent'] as num?)?.toInt() ?? 0;
          final highest = (summary['highest'] as num?)?.toInt() ?? 0;
          final lowest = (summary['lowest'] as num?)?.toInt() ?? 0;
          final totalExams = (summary['totalExams'] as num?)?.toInt() ?? 0;
          final passed = (summary['passed'] as num?)?.toInt() ?? 0;

          return RefreshIndicator(
            color: kBrand,
            onRefresh: _reload,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
              children: [
                if (children.length > 1)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: ChildrenChips(
                      children: children,
                      selectedId: student['id']?.toString(),
                      onChanged: _selectChild,
                    ),
                  ),
                AppCard(
                  margin: const EdgeInsets.only(bottom: 14),
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      Container(
                        width: 62,
                        height: 62,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: _pctColor(average).withOpacity(0.10),
                          shape: BoxShape.circle,
                          border: Border.all(color: _pctColor(average).withOpacity(0.35), width: 3),
                        ),
                        child: Text(
                          '$average%',
                          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: _pctColor(average)),
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              (student['name'] ?? '').toString(),
                              style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: kNavy),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              [
                                if ((student['classRoom'] ?? '').toString().isNotEmpty) student['classRoom'].toString(),
                                if ((student['studentNo'] ?? '').toString().isNotEmpty) 'رقم ${student['studentNo']}',
                              ].join(' · '),
                              style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w700),
                            ),
                            const SizedBox(height: 6),
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              children: [
                                Pill(text: 'المتوسط $average%', color: _pctColor(average), background: _pctColor(average).withOpacity(0.09)),
                                Pill(text: _gradeLabel(average), color: const Color(0xFF7C3AED), background: const Color(0xFFF5F3FF)),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SectionTitle(title: 'ملخص الأداء', icon: Icons.insights_rounded),
                GridView.count(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  crossAxisCount: 2,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                  childAspectRatio: 1.75,
                  children: [
                    StatTile(label: 'عدد الاختبارات', value: '$totalExams', hint: 'اختبارات منشورة', tone: 'brand'),
                    StatTile(label: 'المتوسط العام', value: '$average%', hint: 'متوسط النسب', tone: 'sky'),
                    StatTile(label: 'أعلى نتيجة', value: '$highest%', hint: 'أفضل اختبار', tone: 'violet'),
                    StatTile(label: 'أقل نتيجة', value: '$lowest%', hint: 'ناجح في $passed من $totalExams', tone: 'amber'),
                  ],
                ),
                const SizedBox(height: 18),
                SectionTitle(
                  title: 'الدرجات',
                  subtitle: '$totalExams نتيجة',
                  icon: Icons.assignment_turned_in_rounded,
                ),
                if (results.isEmpty)
                  const AppCard(
                    child: EmptyView(
                      title: 'لا توجد نتائج منشورة بعد',
                      subtitle: 'ستظهر الدرجات هنا فور نشرها من إدارة المدرسة.',
                      icon: Icons.hourglass_empty_rounded,
                    ),
                  )
                else
                  ...results.map((r) {
                    final pct = (r['percent'] as num?)?.toInt() ?? 0;
                    final color = _pctColor(pct);
                    final note = (r['note'] ?? '').toString();
                    return AppCard(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            width: 50,
                            height: 50,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: color.withOpacity(0.09),
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: color.withOpacity(0.25)),
                            ),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Text('$pct%', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: color)),
                                Text(_gradeLabel(pct), style: TextStyle(fontSize: 8.5, fontWeight: FontWeight.w800, color: color)),
                              ],
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  (r['examTitle'] ?? '').toString(),
                                  style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900, color: kNavy),
                                ),
                                const SizedBox(height: 4),
                                Wrap(
                                  spacing: 6,
                                  runSpacing: 4,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    Pill(text: (r['subject'] ?? '').toString(), color: const Color(0xFF047857), background: const Color(0xFFECFDF5)),
                                    Text(
                                      (r['date'] ?? '').toString(),
                                      style: const TextStyle(fontSize: 11, color: Color(0xFF94A3B8), fontWeight: FontWeight.w700),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  'الدرجة: ${r['score']} من ${r['maxScore']}',
                                  style: const TextStyle(fontSize: 12.5, color: Color(0xFF334155), fontWeight: FontWeight.w800),
                                ),
                                if (note.isNotEmpty) ...[
                                  const SizedBox(height: 4),
                                  Text(
                                    note,
                                    style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), height: 1.45),
                                  ),
                                ],
                              ],
                            ),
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
