import 'package:flutter/material.dart';

import '../api_service.dart';
import '../widgets.dart';

/// شاشة الحضور والغياب — تعمل لجميع الأدوار وفق بيانات الخادم.
class AttendanceScreen extends StatefulWidget {
  const AttendanceScreen({super.key});

  @override
  State<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends State<AttendanceScreen> {
  late Future<Map<String, dynamic>> _future;
  String? _childId;

  @override
  void initState() {
    super.initState();
    _future = _fetch();
  }

  Future<Map<String, dynamic>> _fetch() {
    final query = _childId == null ? '' : '?childId=$_childId';
    return ApiService.get('/api/mobile/attendance$query');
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
        title: const Text('الحضور والغياب', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
      ),
      body: FutureBuilder<Map<String, dynamic>>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const LoadingView(label: 'جارٍ تحميل سجل الحضور...');
          }
          if (snapshot.hasError) {
            final err = snapshot.error;
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                SizedBox(height: MediaQuery.of(context).size.height * 0.22),
                ErrorView(
                  message: err is ApiException ? err.message : 'تعذّر تحميل سجل الحضور.',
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
          final summary = data['summary'] is Map
              ? Map<String, dynamic>.from(data['summary'] as Map)
              : <String, dynamic>{};
          final daySummary = data['daySummary'] is Map
              ? Map<String, dynamic>.from(data['daySummary'] as Map)
              : <String, dynamic>{};
          final records = ((data['records'] as List?) ?? const [])
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
          final date = (data['date'] ?? '').toString();
          final showStudent = scope == 'teacher' || scope == 'admin';

          if (scope == 'parent' && children.isEmpty) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [
                SizedBox(height: 120),
                EmptyView(
                  title: 'لا يوجد أبناء مرتبطون بحسابك',
                  subtitle: 'تواصل مع إدارة المدرسة لربط حسابك بأبنائك.',
                  icon: Icons.family_restroom_rounded,
                ),
              ],
            );
          }

          return RefreshIndicator(
            color: kBrand,
            onRefresh: _reload,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
              children: [
                if (scope == 'parent' && children.length > 1)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: ChildrenChips(
                      children: children,
                      selectedId: student?['id']?.toString(),
                      onChanged: _selectChild,
                    ),
                  ),
                if (student != null && scope == 'parent')
                  AppCard(
                    margin: const EdgeInsets.only(bottom: 14),
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      children: [
                        const Icon(Icons.person_rounded, color: kBrand, size: 22),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            (student['name'] ?? '').toString(),
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: kNavy),
                          ),
                        ),
                        if ((student['classRoom'] ?? '').toString().isNotEmpty)
                          Flexible(
                            child: Text(
                              student['classRoom'].toString(),
                              textAlign: TextAlign.left,
                              style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w700),
                            ),
                          ),
                      ],
                    ),
                  ),
                if (scope == 'teacher' || scope == 'admin') ...[
                  SectionTitle(title: 'ملخص يوم $date', icon: Icons.today_rounded),
                  _SummaryBlock(summary: daySummary),
                  const SizedBox(height: 14),
                  const SectionTitle(title: 'السجل الكلي', icon: Icons.insights_rounded),
                  _SummaryBlock(summary: summary),
                ] else ...[
                  const SectionTitle(title: 'ملخص الحضور', icon: Icons.insights_rounded),
                  _SummaryBlock(summary: summary),
                ],
                const SizedBox(height: 18),
                SectionTitle(
                  title: 'السجلات',
                  subtitle: '${records.length} سجل',
                  icon: Icons.fact_check_rounded,
                ),
                if (records.isEmpty)
                  const AppCard(
                    child: EmptyView(
                      title: 'لا توجد سجلات حضور بعد',
                      subtitle: 'ستظهر السجلات هنا بمجرد تسجيل الحضور اليومي.',
                      icon: Icons.event_note_rounded,
                    ),
                  )
                else
                  ...records.map((r) {
                    final status = (r['status'] ?? '').toString();
                    final color = _statusColor(status);
                    final name = (r['studentName'] ?? '').toString();
                    final className = (r['className'] ?? '').toString();
                    final note = (r['note'] ?? '').toString();
                    return AppCard(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(13),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                              color: color.withOpacity(0.10),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Icon(_statusIcon(status), color: color, size: 21),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        showStudent && name.isNotEmpty ? name : (r['statusLabel'] ?? status).toString(),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900, color: kNavy),
                                      ),
                                    ),
                                    Pill(text: (r['statusLabel'] ?? status).toString(), color: color, background: color.withOpacity(0.08)),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  [
                                    (r['date'] ?? '').toString(),
                                    if (showStudent) (r['statusLabel'] ?? status).toString(),
                                    if (className.isNotEmpty) className,
                                  ].join(' · '),
                                  style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w700),
                                ),
                                if (note.isNotEmpty) ...[
                                  const SizedBox(height: 5),
                                  Text(
                                    note,
                                    style: const TextStyle(fontSize: 12, color: Color(0xFF475569), height: 1.45),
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

  static Color _statusColor(String status) {
    switch (status) {
      case 'PRESENT':
        return const Color(0xFF059669);
      case 'LATE':
        return const Color(0xFFD97706);
      case 'ABSENT':
        return const Color(0xFFE11D48);
      case 'EXCUSED':
        return const Color(0xFF0284C7);
      default:
        return const Color(0xFF64748B);
    }
  }

  static IconData _statusIcon(String status) {
    switch (status) {
      case 'PRESENT':
        return Icons.check_circle_rounded;
      case 'LATE':
        return Icons.schedule_rounded;
      case 'ABSENT':
        return Icons.cancel_rounded;
      case 'EXCUSED':
        return Icons.verified_rounded;
      default:
        return Icons.help_rounded;
    }
  }
}

class _SummaryBlock extends StatelessWidget {
  const _SummaryBlock({required this.summary});

  final Map<String, dynamic> summary;

  @override
  Widget build(BuildContext context) {
    final present = (summary['present'] as num?)?.toInt() ?? 0;
    final late = (summary['late'] as num?)?.toInt() ?? 0;
    final absent = (summary['absent'] as num?)?.toInt() ?? 0;
    final excused = (summary['excused'] as num?)?.toInt() ?? 0;
    final total = (summary['total'] as num?)?.toInt() ?? (present + late + absent + excused);
    final rate = (summary['rate'] as num?)?.toInt() ?? (total > 0 ? ((present + late) * 100 / total).round() : 0);
    final rateColor = rate >= 90 ? const Color(0xFF059669) : (rate >= 75 ? const Color(0xFFD97706) : const Color(0xFFE11D48));

    return AppCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'نسبة الحضور ($total سجل)',
                  style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: Color(0xFF475569)),
                ),
              ),
              Text('$rate%', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: rateColor)),
            ],
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: rate / 100,
              minHeight: 8,
              backgroundColor: const Color(0xFFE2E8F0),
              color: rateColor,
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(child: _CountTile(label: 'حاضر', value: present, color: const Color(0xFF059669))),
              const SizedBox(width: 8),
              Expanded(child: _CountTile(label: 'متأخر', value: late, color: const Color(0xFFD97706))),
              const SizedBox(width: 8),
              Expanded(child: _CountTile(label: 'غائب', value: absent, color: const Color(0xFFE11D48))),
              const SizedBox(width: 8),
              Expanded(child: _CountTile(label: 'بعذر', value: excused, color: const Color(0xFF0284C7))),
            ],
          ),
        ],
      ),
    );
  }
}

class _CountTile extends StatelessWidget {
  const _CountTile({required this.label, required this.value, required this.color});

  final String label;
  final int value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
      decoration: BoxDecoration(
        color: color.withOpacity(0.07),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withOpacity(0.22)),
      ),
      child: Column(
        children: [
          Text('$value', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: color)),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: Color(0xFF64748B))),
        ],
      ),
    );
  }
}
