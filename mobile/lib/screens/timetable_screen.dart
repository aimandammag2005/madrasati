import 'package:flutter/material.dart';

import '../api_service.dart';
import '../widgets.dart';

/// شاشة الجدول الأسبوعي — للطالب وولي الأمر والمعلم.
class TimetableScreen extends StatefulWidget {
  const TimetableScreen({super.key});

  @override
  State<TimetableScreen> createState() => _TimetableScreenState();
}

class _TimetableScreenState extends State<TimetableScreen> {
  late Future<Map<String, dynamic>> _future;
  String? _childId;

  @override
  void initState() {
    super.initState();
    _future = _fetch();
  }

  Future<Map<String, dynamic>> _fetch() {
    final query = _childId == null ? '' : '?childId=$_childId';
    return ApiService.get('/api/mobile/timetable$query');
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

  static const List<Color> _slotColors = [
    Color(0xFF059669),
    Color(0xFF0284C7),
    Color(0xFF7C3AED),
    Color(0xFFD97706),
    Color(0xFFE11D48),
    Color(0xFF0891B2),
    Color(0xFF4F46E5),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kSurface,
      appBar: AppBar(
        backgroundColor: kNavy,
        foregroundColor: Colors.white,
        title: const Text('الجدول الدراسي', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
      ),
      body: FutureBuilder<Map<String, dynamic>>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const LoadingView(label: 'جارٍ تحميل الجدول...');
          }
          if (snapshot.hasError) {
            final err = snapshot.error;
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                SizedBox(height: MediaQuery.of(context).size.height * 0.22),
                ErrorView(
                  message: err is ApiException ? err.message : 'تعذّر تحميل الجدول.',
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
          final slots = ((data['slots'] as List?) ?? const [])
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();

          // تجميع الحصص حسب اليوم مع الحفاظ على الترتيب.
          final grouped = <int, List<Map<String, dynamic>>>{};
          for (final s in slots) {
            final day = (s['dayOfWeek'] as num?)?.toInt() ?? 0;
            grouped.putIfAbsent(day, () => []).add(s);
          }
          final days = grouped.keys.toList()..sort();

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
                    AppCard(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        children: [
                          const Icon(Icons.person_rounded, color: kBrand, size: 22),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              (student['name'] ?? '').toString(),
                              style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w900, color: kNavy),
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
                ],
                if (scope == 'student' && (data['classRoom'] ?? '') == null)
                  const AppCard(
                    child: EmptyView(
                      title: 'لم يتم تسكينك في فصل بعد',
                      subtitle: 'تواصل مع إدارة المدرسة لإسنادك إلى فصل دراسي.',
                      icon: Icons.event_busy_rounded,
                    ),
                  )
                else if (slots.isEmpty)
                  const AppCard(
                    child: EmptyView(
                      title: 'لا توجد حصص في الجدول',
                      subtitle: 'لم تُضف حصص لهذا الجدول بعد.',
                      icon: Icons.calendar_month_rounded,
                    ),
                  )
                else
                  ...days.map((day) {
                    final daySlots = grouped[day]!;
                    final dayName = (daySlots.first['dayName'] ?? '').toString();
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SectionTitle(
                          title: dayName,
                          subtitle: '${daySlots.length} حصة',
                          icon: Icons.calendar_today_rounded,
                        ),
                        ...daySlots.map((s) {
                          final period = (s['period'] as num?)?.toInt() ?? 0;
                          final color = _slotColors[(period - 1).abs() % _slotColors.length];
                          final teacher = (s['teacher'] ?? '').toString();
                          final classRoom = (s['classRoom'] ?? '').toString();
                          return AppCard(
                            margin: const EdgeInsets.only(bottom: 10),
                            padding: const EdgeInsets.all(13),
                            child: Row(
                              children: [
                                Container(
                                  width: 44,
                                  height: 44,
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(
                                    color: color.withOpacity(0.09),
                                    borderRadius: BorderRadius.circular(13),
                                    border: Border.all(color: color.withOpacity(0.25)),
                                  ),
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Text('$period', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: color)),
                                      Text('حصة', style: TextStyle(fontSize: 8.5, fontWeight: FontWeight.w800, color: color)),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        (s['subject'] ?? '').toString(),
                                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: kNavy),
                                      ),
                                      const SizedBox(height: 4),
                                      Wrap(
                                        spacing: 10,
                                        runSpacing: 4,
                                        children: [
                                          Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              const Icon(Icons.schedule_rounded, size: 14, color: Color(0xFF94A3B8)),
                                              const SizedBox(width: 4),
                                              Text(
                                                '${s['startTime']} - ${s['endTime']}',
                                                textDirection: TextDirection.ltr,
                                                style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w700),
                                              ),
                                            ],
                                          ),
                                          if (teacher.isNotEmpty)
                                            Row(
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                const Icon(Icons.person_rounded, size: 14, color: Color(0xFF94A3B8)),
                                                const SizedBox(width: 4),
                                                Text(teacher, style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w700)),
                                              ],
                                            ),
                                          if (classRoom.isNotEmpty)
                                            Row(
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                const Icon(Icons.class_rounded, size: 14, color: Color(0xFF94A3B8)),
                                                const SizedBox(width: 4),
                                                Text(classRoom, style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w700)),
                                              ],
                                            ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          );
                        }),
                      ],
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
