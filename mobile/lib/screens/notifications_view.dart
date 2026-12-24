import 'package:flutter/material.dart';

import '../api_service.dart';
import '../widgets.dart';

class NotificationsView extends StatefulWidget {
  const NotificationsView({super.key, required this.onUnreadChanged, required this.onSessionExpired});

  final ValueChanged<int> onUnreadChanged;
  final Future<void> Function() onSessionExpired;

  @override
  State<NotificationsView> createState() => _NotificationsViewState();
}

class _NotificationsViewState extends State<NotificationsView> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _items = [];
  int _unread = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (mounted) setState(() => _error = null);
    try {
      final data = await ApiService.get('/api/mobile/notifications?take=80');
      if (!mounted) return;
      setState(() {
        _items = ((data['notifications'] as List?) ?? const [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        _unread = (data['unread'] as num?)?.toInt() ?? 0;
        _loading = false;
      });
      widget.onUnreadChanged(_unread);
    } on ApiException catch (e) {
      if (e.statusCode == 401) {
        await widget.onSessionExpired();
        return;
      }
      if (mounted) setState(() { _error = e.message; _loading = false; });
    } catch (_) {
      if (mounted) setState(() { _error = 'تعذّر تحميل الإشعارات.'; _loading = false; });
    }
  }

  Future<void> _markRead(Map<String, dynamic> item) async {
    if (item['read'] == true) return;
    final id = (item['id'] ?? '').toString();
    try {
      final res = await ApiService.post('/api/mobile/notifications', {'id': id});
      if (!mounted) return;
      setState(() {
        item['read'] = true;
        _unread = (res['unread'] as num?)?.toInt() ?? _unread;
      });
      widget.onUnreadChanged(_unread);
    } catch (_) {
      // تجاهل الخطأ المؤقت؛ سيبقى الإشعار غير مقروء.
    }
  }

  Future<void> _markAll() async {
    try {
      final res = await ApiService.post('/api/mobile/notifications', {'all': true});
      if (!mounted) return;
      setState(() {
        for (final n in _items) {
          n['read'] = true;
        }
        _unread = (res['unread'] as num?)?.toInt() ?? 0;
      });
      widget.onUnreadChanged(_unread);
    } on ApiException catch (e) {
      if (e.statusCode == 401) await widget.onSessionExpired();
    } catch (_) {}
  }

  IconData _iconFor(String type) {
    switch (type) {
      case 'ABSENCE':
        return Icons.person_off_rounded;
      case 'EXAM':
        return Icons.assignment_rounded;
      case 'HOMEWORK':
        return Icons.menu_book_rounded;
      case 'ANNOUNCEMENT':
        return Icons.campaign_rounded;
      case 'FEE':
        return Icons.receipt_long_rounded;
      case 'MESSAGE':
        return Icons.chat_bubble_rounded;
      case 'SYSTEM':
        return Icons.settings_rounded;
      default:
        return Icons.notifications_rounded;
    }
  }

  Color _colorFor(String type) {
    switch (type) {
      case 'ABSENCE':
      case 'FEE':
        return const Color(0xFFE11D48);
      case 'EXAM':
        return const Color(0xFF7C3AED);
      case 'HOMEWORK':
        return const Color(0xFFD97706);
      case 'ANNOUNCEMENT':
        return kBrand;
      default:
        return const Color(0xFF0284C7);
    }
  }

  String _when(String? iso) {
    if (iso == null || iso.isEmpty) return '';
    final d = DateTime.tryParse(iso)?.toLocal();
    if (d == null) return '';
    final diff = DateTime.now().difference(d);
    if (diff.inMinutes < 1) return 'الآن';
    if (diff.inMinutes < 60) return 'منذ ${diff.inMinutes} دقيقة';
    if (diff.inHours < 24) return 'منذ ${diff.inHours} ساعة';
    if (diff.inDays < 30) return 'منذ ${diff.inDays} يوم';
    return '${d.year}/${d.month.toString().padLeft(2, '0')}/${d.day.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const LoadingView(label: 'جارٍ تحميل الإشعارات...');
    if (_error != null && _items.isEmpty) return ErrorView(message: _error!, onRetry: _load);

    return RefreshIndicator(
      color: kBrand,
      onRefresh: _load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  _unread > 0 ? 'لديك $_unread إشعاراً غير مقروء' : 'جميع الإشعارات مقروءة',
                  style: const TextStyle(fontWeight: FontWeight.w800, color: kNavy, fontSize: 13.5),
                ),
              ),
              if (_unread > 0)
                TextButton.icon(
                  onPressed: _markAll,
                  icon: const Icon(Icons.done_all_rounded, size: 18),
                  label: const Text('تعليم الكل كمقروء', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
                ),
            ],
          ),
          const SizedBox(height: 6),
          if (_items.isEmpty)
            const Padding(
              padding: EdgeInsets.only(top: 80),
              child: EmptyView(
                title: 'لا توجد إشعارات',
                subtitle: 'ستصلك هنا إشعارات الغياب والاختبارات والواجبات والرسوم والإعلانات.',
                icon: Icons.notifications_none_rounded,
              ),
            )
          else
            ..._items.map((n) {
              final read = n['read'] == true;
              final type = (n['type'] ?? 'INFO').toString();
              final color = _colorFor(type);
              return InkWell(
                borderRadius: BorderRadius.circular(18),
                onTap: () => _markRead(n),
                child: Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: read ? Colors.white : const Color(0xFFF0FDF9),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: read ? const Color(0xFFE2E8F0) : const Color(0xFFA7F3D0)),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 40,
                        height: 40,
                        decoration: BoxDecoration(color: color.withOpacity(0.10), borderRadius: BorderRadius.circular(12)),
                        child: Icon(_iconFor(type), color: color, size: 20),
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
                                    (n['title'] ?? '').toString(),
                                    style: TextStyle(
                                      fontWeight: read ? FontWeight.w700 : FontWeight.w900,
                                      fontSize: 13.5,
                                      color: kNavy,
                                    ),
                                  ),
                                ),
                                if (!read)
                                  Container(
                                    width: 8,
                                    height: 8,
                                    margin: const EdgeInsetsDirectional.only(start: 6),
                                    decoration: const BoxDecoration(color: Color(0xFFE11D48), shape: BoxShape.circle),
                                  ),
                              ],
                            ),
                            const SizedBox(height: 5),
                            Text(
                              (n['body'] ?? '').toString(),
                              style: const TextStyle(fontSize: 12.5, color: Color(0xFF475569), height: 1.55),
                            ),
                            const SizedBox(height: 8),
                            Row(
                              children: [
                                Pill(text: (n['typeLabel'] ?? type).toString(), color: color, background: color.withOpacity(0.08)),
                                const SizedBox(width: 8),
                                Text(
                                  _when(n['createdAt']?.toString()),
                                  style: const TextStyle(fontSize: 11, color: Color(0xFF94A3B8), fontWeight: FontWeight.w700),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }
}
