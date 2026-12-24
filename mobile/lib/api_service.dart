import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

/// خطأ في الاتصال بالخادم مع رسالة عربية جاهزة للعرض.
class ApiException implements Exception {
  ApiException(this.message, [this.statusCode = 0]);

  final String message;
  final int statusCode;

  @override
  String toString() => message;
}

/// طبقة الاتصال بالـ REST API الخاص بتطبيق الجوال.
///
/// ملاحظات:
/// - Android Emulator يصل إلى جهاز التطوير عبر 10.0.2.2:3000
/// - يمكن تمرير عنوان آخر عند التشغيل:
///   flutter run --dart-define=API_BASE_URL=https://your-domain.com
class ApiService {
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000',
  );

  static const String _tokenKey = 'madrasati_token';
  static const String _userKey = 'madrasati_user';

  static String? _token;
  static Map<String, dynamic>? _cachedUser;

  static String? get token => _token;
  static Map<String, dynamic>? get cachedUser => _cachedUser;

  /// يُستدعى عند بدء التطبيق لاستعادة الجلسة المحفوظة.
  static Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(_tokenKey);
    final rawUser = prefs.getString(_userKey);
    if (rawUser != null && rawUser.isNotEmpty) {
      try {
        _cachedUser = Map<String, dynamic>.from(jsonDecode(rawUser) as Map);
      } catch (_) {
        _cachedUser = null;
      }
    }
  }

  static bool get isLoggedIn => _token != null && _token!.isNotEmpty;

  static String get role => (_cachedUser?['role'] ?? '').toString();

  static Future<void> _persist(String token, Map<String, dynamic> user) async {
    _token = token;
    _cachedUser = user;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
    await prefs.setString(_userKey, jsonEncode(user));
  }

  static Future<void> logout() async {
    _token = null;
    _cachedUser = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    await prefs.remove(_userKey);
  }

  static Map<String, String> _headers() => {
        'Content-Type': 'application/json; charset=utf-8',
        'Accept': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  static Map<String, dynamic> _decode(http.Response res) {
    if (res.bodyBytes.isEmpty) return <String, dynamic>{};
    try {
      final decoded = jsonDecode(utf8.decode(res.bodyBytes));
      if (decoded is Map<String, dynamic>) return decoded;
      return <String, dynamic>{'data': decoded};
    } catch (_) {
      return <String, dynamic>{};
    }
  }

  static Never _throwFor(http.Response res, Map<String, dynamic> data, String fallback) {
    final message = (data['error'] ?? fallback).toString();
    throw ApiException(message, res.statusCode);
  }

  /// POST /api/mobile/login
  static Future<Map<String, dynamic>> login(String email, String password) async {
    http.Response res;
    try {
      res = await http
          .post(
            Uri.parse('$baseUrl/api/mobile/login'),
            headers: {'Content-Type': 'application/json; charset=utf-8'},
            body: jsonEncode({'email': email.trim(), 'password': password}),
          )
          .timeout(const Duration(seconds: 20));
    } catch (_) {
      throw ApiException('تعذّر الاتصال بالخادم. تأكد من الاتصال بالإنترنت وعنوان الخادم.');
    }

    final data = _decode(res);
    if (res.statusCode != 200) {
      _throwFor(res, data, 'تعذّر تسجيل الدخول. تحقق من البيانات.');
    }

    final token = (data['token'] ?? '').toString();
    final rawUser = data['user'];
    if (token.isEmpty || rawUser is! Map) {
      throw ApiException('استجابة غير متوقعة من الخادم.');
    }
    final user = Map<String, dynamic>.from(rawUser);
    await _persist(token, user);
    return user;
  }

  /// GET مع رمز Bearer.
  static Future<Map<String, dynamic>> get(String path) async {
    http.Response res;
    try {
      res = await http
          .get(Uri.parse('$baseUrl$path'), headers: _headers())
          .timeout(const Duration(seconds: 25));
    } catch (_) {
      throw ApiException('تعذّر الاتصال بالخادم. حاول مجدداً.');
    }

    final data = _decode(res);
    if (res.statusCode == 401) {
      await logout();
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwFor(res, data, 'تعذّر تحميل البيانات.');
    }
    return data;
  }

  /// POST مع رمز Bearer.
  static Future<Map<String, dynamic>> post(String path, [Map<String, dynamic>? body]) async {
    http.Response res;
    try {
      res = await http
          .post(
            Uri.parse('$baseUrl$path'),
            headers: _headers(),
            body: jsonEncode(body ?? <String, dynamic>{}),
          )
          .timeout(const Duration(seconds: 20));
    } catch (_) {
      throw ApiException('تعذّر الاتصال بالخادم. حاول مجدداً.');
    }

    final data = _decode(res);
    if (res.statusCode == 401) {
      await logout();
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwFor(res, data, 'تعذّر تنفيذ الطلب.');
    }
    return data;
  }

  /// DELETE مع رمز Bearer.
  static Future<Map<String, dynamic>> delete(String path) async {
    http.Response res;
    try {
      res = await http
          .delete(Uri.parse('$baseUrl$path'), headers: _headers())
          .timeout(const Duration(seconds: 20));
    } catch (_) {
      throw ApiException('تعذّر الاتصال بالخادم. حاول مجدداً.');
    }

    final data = _decode(res);
    if (res.statusCode == 401) {
      await logout();
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      _throwFor(res, data, 'تعذّر تنفيذ الطلب.');
    }
    return data;
  }
}
