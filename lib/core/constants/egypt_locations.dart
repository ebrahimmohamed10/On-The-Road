import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart';
import 'app_strings.dart';

class LocationVillage {
  final String id;
  final String nameAr;
  final String nameEn;

  const LocationVillage({
    required this.id,
    required this.nameAr,
    required this.nameEn,
  });

  String label(BuildContext context) =>
      AppStrings.isArabic(context) ? nameAr : nameEn;
}

class LocationCenter {
  final String id;
  final String nameAr;
  final String nameEn;
  final List<LocationVillage> villages;
  /// Approximate center of this district (used for map display).
  final LatLng? latLng;

  const LocationCenter({
    required this.id,
    required this.nameAr,
    required this.nameEn,
    required this.villages,
    this.latLng,
  });

  String label(BuildContext context) =>
      AppStrings.isArabic(context) ? nameAr : nameEn;
}

class LocationGovernorate {
  final String id;
  final String nameAr;
  final String nameEn;
  final List<String> serverCityNames;
  final List<LocationCenter> centers;
  /// Approximate center of this governorate (fallback when center has no latLng).
  final LatLng latLng;

  const LocationGovernorate({
    required this.id,
    required this.nameAr,
    required this.nameEn,
    required this.serverCityNames,
    required this.centers,
    required this.latLng,
  });

  String label(BuildContext context) =>
      AppStrings.isArabic(context) ? nameAr : nameEn;
}

class CascadingLocationSelection {
  final LocationGovernorate governorate;
  final LocationCenter center;
  final LocationVillage? village;

  const CascadingLocationSelection({
    required this.governorate,
    required this.center,
    this.village,
  });

  String shortLabel(BuildContext context) {
    if (village != null) return village!.label(context);
    return center.label(context);
  }

  String fullPath(BuildContext context) {
    final parts = <String>[
      governorate.label(context),
      center.label(context),
      if (village != null) village!.label(context),
    ];
    return parts.join(' ← ');
  }

  String breadcrumbSubtitle(BuildContext context) {
    if (village == null) return governorate.label(context);
    return '${governorate.label(context)} ← ${center.label(context)}';
  }
}

class EgyptLocations {
  EgyptLocations._();

  static const List<LocationGovernorate> governorates = [
    LocationGovernorate(
      id: 'dakahlia',
      nameAr: 'الدقهلية',
      nameEn: 'Dakahlia',
      serverCityNames: ['المنصورة', 'Mansoura'],
      latLng: LatLng(31.0409, 31.3785),
      centers: [
        LocationCenter(
          id: 'mansoura',
          nameAr: 'المنصورة',
          nameEn: 'Mansoura',
          latLng: LatLng(31.0409, 31.3785),
          villages: [
            LocationVillage(id: 'mansoura_city', nameAr: 'مدينة المنصورة', nameEn: 'Mansoura City'),
            LocationVillage(id: 'talkha_road', nameAr: 'حي الجامعة', nameEn: 'University District'),
            LocationVillage(id: 'toriel', nameAr: 'توريل', nameEn: 'Toriel'),
            LocationVillage(id: 'sandoub', nameAr: 'سندوب', nameEn: 'Sandoub'),
            LocationVillage(id: 'baramoun', nameAr: 'البرامون', nameEn: 'El Baramoun'),
            LocationVillage(id: 'shawa', nameAr: 'شاوة', nameEn: 'Shawa'),
            LocationVillage(id: 'awish_hagar', nameAr: 'أويش الحجر', nameEn: 'Awish El Hagar'),
          ],
        ),
        LocationCenter(
          id: 'senbellawein',
          nameAr: 'السنبلاوين',
          nameEn: 'El Senbellawein',
          latLng: LatLng(30.8740, 31.4660),
          villages: [
            LocationVillage(id: 'senbellawein_city', nameAr: 'مدينة السنبلاوين', nameEn: 'El Senbellawein City'),
            LocationVillage(id: 'mit_ghorab', nameAr: 'ميت غراب', nameEn: 'Mit Ghorab'),
            LocationVillage(id: 'tammay_el_amdeed', nameAr: 'طمبارة', nameEn: 'Tombara'),
            LocationVillage(id: 'barqeen', nameAr: 'برقين', nameEn: 'Barqeen'),
            LocationVillage(id: 'ghazala', nameAr: 'غزالة', nameEn: 'Ghazala'),
            LocationVillage(id: 'shobra_qabala', nameAr: 'شبرا قبالة', nameEn: 'Shobra Qabala'),
            LocationVillage(id: 'kafr_azzam', nameAr: 'كفر عزام', nameEn: 'Kafr Azzam'),
          ],
        ),
        LocationCenter(
          id: 'mit_ghamr',
          nameAr: 'ميت غمر',
          nameEn: 'Mit Ghamr',
          latLng: LatLng(30.7232, 31.3330),
          villages: [
            LocationVillage(id: 'mit_ghamr_city', nameAr: 'مدينة ميت غمر', nameEn: 'Mit Ghamr City'),
            LocationVillage(id: 'dandit', nameAr: 'دنديط', nameEn: 'Dandit'),
            LocationVillage(id: 'sanafa', nameAr: 'سنفا', nameEn: 'Sanafa'),
            LocationVillage(id: 'kom_el_nour', nameAr: 'كوم النور', nameEn: 'Kom El Nour'),
            LocationVillage(id: 'atmeida', nameAr: 'أتميدة', nameEn: 'Atmeida'),
          ],
        ),
        LocationCenter(
          id: 'talkha',
          nameAr: 'طلخا',
          nameEn: 'Talkha',
          latLng: LatLng(31.0564, 31.3741),
          villages: [
            LocationVillage(id: 'talkha_city', nameAr: 'مدينة طلخا', nameEn: 'Talkha City'),
            LocationVillage(id: 'mit_el_khouly', nameAr: 'ميت الكرما', nameEn: 'Mit El Korma'),
            LocationVillage(id: 'batra', nameAr: 'بطرة', nameEn: 'Batra'),
            LocationVillage(id: 'nubar', nameAr: 'نوبار', nameEn: 'Nubar'),
          ],
        ),
        LocationCenter(
          id: 'aga',
          nameAr: 'أجا',
          nameEn: 'Aga',
          latLng: LatLng(30.9200, 31.2880),
          villages: [
            LocationVillage(id: 'aga_city', nameAr: 'مدينة أجا', nameEn: 'Aga City'),
            LocationVillage(id: 'mit_el_amel', nameAr: 'ميت العامل', nameEn: 'Mit El Amel'),
            LocationVillage(id: 'bussat', nameAr: 'بوصات', nameEn: 'Bussat'),
          ],
        ),
        LocationCenter(
          id: 'belqas',
          nameAr: 'بلقاس',
          nameEn: 'Belqas',
          latLng: LatLng(31.1750, 31.5620),
          villages: [
            LocationVillage(id: 'belqas_city', nameAr: 'مدينة بلقاس', nameEn: 'Belqas City'),
            LocationVillage(id: 'gamasa', nameAr: 'جمصة', nameEn: 'Gamasa'),
            LocationVillage(id: 'basandila', nameAr: 'بسنديلة', nameEn: 'Basandila'),
          ],
        ),
        LocationCenter(
          id: 'dekernes',
          nameAr: 'دكرنس',
          nameEn: 'Dekernes',
          latLng: LatLng(31.0890, 31.5080),
          villages: [
            LocationVillage(id: 'dekernes_city', nameAr: 'مدينة دكرنس', nameEn: 'Dekernes City'),
            LocationVillage(id: 'mit_tareef', nameAr: 'ميت طريف', nameEn: 'Mit Tareef'),
            LocationVillage(id: 'demshalt', nameAr: 'دمشلت', nameEn: 'Demshalt'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'cairo',
      nameAr: 'القاهرة',
      nameEn: 'Cairo',
      serverCityNames: ['القاهرة', 'Cairo'],
      latLng: LatLng(30.0444, 31.2357),
      centers: [
        LocationCenter(
          id: 'nasr_city',
          nameAr: 'مدينة نصر',
          nameEn: 'Nasr City',
          latLng: LatLng(30.0511, 31.3356),
          villages: [
            LocationVillage(id: 'abbas_el_akkad', nameAr: 'عباس العقاد', nameEn: 'Abbas El Akkad'),
            LocationVillage(id: 'makram_ebeid', nameAr: 'مكرم عبيد', nameEn: 'Makram Ebeid'),
            LocationVillage(id: 'al_hay_el_asher', nameAr: 'الحي العاشر', nameEn: '10th District'),
          ],
        ),
        LocationCenter(
          id: 'heliopolis',
          nameAr: 'مصر الجديدة',
          nameEn: 'Heliopolis',
          latLng: LatLng(30.0869, 31.3268),
          villages: [
            LocationVillage(id: 'roxy', nameAr: 'روكسي', nameEn: 'Roxy'),
            LocationVillage(id: 'korba', nameAr: 'الكوربة', nameEn: 'Korba'),
            LocationVillage(id: 'sheraton', nameAr: 'مساكن شيراتون', nameEn: 'Sheraton'),
          ],
        ),
        LocationCenter(
          id: 'maadi',
          nameAr: 'المعادي',
          nameEn: 'Maadi',
          latLng: LatLng(29.9602, 31.2569),
          villages: [
            LocationVillage(id: 'degla', nameAr: 'دجلة', nameEn: 'Degla'),
            LocationVillage(id: 'zahraa_maadi', nameAr: 'زهراء المعادي', nameEn: 'Zahraa El Maadi'),
            LocationVillage(id: 'corniche_maadi', nameAr: 'كورنيش المعادي', nameEn: 'Maadi Corniche'),
          ],
        ),
        LocationCenter(
          id: 'new_cairo',
          nameAr: 'القاهرة الجديدة',
          nameEn: 'New Cairo',
          latLng: LatLng(30.0271, 31.4712),
          villages: [
            LocationVillage(id: 'fifth_settlement', nameAr: 'التجمع الخامس', nameEn: 'Fifth Settlement'),
            LocationVillage(id: 'first_settlement', nameAr: 'التجمع الأول', nameEn: 'First Settlement'),
            LocationVillage(id: 'rehab', nameAr: 'الرحاب', nameEn: 'El Rehab'),
            LocationVillage(id: 'madinaty', nameAr: 'مدينتي', nameEn: 'Madinaty'),
          ],
        ),
        LocationCenter(
          id: 'ramses_downtown',
          nameAr: 'وسط البلد ورمسيس',
          nameEn: 'Downtown & Ramses',
          latLng: LatLng(30.0626, 31.2497),
          villages: [
            LocationVillage(id: 'ramses', nameAr: 'ميدان رمسيس', nameEn: 'Ramses Square'),
            LocationVillage(id: 'tahrir', nameAr: 'التحرير', nameEn: 'Tahrir'),
            LocationVillage(id: 'aboud', nameAr: 'موقف عبود', nameEn: 'Aboud Station'),
            LocationVillage(id: 'el_salam', nameAr: 'موقف السلام', nameEn: 'El Salam Station'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'giza',
      nameAr: 'الجيزة',
      nameEn: 'Giza',
      serverCityNames: ['الجيزة', 'Giza'],
      latLng: LatLng(30.0131, 31.2089),
      centers: [
        LocationCenter(
          id: 'dokki_mohandessin',
          nameAr: 'الدقي والمهندسين',
          nameEn: 'Dokki & Mohandessin',
          latLng: LatLng(30.0407, 31.2000),
          villages: [
            LocationVillage(id: 'dokki', nameAr: 'الدقي', nameEn: 'Dokki'),
            LocationVillage(id: 'mohandessin', nameAr: 'المهندسين', nameEn: 'Mohandessin'),
            LocationVillage(id: 'agouza', nameAr: 'العجوزة', nameEn: 'Agouza'),
          ],
        ),
        LocationCenter(
          id: 'october',
          nameAr: '6 أكتوبر',
          nameEn: '6th of October',
          latLng: LatLng(29.9769, 30.9336),
          villages: [
            LocationVillage(id: 'hosary', nameAr: 'ميدان الحصري', nameEn: 'El Hosary'),
            LocationVillage(id: 'motamayez', nameAr: 'الحي المتميز', nameEn: 'Motamayez District'),
            LocationVillage(id: 'sheikh_zayed', nameAr: 'الشيخ زايد', nameEn: 'Sheikh Zayed'),
          ],
        ),
        LocationCenter(
          id: 'haram_faisal',
          nameAr: 'الهرم وفيصل',
          nameEn: 'Haram & Faisal',
          latLng: LatLng(30.0017, 31.1769),
          villages: [
            LocationVillage(id: 'remaya', nameAr: 'ميدان الرماية', nameEn: 'El Remaya'),
            LocationVillage(id: 'hadayek_ahram', nameAr: 'حدائق الأهرام', nameEn: 'Hadayek El Ahram'),
            LocationVillage(id: 'mariouteya', nameAr: 'المريوطية', nameEn: 'Mariouteya'),
          ],
        ),
        LocationCenter(
          id: 'badrashin',
          nameAr: 'البدرشين',
          nameEn: 'El Badrashein',
          latLng: LatLng(29.8491, 31.2583),
          villages: [
            LocationVillage(id: 'badrashin_city', nameAr: 'مدينة البدرشين', nameEn: 'Badrashein City'),
            LocationVillage(id: 'saqqara', nameAr: 'سقارة', nameEn: 'Saqqara'),
            LocationVillage(id: 'mit_rahina', nameAr: 'ميت رهينة', nameEn: 'Mit Rahina'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'alexandria',
      nameAr: 'الإسكندرية',
      nameEn: 'Alexandria',
      serverCityNames: ['الإسكندرية', 'Alexandria'],
      latLng: LatLng(31.2001, 29.9187),
      centers: [
        LocationCenter(
          id: 'montazah',
          nameAr: 'المنتزه',
          nameEn: 'Montazah',
          latLng: LatLng(31.2888, 30.0124),
          villages: [
            LocationVillage(id: 'miami', nameAr: 'ميامي', nameEn: 'Miami'),
            LocationVillage(id: 'sidi_bishr', nameAr: 'سيدي بشر', nameEn: 'Sidi Bishr'),
            LocationVillage(id: 'mandara', nameAr: 'المندرة', nameEn: 'El Mandara'),
            LocationVillage(id: 'maamoura', nameAr: 'المعمورة', nameEn: 'El Maamoura'),
          ],
        ),
        LocationCenter(
          id: 'sidi_gaber',
          nameAr: 'سيدي جابر وسموحة',
          nameEn: 'Sidi Gaber & Smouha',
          latLng: LatLng(31.2156, 29.9478),
          villages: [
            LocationVillage(id: 'smouha', nameAr: 'سموحة', nameEn: 'Smouha'),
            LocationVillage(id: 'sidi_gaber_st', nameAr: 'محطة سيدي جابر', nameEn: 'Sidi Gaber Station'),
            LocationVillage(id: 'stanley', nameAr: 'ستانلي', nameEn: 'Stanley'),
          ],
        ),
        LocationCenter(
          id: 'moharam_bek',
          nameAr: 'محرم بك',
          nameEn: 'Moharam Bek',
          latLng: LatLng(31.1990, 29.9087),
          villages: [
            LocationVillage(id: 'moharam_bek_station', nameAr: 'موقف محرم بك', nameEn: 'Moharam Bek Terminal'),
            LocationVillage(id: 'mahatet_masr', nameAr: 'محطة مصر', nameEn: 'Misr Station'),
          ],
        ),
        LocationCenter(
          id: 'borg_el_arab',
          nameAr: 'برج العرب',
          nameEn: 'Borg El Arab',
          latLng: LatLng(30.8961, 29.5295),
          villages: [
            LocationVillage(id: 'new_borg', nameAr: 'برج العرب الجديدة', nameEn: 'New Borg El Arab'),
            LocationVillage(id: 'bahig', nameAr: 'بهيج', nameEn: 'Bahig'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'gharbia',
      nameAr: 'الغربية',
      nameEn: 'Gharbia',
      serverCityNames: ['طنطا', 'Tanta'],
      latLng: LatLng(30.7865, 31.0004),
      centers: [
        LocationCenter(
          id: 'tanta',
          nameAr: 'طنطا',
          nameEn: 'Tanta',
          latLng: LatLng(30.7865, 31.0004),
          villages: [
            LocationVillage(id: 'tanta_city', nameAr: 'مدينة طنطا', nameEn: 'Tanta City'),
            LocationVillage(id: 'seberbay', nameAr: 'سبرباي', nameEn: 'Seberbay'),
            LocationVillage(id: 'shobra_el_namla', nameAr: 'شبرا النملة', nameEn: 'Shobra El Namla'),
          ],
        ),
        LocationCenter(
          id: 'mahalla',
          nameAr: 'المحلة الكبرى',
          nameEn: 'El Mahalla El Kubra',
          latLng: LatLng(30.9765, 31.1626),
          villages: [
            LocationVillage(id: 'mahalla_city', nameAr: 'مدينة المحلة', nameEn: 'Mahalla City'),
            LocationVillage(id: 'samanoud_road', nameAr: 'أبو علي', nameEn: 'Abu Ali'),
            LocationVillage(id: 'batala', nameAr: 'الباتلة', nameEn: 'El Batala'),
          ],
        ),
        LocationCenter(
          id: 'kafr_el_zayat',
          nameAr: 'كفر الزيات',
          nameEn: 'Kafr El Zayat',
          latLng: LatLng(30.8206, 30.8186),
          villages: [
            LocationVillage(id: 'kafr_zayat_city', nameAr: 'مدينة كفر الزيات', nameEn: 'Kafr El Zayat City'),
            LocationVillage(id: 'dalgamoun', nameAr: 'دلجمون', nameEn: 'Dalgamoun'),
          ],
        ),
        LocationCenter(
          id: 'zefta',
          nameAr: 'زفتى',
          nameEn: 'Zefta',
          latLng: LatLng(30.7103, 31.2519),
          villages: [
            LocationVillage(id: 'zefta_city', nameAr: 'مدينة زفتى', nameEn: 'Zefta City'),
            LocationVillage(id: 'sanbat', nameAr: 'سنباط', nameEn: 'Sanbat'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'sharqia',
      nameAr: 'الشرقية',
      nameEn: 'Sharqia',
      serverCityNames: ['الزقازيق', 'Zagazig'],
      latLng: LatLng(30.5877, 31.5020),
      centers: [
        LocationCenter(
          id: 'zagazig',
          nameAr: 'الزقازيق',
          nameEn: 'Zagazig',
          latLng: LatLng(30.5877, 31.5020),
          villages: [
            LocationVillage(id: 'zagazig_city', nameAr: 'مدينة الزقازيق', nameEn: 'Zagazig City'),
            LocationVillage(id: 'qawmia', nameAr: 'القومية', nameEn: 'El Qawmia'),
            LocationVillage(id: 'shobra_el_nakhla', nameAr: 'شبرا النخلة', nameEn: 'Shobra El Nakhla'),
          ],
        ),
        LocationCenter(
          id: 'tenth_of_ramadan',
          nameAr: 'العاشر من رمضان',
          nameEn: '10th of Ramadan',
          latLng: LatLng(30.3049, 31.7290),
          villages: [
            LocationVillage(id: 'ordonia', nameAr: 'الأردنية', nameEn: 'El Ordonia'),
            LocationVillage(id: 'first_neighborhood', nameAr: 'المجاورة الأولى', nameEn: '1st Neighborhood'),
          ],
        ),
        LocationCenter(
          id: 'belbeis',
          nameAr: 'بلبيس',
          nameEn: 'Belbeis',
          latLng: LatLng(30.8663, 31.5558),
          villages: [
            LocationVillage(id: 'belbeis_city', nameAr: 'مدينة بلبيس', nameEn: 'Belbeis City'),
            LocationVillage(id: 'anshas', nameAr: 'أنشاص', nameEn: 'Anshas'),
          ],
        ),
        LocationCenter(
          id: 'minya_el_qamh',
          nameAr: 'منيا القمح',
          nameEn: 'Minya El Qamh',
          latLng: LatLng(30.5147, 31.3484),
          villages: [
            LocationVillage(id: 'minya_qamh_city', nameAr: 'مدينة منيا القمح', nameEn: 'Minya El Qamh City'),
            LocationVillage(id: 'shelshalamoun', nameAr: 'شلشلمون', nameEn: 'Shelshalamoun'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'qalyubia',
      nameAr: 'القليوبية',
      nameEn: 'Qalyubia',
      serverCityNames: ['بنها', 'Banha'],
      latLng: LatLng(30.4660, 31.1853),
      centers: [
        LocationCenter(
          id: 'banha',
          nameAr: 'بنها',
          nameEn: 'Banha',
          latLng: LatLng(30.4660, 31.1853),
          villages: [
            LocationVillage(id: 'banha_city', nameAr: 'مدينة بنها', nameEn: 'Banha City'),
            LocationVillage(id: 'atrib', nameAr: 'أتريب', nameEn: 'Atrib'),
            LocationVillage(id: 'mit_el_attar', nameAr: 'ميت العطار', nameEn: 'Mit El Attar'),
          ],
        ),
        LocationCenter(
          id: 'shubra_el_kheima',
          nameAr: 'شبرا الخيمة',
          nameEn: 'Shubra El Kheima',
          latLng: LatLng(30.1282, 31.2443),
          villages: [
            LocationVillage(id: 'koleya_zeraa', nameAr: 'كلية الزراعة', nameEn: 'Agriculture College'),
            LocationVillage(id: 'bahtim', nameAr: 'بهتيم', nameEn: 'Bahtim'),
          ],
        ),
        LocationCenter(
          id: 'toukh',
          nameAr: 'طوخ',
          nameEn: 'Toukh',
          latLng: LatLng(30.5934, 31.1960),
          villages: [
            LocationVillage(id: 'toukh_city', nameAr: 'مدينة طوخ', nameEn: 'Toukh City'),
            LocationVillage(id: 'qaha', nameAr: 'قها', nameEn: 'Qaha'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'beheira',
      nameAr: 'البحيرة',
      nameEn: 'Beheira',
      serverCityNames: ['دمنهور', 'Damanhour'],
      latLng: LatLng(31.0379, 30.4725),
      centers: [
        LocationCenter(
          id: 'damanhour',
          nameAr: 'دمنهور',
          nameEn: 'Damanhour',
          latLng: LatLng(31.0379, 30.4725),
          villages: [
            LocationVillage(id: 'damanhour_city', nameAr: 'مدينة دمنهور', nameEn: 'Damanhour City'),
            LocationVillage(id: 'zawia_ghazal', nameAr: 'زاوية غزال', nameEn: 'Zawia Ghazal'),
          ],
        ),
        LocationCenter(
          id: 'kafr_el_dawar',
          nameAr: 'كفر الدوار',
          nameEn: 'Kafr El Dawar',
          latLng: LatLng(31.1337, 30.1286),
          villages: [
            LocationVillage(id: 'kafr_dawar_city', nameAr: 'مدينة كفر الدوار', nameEn: 'Kafr El Dawar City'),
            LocationVillage(id: 'kom_ashou', nameAr: 'كوم أشو', nameEn: 'Kom Ashou'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'ismailia',
      nameAr: 'الإسماعيلية',
      nameEn: 'Ismailia',
      serverCityNames: ['الإسماعيلية', 'Ismailia'],
      latLng: LatLng(30.5965, 32.2715),
      centers: [
        LocationCenter(
          id: 'ismailia_center',
          nameAr: 'الإسماعيلية',
          nameEn: 'Ismailia',
          latLng: LatLng(30.5965, 32.2715),
          villages: [
            LocationVillage(id: 'sheikh_zayed_ism', nameAr: 'حي الشيخ زايد', nameEn: 'Sheikh Zayed'),
            LocationVillage(id: 'fayed', nameAr: 'فايد', nameEn: 'Fayed'),
            LocationVillage(id: 'qantara', nameAr: 'القنطرة', nameEn: 'El Qantara'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'portsaid',
      nameAr: 'بورسعيد',
      nameEn: 'Port Said',
      serverCityNames: ['بورسعيد', 'Port Said'],
      latLng: LatLng(31.2653, 32.3019),
      centers: [
        LocationCenter(
          id: 'portsaid_center',
          nameAr: 'بورسعيد',
          nameEn: 'Port Said',
          latLng: LatLng(31.2653, 32.3019),
          villages: [
            LocationVillage(id: 'el_sharq', nameAr: 'حي الشرق', nameEn: 'El Sharq'),
            LocationVillage(id: 'portfouad', nameAr: 'بورفؤاد', nameEn: 'Port Fouad'),
            LocationVillage(id: 'el_zohour', nameAr: 'حي الزهور', nameEn: 'El Zohour'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'suez',
      nameAr: 'السويس',
      nameEn: 'Suez',
      serverCityNames: ['السويس', 'Suez'],
      latLng: LatLng(29.9668, 32.5498),
      centers: [
        LocationCenter(
          id: 'suez_center',
          nameAr: 'السويس',
          nameEn: 'Suez',
          latLng: LatLng(29.9668, 32.5498),
          villages: [
            LocationVillage(id: 'el_arbaeen', nameAr: 'الأربعين', nameEn: 'El Arbaeen'),
            LocationVillage(id: 'faisal_suez', nameAr: 'حي فيصل', nameEn: 'Faisal District'),
            LocationVillage(id: 'ain_sokhna', nameAr: 'العين السخنة', nameEn: 'Ain Sokhna'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'asyut',
      nameAr: 'أسيوط',
      nameEn: 'Asyut',
      serverCityNames: ['أسيوط', 'Asyut'],
      latLng: LatLng(27.1783, 31.1859),
      centers: [
        LocationCenter(
          id: 'asyut_center',
          nameAr: 'أسيوط',
          nameEn: 'Asyut',
          latLng: LatLng(27.1783, 31.1859),
          villages: [
            LocationVillage(id: 'asyut_city', nameAr: 'مدينة أسيوط', nameEn: 'Asyut City'),
            LocationVillage(id: 'mankabad', nameAr: 'منقباد', nameEn: 'Mankabad'),
            LocationVillage(id: 'dairut', nameAr: 'ديروط', nameEn: 'Dairut'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'sohag',
      nameAr: 'سوهاج',
      nameEn: 'Sohag',
      serverCityNames: ['سوهاج', 'Sohag'],
      latLng: LatLng(26.5569, 31.6948),
      centers: [
        LocationCenter(
          id: 'sohag_center',
          nameAr: 'سوهاج',
          nameEn: 'Sohag',
          latLng: LatLng(26.5569, 31.6948),
          villages: [
            LocationVillage(id: 'sohag_city', nameAr: 'مدينة سوهاج', nameEn: 'Sohag City'),
            LocationVillage(id: 'akhmim', nameAr: 'أخميم', nameEn: 'Akhmim'),
            LocationVillage(id: 'girga', nameAr: 'جرجا', nameEn: 'Girga'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'qena',
      nameAr: 'قنا',
      nameEn: 'Qena',
      serverCityNames: ['قنا', 'Qena'],
      latLng: LatLng(26.1551, 32.7160),
      centers: [
        LocationCenter(
          id: 'qena_center',
          nameAr: 'قنا',
          nameEn: 'Qena',
          latLng: LatLng(26.1551, 32.7160),
          villages: [
            LocationVillage(id: 'qena_city', nameAr: 'مدينة قنا', nameEn: 'Qena City'),
            LocationVillage(id: 'nag_hammadi', nameAr: 'نجع حمادي', nameEn: 'Nag Hammadi'),
            LocationVillage(id: 'qous', nameAr: 'قوص', nameEn: 'Qous'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'luxor',
      nameAr: 'الأقصر',
      nameEn: 'Luxor',
      serverCityNames: ['الأقصر', 'Luxor'],
      latLng: LatLng(25.6872, 32.6396),
      centers: [
        LocationCenter(
          id: 'luxor_center',
          nameAr: 'الأقصر',
          nameEn: 'Luxor',
          latLng: LatLng(25.6872, 32.6396),
          villages: [
            LocationVillage(id: 'luxor_city', nameAr: 'مدينة الأقصر', nameEn: 'Luxor City'),
            LocationVillage(id: 'esna', nameAr: 'إسنا', nameEn: 'Esna'),
            LocationVillage(id: 'armant', nameAr: 'أرمنت', nameEn: 'Armant'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'aswan',
      nameAr: 'أسوان',
      nameEn: 'Aswan',
      serverCityNames: ['أسوان', 'Aswan'],
      latLng: LatLng(24.0889, 32.8998),
      centers: [
        LocationCenter(
          id: 'aswan_center',
          nameAr: 'أسوان',
          nameEn: 'Aswan',
          latLng: LatLng(24.0889, 32.8998),
          villages: [
            LocationVillage(id: 'aswan_city', nameAr: 'مدينة أسوان', nameEn: 'Aswan City'),
            LocationVillage(id: 'kom_ombo', nameAr: 'كوم أمبو', nameEn: 'Kom Ombo'),
            LocationVillage(id: 'edfu', nameAr: 'إدفو', nameEn: 'Edfu'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'red_sea',
      nameAr: 'البحر الأحمر',
      nameEn: 'Red Sea',
      serverCityNames: ['الغردقة', 'Hurghada'],
      latLng: LatLng(27.2579, 33.8116),
      centers: [
        LocationCenter(
          id: 'hurghada',
          nameAr: 'الغردقة',
          nameEn: 'Hurghada',
          latLng: LatLng(27.2579, 33.8116),
          villages: [
            LocationVillage(id: 'el_dahar', nameAr: 'الدهار', nameEn: 'El Dahar'),
            LocationVillage(id: 'el_gouna', nameAr: 'الجونة', nameEn: 'El Gouna'),
            LocationVillage(id: 'safaga', nameAr: 'سفاجا', nameEn: 'Safaga'),
          ],
        ),
      ],
    ),
    LocationGovernorate(
      id: 'south_sinai',
      nameAr: 'جنوب سيناء',
      nameEn: 'South Sinai',
      serverCityNames: ['شرم الشيخ', 'Sharm El Sheikh'],
      latLng: LatLng(27.9158, 34.3299),
      centers: [
        LocationCenter(
          id: 'sharm',
          nameAr: 'شرم الشيخ',
          nameEn: 'Sharm El Sheikh',
          latLng: LatLng(27.9158, 34.3299),
          villages: [
            LocationVillage(id: 'naama_bay', nameAr: 'خليج نعمة', nameEn: 'Naama Bay'),
            LocationVillage(id: 'dahab', nameAr: 'دهب', nameEn: 'Dahab'),
            LocationVillage(id: 'nuweiba', nameAr: 'نويبع', nameEn: 'Nuweiba'),
          ],
        ),
      ],
    ),
  ];

  /// Maps a 3-level selection back to the matching server `cities` record
  /// so Supabase `search_trips` and `create_trip_draft` always receive valid UUIDs.
  static Map<String, dynamic>? resolveServerCity(
    List<Map<String, dynamic>> serverCities,
    CascadingLocationSelection selection,
  ) {
    if (serverCities.isEmpty) return null;

    // 1. Try matching center name first (e.g. Mansoura, Tanta, Zagazig)
    for (final c in serverCities) {
      final ar = c['name_ar']?.toString() ?? '';
      final en = c['name_en']?.toString().toLowerCase() ?? '';
      if (ar == selection.center.nameAr ||
          en == selection.center.nameEn.toLowerCase()) {
        return c;
      }
    }

    // 2. Fall back to governorate's mapped serverCityNames
    for (final candidate in selection.governorate.serverCityNames) {
      for (final c in serverCities) {
        final ar = c['name_ar']?.toString() ?? '';
        final en = c['name_en']?.toString().toLowerCase() ?? '';
        if (ar == candidate || en == candidate.toLowerCase()) {
          return c;
        }
      }
    }

    return serverCities.first;
  }

  /// Returns the best LatLng for a [CascadingLocationSelection].
  /// Priority: center.latLng → governorate.latLng
  static LatLng coordForSelection(CascadingLocationSelection selection) {
    return selection.center.latLng ?? selection.governorate.latLng;
  }

  /// Returns a LatLng for a plain city/governorate name string (used by the
  /// legacy string-based map widget as a smarter fallback).
  static LatLng? coordForCityName(String nameArOrEn) {
    final lower = nameArOrEn.trim().toLowerCase();
    for (final gov in governorates) {
      // Check governorate names
      if (gov.nameAr == nameArOrEn ||
          gov.nameEn.toLowerCase() == lower ||
          gov.serverCityNames.any((n) => n.toLowerCase() == lower)) {
        return gov.latLng;
      }
      // Check center names
      for (final c in gov.centers) {
        if (c.nameAr == nameArOrEn || c.nameEn.toLowerCase() == lower) {
          return c.latLng ?? gov.latLng;
        }
      }
    }
    return null;
  }

  /// Creates a default 3-level selection for a given governorate/city pair.
  static CascadingLocationSelection? defaultForCityName(String nameArOrEn) {
    for (final gov in governorates) {
      if (gov.nameAr == nameArOrEn ||
          gov.nameEn.toLowerCase() == nameArOrEn.toLowerCase() ||
          gov.serverCityNames.any(
            (n) => n.toLowerCase() == nameArOrEn.toLowerCase(),
          )) {
        final center = gov.centers.first;
        return CascadingLocationSelection(
          governorate: gov,
          center: center,
          village: center.villages.isNotEmpty ? center.villages.first : null,
        );
      }
    }
    return null;
  }
}
