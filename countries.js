/* =====================================================================
   كل دول العالم وعملاتها
   - الدول الجاهزة (READY): العملة والضريبة وشكل الفاتورة مضبوطة مسبقاً
   - باقي الدول (WORLD): العملة ومفتاح الاتصال مقترحان، والمستخدم يكتب نسبة الضريبة
   - دولة غير موجودة: يكتب المستخدم اسمها ومفتاحها ويختار العملة

   طريقة الحفظ في عمود country (نص):
     SA                          دولة جاهزة
     JO|JOD|16                   دولة من القائمة | العملة | الضريبة
     X|USD|0|اسم الدولة|999      إدخال يدوي | العملة | الضريبة | الاسم | مفتاح الاتصال
   ===================================================================== */
(function () {
  'use strict';
  // الرمز:مفتاح الاتصال:العملة:الاسم:الاسم بالإنجليزية
  const WORLD = {}, CUR = {};
  ('IS:354:ISK:آيسلندا:Iceland;ET:251:ETB:إثيوبيا:Ethiopia;AZ:994:AZN:أذربيجان:Azerbaijan;AM:374:AMD:أرمينيا:Armenia;ER:291:ERN:إريتريا:Eritrea;ES:34:EUR:إسبانيا:Spain;' +
    'AU:61:AUD:أستراليا:Australia;EE:372:EUR:إستونيا:Estonia;IL:972:ILS:إسرائيل:Israel;SZ:268:SZL:إسواتيني:Eswatini;AF:93:AFN:أفغانستان:Afghanistan;' +
    'AR:54:ARS:الأرجنتين:Argentina;JO:962:JOD:الأردن:Jordan;EC:593:USD:الإكوادور:Ecuador;AL:355:ALL:ألبانيا:Albania;BR:55:BRL:البرازيل:Brazil;PT:351:EUR:البرتغال:Portugal;' +
    'BA:387:BAM:البوسنة والهرسك:Bosnia & Herzegovina;CZ:420:CZK:التشيك:Czechia;ME:382:EUR:الجبل الأسود:Montenegro;DZ:213:DZD:الجزائر:Algeria;DK:45:DKK:الدانمرك:Denmark;' +
    'CV:238:CVE:الرأس الأخضر:Cape Verde;SV:503:USD:السلفادور:El Salvador;SN:221:XOF:السنغال:Senegal;SE:46:SEK:السويد:Sweden;SO:252:SOS:الصومال:Somalia;' +
    'CN:86:CNY:الصين:China;IQ:964:IQD:العراق:Iraq;GA:241:XAF:الغابون:Gabon;VA:39:EUR:الفاتيكان:Vatican City;PH:63:PHP:الفلبين:Philippines;CM:237:XAF:الكاميرون:Cameroon;' +
    'CG:242:XAF:الكونغو - برازافيل:Congo - Brazzaville;CD:243:CDF:الكونغو - كينشاسا:Congo - Kinshasa;DE:49:EUR:ألمانيا:Germany;MA:212:MAD:المغرب:Morocco;' +
    'MX:52:MXN:المكسيك:Mexico;GB:44:GBP:المملكة المتحدة:United Kingdom;NO:47:NOK:النرويج:Norway;AT:43:EUR:النمسا:Austria;NE:227:XOF:النيجر:Niger;IN:91:INR:الهند:India;' +
    'US:1:USD:الولايات المتحدة:United States;JP:81:JPY:اليابان:Japan;YE:967:YER:اليمن:Yemen;GR:30:EUR:اليونان:Greece;AG:1268:XCD:أنتيغوا وبربودا:Antigua & Barbuda;' +
    'AD:376:EUR:أندورا:Andorra;ID:62:IDR:إندونيسيا:Indonesia;AO:244:AOA:أنغولا:Angola;UY:598:UYU:أورغواي:Uruguay;UZ:998:UZS:أوزبكستان:Uzbekistan;UG:256:UGX:أوغندا:Uganda;' +
    'UA:380:UAH:أوكرانيا:Ukraine;IR:98:IRR:إيران:Iran;IE:353:EUR:أيرلندا:Ireland;IT:39:EUR:إيطاليا:Italy;PG:675:PGK:بابوا غينيا الجديدة:Papua New Guinea;' +
    'PY:595:PYG:باراغواي:Paraguay;PK:92:PKR:باكستان:Pakistan;PW:680:USD:بالاو:Palau;BB:1246:BBD:بربادوس:Barbados;BN:673:BND:بروناي:Brunei;BE:32:EUR:بلجيكا:Belgium;' +
    'BG:359:EUR:بلغاريا:Bulgaria;BZ:501:BZD:بليز:Belize;BD:880:BDT:بنغلاديش:Bangladesh;PA:507:PAB:بنما:Panama;BJ:229:XOF:بنين:Benin;BT:975:BTN:بوتان:Bhutan;' +
    'BW:267:BWP:بوتسوانا:Botswana;PR:1:USD:بورتوريكو:Puerto Rico;BF:226:XOF:بوركينا فاسو:Burkina Faso;BI:257:BIF:بوروندي:Burundi;PL:48:PLN:بولندا:Poland;' +
    'BO:591:BOB:بوليفيا:Bolivia;PE:51:PEN:بيرو:Peru;BY:375:BYN:بيلاروس:Belarus;TH:66:THB:تايلاند:Thailand;TW:886:TWD:تايوان:Taiwan;TM:993:TMT:تركمانستان:Turkmenistan;' +
    'TR:90:TRY:تركيا:Türkiye;TT:1868:TTD:ترينيداد وتوباغو:Trinidad & Tobago;TD:235:XAF:تشاد:Chad;CL:56:CLP:تشيلي:Chile;TZ:255:TZS:تنزانيا:Tanzania;' +
    'TG:228:XOF:توغو:Togo;TV:688:AUD:توفالو:Tuvalu;TN:216:TND:تونس:Tunisia;TO:676:TOP:تونغا:Tonga;TL:670:USD:تيمور - ليشتي:Timor-Leste;JM:1876:JMD:جامايكا:Jamaica;' +
    'BS:1242:BSD:جزر البهاما:Bahamas;KM:269:KMF:جزر القمر:Comoros;MV:960:MVR:جزر المالديف:Maldives;SB:677:SBD:جزر سليمان:Solomon Islands;MH:692:USD:جزر مارشال:Marshall Islands;' +
    'CF:236:XAF:جمهورية أفريقيا الوسطى:Central African Republic;DO:1:DOP:جمهورية الدومينيكان:Dominican Republic;ZA:27:ZAR:جنوب أفريقيا:South Africa;' +
    'SS:211:SSP:جنوب السودان:South Sudan;GE:995:GEL:جورجيا:Georgia;DJ:253:DJF:جيبوتي:Djibouti;DM:1767:XCD:دومينيكا:Dominica;RW:250:RWF:رواندا:Rwanda;' +
    'RU:7:RUB:روسيا:Russia;RO:40:RON:رومانيا:Romania;ZM:260:ZMW:زامبيا:Zambia;ZW:263:USD:زيمبابوي:Zimbabwe;CI:225:XOF:ساحل العاج:Côte d’Ivoire;WS:685:WST:ساموا:Samoa;' +
    'SM:378:EUR:سان مارينو:San Marino;VC:1784:XCD:سانت فنسنت وجزر غرينادين:St. Vincent & Grenadines;KN:1869:XCD:سانت كيتس ونيفيس:St. Kitts & Nevis;' +
    'LC:1758:XCD:سانت لوسيا:St. Lucia;ST:239:STN:ساو تومي وبرينسيبي:São Tomé & Príncipe;LK:94:LKR:سريلانكا:Sri Lanka;SK:421:EUR:سلوفاكيا:Slovakia;' +
    'SI:386:EUR:سلوفينيا:Slovenia;SG:65:SGD:سنغافورة:Singapore;SY:963:SYP:سوريا:Syria;SR:597:SRD:سورينام:Suriname;CH:41:CHF:سويسرا:Switzerland;SL:232:SLE:سيراليون:Sierra Leone;' +
    'SC:248:SCR:سيشل:Seychelles;RS:381:RSD:صربيا:Serbia;TJ:992:TJS:طاجيكستان:Tajikistan;GM:220:GMD:غامبيا:Gambia;GH:233:GHS:غانا:Ghana;GD:1473:XCD:غرينادا:Grenada;' +
    'GT:502:GTQ:غواتيمالا:Guatemala;GY:592:GYD:غيانا:Guyana;GN:224:GNF:غينيا:Guinea;GQ:240:XAF:غينيا الاستوائية:Equatorial Guinea;GW:245:XOF:غينيا بيساو:Guinea-Bissau;' +
    'VU:678:VUV:فانواتو:Vanuatu;FR:33:EUR:فرنسا:France;PS:970:ILS:فلسطين:Palestine;VE:58:VES:فنزويلا:Venezuela;FI:358:EUR:فنلندا:Finland;VN:84:VND:فيتنام:Vietnam;' +
    'FJ:679:FJD:فيجي:Fiji;CY:357:EUR:قبرص:Cyprus;KG:996:KGS:قيرغيزستان:Kyrgyzstan;KZ:7:KZT:كازاخستان:Kazakhstan;HR:385:EUR:كرواتيا:Croatia;KH:855:KHR:كمبوديا:Cambodia;' +
    'CA:1:CAD:كندا:Canada;CU:53:CUP:كوبا:Cuba;KR:82:KRW:كوريا الجنوبية:South Korea;KP:850:KPW:كوريا الشمالية:North Korea;CR:506:CRC:كوستاريكا:Costa Rica;' +
    'XK:383:EUR:كوسوفو:Kosovo;CO:57:COP:كولومبيا:Colombia;KI:686:AUD:كيريباتي:Kiribati;KE:254:KES:كينيا:Kenya;LV:371:EUR:لاتفيا:Latvia;LA:856:LAK:لاوس:Laos;' +
    'LB:961:LBP:لبنان:Lebanon;LU:352:EUR:لوكسمبورغ:Luxembourg;LY:218:LYD:ليبيا:Libya;LR:231:LRD:ليبيريا:Liberia;LT:370:EUR:ليتوانيا:Lithuania;LI:423:CHF:ليختنشتاين:Liechtenstein;' +
    'LS:266:LSL:ليسوتو:Lesotho;MT:356:EUR:مالطا:Malta;ML:223:XOF:مالي:Mali;MY:60:MYR:ماليزيا:Malaysia;MG:261:MGA:مدغشقر:Madagascar;MK:389:MKD:مقدونيا الشمالية:North Macedonia;' +
    'MW:265:MWK:ملاوي:Malawi;MO:853:MOP:ماكاو:Macao;MN:976:MNT:منغوليا:Mongolia;MR:222:MRU:موريتانيا:Mauritania;MU:230:MUR:موريشيوس:Mauritius;MZ:258:MZN:موزمبيق:Mozambique;' +
    'MD:373:MDL:مولدوفا:Moldova;MC:377:EUR:موناكو:Monaco;MM:95:MMK:ميانمار:Myanmar (Burma);FM:691:USD:ميكرونيزيا:Micronesia;NA:264:NAD:ناميبيا:Namibia;' +
    'NR:674:AUD:ناورو:Nauru;NP:977:NPR:نيبال:Nepal;NG:234:NGN:نيجيريا:Nigeria;NI:505:NIO:نيكاراغوا:Nicaragua;NZ:64:NZD:نيوزيلندا:New Zealand;HT:509:HTG:هايتي:Haiti;' +
    'HN:504:HNL:هندوراس:Honduras;HU:36:HUF:هنغاريا:Hungary;NL:31:EUR:هولندا:Netherlands;HK:852:HKD:هونغ كونغ:Hong Kong')
    .split(';').forEach((r) => { const [k, dial, cur, ar, en] = r.split(':'); WORLD[k] = { dial, cur, ar, en }; });
  // الرمز:الرمز على الفاتورة العربية:الاسم:الاسم بالإنجليزية
  ('ISK:ISK:كرونة أيسلندية:Icelandic Króna;ETB:ETB:بير أثيوبي:Ethiopian Birr;AZN:AZN:مانات أذربيجان:Azerbaijani Manat;AMD:AMD:درام أرميني:Armenian Dram;' +
    'ERN:ERN:ناكفا أريتري:Eritrean Nakfa;EUR:€:يورو:Euro;AUD:AU$:دولار أسترالي:Australian Dollar;ILS:₪:شيكل إسرائيلي جديد:Israeli New Shekel;SZL:SZL:ليلانجيني سوازيلندي:Swazi Lilangeni;' +
    'AFN:AFN:أفغاني:Afghan Afghani;ARS:ARS:بيزو أرجنتيني:Argentine Peso;JOD:د.أ:دينار أردني:Jordanian Dinar;USD:US$:دولار أمريكي:US Dollar;ALL:ALL:ليك ألباني:Albanian Lek;' +
    'BRL:R$:ريال برازيلي:Brazilian Real;BAM:BAM:مارك البوسنة والهرسك قابل للتحويل:Bosnia-Herzegovina Convertible Mark;CZK:CZK:كرونة تشيكية:Czech Koruna;' +
    'DZD:د.ج:دينار جزائري:Algerian Dinar;DKK:DKK:كرونة دنماركية:Danish Krone;CVE:CVE:اسكودو الرأس الأخضر:Cape Verdean Escudo;XOF:F CFA:فرنك غرب أفريقي:West African CFA Franc;' +
    'SEK:SEK:كرونة سويدية:Swedish Krona;SOS:SOS:شلن صومالي:Somali Shilling;CNY:CN¥:يوان صيني:Chinese Yuan;IQD:د.ع:دينار عراقي:Iraqi Dinar;XAF:FCFA:فرنك وسط أفريقي:Central African CFA Franc;' +
    'PHP:PHP:بيزو فلبيني:Philippine Peso;CDF:CDF:فرنك كونغولي:Congolese Franc;MAD:د.م:درهم مغربي:Moroccan Dirham;MXN:MX$:بيزو مكسيكي:Mexican Peso;' +
    'GBP:UK£:جنيه إسترليني:British Pound;NOK:NOK:كرونة نرويجية:Norwegian Krone;INR:₹:روبية هندية:Indian Rupee;JPY:JP¥:ين ياباني:Japanese Yen;YER:ر.ي:ريال يمني:Yemeni Rial;' +
    'XCD:EC$:دولار شرق الكاريبي:East Caribbean Dollar;IDR:IDR:روبية إندونيسية:Indonesian Rupiah;AOA:AOA:كوانزا أنغولي:Angolan Kwanza;UYU:UYU:بيزو اوروغواي:Uruguayan Peso;' +
    'UZS:UZS:سوم أوزبكستاني:Uzbekistani Som;UGX:UGX:شلن أوغندي:Ugandan Shilling;UAH:UAH:هريفنيا أوكرانية:Ukrainian Hryvnia;IRR:ر.إ:ريال إيراني:Iranian Rial;' +
    'PGK:PGK:كينا بابوا غينيا الجديدة:Papua New Guinean Kina;PYG:PYG:غواراني باراغواي:Paraguayan Guarani;PKR:PKR:روبية باكستانية:Pakistani Rupee;BBD:BBD:دولار بربادوسي:Barbadian Dollar;' +
    'BND:BND:دولار بروناي:Brunei Dollar;BZD:BZD:دولار بليزي:Belize Dollar;BDT:BDT:تاكا بنغلاديشي:Bangladeshi Taka;PAB:PAB:بالبوا بنمي:Panamanian Balboa;' +
    'BTN:BTN:نولتوم بوتاني:Bhutanese Ngultrum;BWP:BWP:بولا بتسواني:Botswanan Pula;BIF:BIF:فرنك بروندي:Burundian Franc;PLN:PLN:زلوتي بولندي:Polish Zloty;' +
    'BOB:BOB:بوليفيانو بوليفي:Bolivian Boliviano;PEN:PEN:سول بيروفي:Peruvian Sol;BYN:BYN:روبل بيلاروسي:Belarusian Ruble;THB:฿:باخت تايلاندي:Thai Baht;' +
    'TWD:NT$:دولار تايواني:New Taiwan Dollar;TMT:TMT:مانات تركمانستان:Turkmenistani Manat;TRY:₺:ليرة تركية:Turkish Lira;TTD:TTD:دولار ترينداد وتوباغو:Trinidad & Tobago Dollar;' +
    'CLP:CLP:بيزو تشيلي:Chilean Peso;TZS:TZS:شلن تنزاني:Tanzanian Shilling;TND:د.ت:دينار تونسي:Tunisian Dinar;TOP:TOP:بانغا تونغا:Tongan Paʻanga;JMD:JMD:دولار جامايكي:Jamaican Dollar;' +
    'BSD:BSD:دولار باهامي:Bahamian Dollar;KMF:KMF:فرنك جزر القمر:Comorian Franc;MVR:MVR:روفيه جزر المالديف:Maldivian Rufiyaa;SBD:SBD:دولار جزر سليمان:Solomon Islands Dollar;' +
    'DOP:DOP:بيزو الدومنيكان:Dominican Peso;ZAR:ZAR:راند جنوب أفريقيا:South African Rand;SSP:SSP:جنيه جنوب السودان:South Sudanese Pound;GEL:GEL:لارى جورجي:Georgian Lari;' +
    'DJF:DJF:فرنك جيبوتي:Djiboutian Franc;RWF:RWF:فرنك رواندي:Rwandan Franc;RUB:RUB:روبل روسي:Russian Ruble;RON:RON:ليو روماني:Romanian Leu;ZMW:ZMW:كواشا زامبي:Zambian Kwacha;' +
    'WST:WST:تالا ساموا:Samoan Tala;STN:STN:دوبرا ساو تومي وبرينسيبي:São Tomé & Príncipe Dobra;LKR:LKR:روبية سريلانكية:Sri Lankan Rupee;SGD:SGD:دولار سنغافوري:Singapore Dollar;' +
    'SYP:ل.س:ليرة سورية:Syrian Pound;SRD:SRD:دولار سورينامي:Surinamese Dollar;CHF:CHF:فرنك سويسري:Swiss Franc;SLE:SLE:ليون سيراليوني:Sierra Leonean Leone;' +
    'SCR:SCR:روبية سيشيلية:Seychellois Rupee;RSD:RSD:دينار صربي:Serbian Dinar;TJS:TJS:سوموني طاجيكستاني:Tajikistani Somoni;GMD:GMD:دلاسي غامبي:Gambian Dalasi;' +
    'GHS:GHS:سيدي غانا:Ghanaian Cedi;GTQ:GTQ:كوتزال غواتيمالا:Guatemalan Quetzal;GYD:GYD:دولار غيانا:Guyanaese Dollar;GNF:GNF:فرنك غينيا:Guinean Franc;' +
    'VUV:VUV:فاتو فانواتو:Vanuatu Vatu;VES:VES:بوليفار فنزويلي:Venezuelan Bolívar;VND:₫:دونج فيتنامي:Vietnamese Dong;FJD:FJD:دولار فيجي:Fijian Dollar;' +
    'KGS:KGS:سوم قيرغستاني:Kyrgyz Som;KZT:KZT:تينغ كازاخستاني:Kazakhstani Tenge;KHR:KHR:رييال كمبودي:Cambodian Riel;CAD:CA$:دولار كندي:Canadian Dollar;' +
    'CUP:CUP:بيزو كوبي:Cuban Peso;KRW:₩:وون كوريا الجنوبية:South Korean Won;KPW:KPW:وون كوريا الشمالية:North Korean Won;CRC:CRC:كولن كوستاريكي:Costa Rican Colón;' +
    'COP:COP:بيزو كولومبي:Colombian Peso;KES:KES:شلن كينيي:Kenyan Shilling;LAK:LAK:كيب لاوسي:Laotian Kip;LBP:ل.ل:ليرة لبنانية:Lebanese Pound;LYD:د.ل:دينار ليبي:Libyan Dinar;' +
    'LRD:LRD:دولار ليبيري:Liberian Dollar;LSL:LSL:لوتي ليسوتو:Lesotho Loti;MYR:MYR:رينغيت ماليزي:Malaysian Ringgit;MGA:MGA:أرياري مدغشقر:Malagasy Ariary;' +
    'MKD:MKD:دينار مقدوني:Macedonian Denar;MWK:MWK:كواشا مالاوي:Malawian Kwacha;MOP:MOP:باتاكا ماكاوي:Macanese Pataca;MNT:MNT:توغروغ منغولي:Mongolian Tugrik;' +
    'MRU:أ.م:أوقية موريتانية:Mauritanian Ouguiya;MUR:MUR:روبية موريشيوسية:Mauritian Rupee;MZN:MZN:متكال موزمبيقي:Mozambican Metical;MDL:MDL:ليو مولدوفي:Moldovan Leu;' +
    'MMK:MMK:كيات ميانمار:Myanmar Kyat;NAD:NAD:دولار ناميبي:Namibian Dollar;NPR:NPR:روبية نيبالي:Nepalese Rupee;NGN:NGN:نايرا نيجيري:Nigerian Naira;' +
    'NIO:NIO:قرطبة نيكاراغوا:Nicaraguan Córdoba;NZD:NZ$:دولار نيوزيلندي:New Zealand Dollar;HTG:HTG:جوردى هايتي:Haitian Gourde;HNL:HNL:ليمبيرا هنداروس:Honduran Lempira;' +
    'HUF:HUF:فورينت هنغاري:Hungarian Forint;HKD:HK$:دولار هونغ كونغ:Hong Kong Dollar;SAR:ر.س:ريال سعودي:Saudi Riyal;AED:د.إ:درهم إماراتي:United Arab Emirates Dirham;' +
    'BHD:د.ب:دينار بحريني:Bahraini Dinar;OMR:ر.ع:ريال عماني:Omani Rial;QAR:ر.ق:ريال قطري:Qatari Riyal;KWD:د.ك:دينار كويتي:Kuwaiti Dinar;EGP:ج.م:جنيه مصري:Egyptian Pound;' +
    'SDG:ج.س:جنيه سوداني:Sudanese Pound')
    .split(';').forEach((r) => { const [k, sym, ar, en] = r.split(':'); CUR[k] = { sym, ar, en }; });
  const DEC0 = ' JPY KRW VND CLP ISK PYG UGX RWF BIF DJF GNF KMF XOF XAF VUV IQD ', DEC3 = ' BHD JOD KWD LYD OMR TND ';
  const READY = {
    SA: { n: 'السعودية', en: 'Saudi Arabia', dial: '966', vat: 15, cur: 'SAR', qr: true, portal: 'بوابة زاتكا', note: 'فاتورة ضريبية مع رمز QR (المرحلة الأولى من زاتكا). الربط مع منصة فاتورة (المرحلة الثانية) غير مشمول.' },
    AE: { n: 'الإمارات', en: 'United Arab Emirates', dial: '971', vat: 5, cur: 'AED', portal: 'بوابة EmaraTax', note: 'فاتورة ضريبية 5%. الفوترة الإلكترونية الإلزامية عبر مزوّد معتمد تبدأ مرحلياً من 2027 وغير مشمولة.' },
    BH: { n: 'البحرين', en: 'Bahrain', dial: '973', vat: 10, cur: 'BHD', portal: 'بوابة الجهاز الوطني للإيرادات', note: 'فاتورة ضريبية 10% بثلاث خانات عشرية.' },
    OM: { n: 'عُمان', en: 'Oman', dial: '968', vat: 5, cur: 'OMR', portal: 'بوابة جهاز الضرائب', note: 'فاتورة ضريبية 5% بثلاث خانات عشرية. نظام فوترة الإلكتروني يبدأ مرحلياً 2027 وغير مشمول.' },
    QA: { n: 'قطر', en: 'Qatar', dial: '974', vat: 0, cur: 'QAR', note: 'لا توجد ضريبة قيمة مضافة مطبقة حالياً، فالفاتورة بدون ضريبة.' },
    KW: { n: 'الكويت', en: 'Kuwait', dial: '965', vat: 0, cur: 'KWD', note: 'لا توجد ضريبة قيمة مضافة، فالفاتورة بدون ضريبة وبثلاث خانات عشرية.' },
    EG: { n: 'مصر', en: 'Egypt', dial: '20', vat: 14, cur: 'EGP', portal: 'منظومة الفاتورة الإلكترونية', note: 'فاتورة ضريبية 14%. الإرسال لمنظومة الفاتورة الإلكترونية بالتوقيع الرقمي غير مشمول.' },
    SD: { n: 'السودان', en: 'Sudan', dial: '249', vat: 17, cur: 'SDG', portal: 'ديوان الضرائب', note: 'فاتورة ضريبية 17%.' }
  };
  const isEn = () => { try { return localStorage.getItem('app_lang') === 'en'; } catch (e) { return false; } };
  const T = (ar, en) => (isEn() ? en : ar);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const flag = (k) => (/^[A-Z]{2}$/.test(k) ? String.fromCodePoint(...[...k].map((c) => 127397 + c.charCodeAt(0))) : '🌍');
  // الاسم يكتبه المستخدم ويظهر للمدير: تُحذف منه أي رموز HTML والفاصل |
  const cleanName = (s) => String(s || '').replace(/[<>&"'`|\\\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  const cleanVat = (v) => { const n = Math.round(parseFloat(v) * 100) / 100; return n >= 0 && n < 100 ? n : 0; };

  function build(o) {
    const c = CUR[o.cur];
    return Object.assign({ curEn: o.cur, dec: DEC0.includes(' ' + o.cur + ' ') ? 0 : DEC3.includes(' ' + o.cur + ' ') ? 3 : 2 }, o, { cur: c.sym });
  }
  // نص عمود country ← إعدادات الدولة. أي قيمة غير مفهومة تُعامل كالسعودية (كما كان سابقاً)
  function get(code) {
    const p = String(code || 'SA').split('|'), k = p[0];
    if (p.length === 1 && own(READY, k)) { const r = READY[k]; return build(Object.assign({ code: k, f: flag(k) }, r, { n: T(r.n, r.en) })); }
    const custom = k === 'X';
    if (!(custom || own(WORLD, k)) || !own(CUR, p[1])) return get('SA');
    const vat = cleanVat(p[2]), w = custom ? null : WORLD[k];
    return build({
      code: k, custom: true, f: flag(k), cur: p[1], vat,
      n: custom ? cleanName(p[3]) || T('دولة أخرى', 'Other country') : T(w.ar, w.en),
      dial: custom ? String(p[4] || '').replace(/\D/g, '').slice(0, 4) : w.dial,
      note: vat ? 'فاتورة ضريبية بالنسبة المسجّلة لحسابك. لتغيير النسبة أو العملة تواصل مع مزود الخدمة.' : 'الفاتورة بدون ضريبة. لتغيير النسبة أو العملة تواصل مع مزود الخدمة.'
    });
  }
  const taxText = (c) => (c.vat ? ' · ' + T('ضريبة', 'Tax') + ' ' + c.vat + '%' : ' · ' + T('بدون ضريبة', 'No tax'));
  const label = (code) => { const c = get(code); return c.f + ' ' + c.n + ' — ' + c.curEn + taxText(c); };

  /* ---------- حقول اختيار الدولة (التسجيل ولوحة المدير) ---------- */
  const opt = (v, t, sel) => '<option value="' + v + '"' + (sel ? ' selected' : '') + '>' + t + '</option>';
  const sorted = (o) => Object.keys(o).sort((a, b) => T(o[a].ar, o[a].en).localeCompare(T(o[b].ar, o[b].en), T('ar', 'en')));
  function fields(id, code) {
    const p = String(code || '').split('|'), k = p[0], known = own(READY, k) || own(WORLD, k) || k === 'X';
    const cur = own(CUR, p[1]) ? p[1] : own(WORLD, k) ? WORLD[k].cur : '';
    return '<div class="cl-cty" id="' + id + '-box" translate="no"><select id="' + id + '" class="cl-sel" onchange="GEO.change(\'' + id + '\')">' +
      (known ? '' : '<option value="" selected disabled>' + T('اختر الدولة', 'Select your country') + '</option>') +
      '<optgroup label="' + T('جاهزة بالعملة والضريبة', 'Ready: currency and tax set') + '">' + Object.keys(READY).map((c) => opt(c, label(c), c === k)).join('') + '</optgroup>' +
      '<optgroup label="' + T('كل دول العالم', 'All countries') + '">' + sorted(WORLD).map((c) => opt(c, flag(c) + ' ' + T(WORLD[c].ar, WORLD[c].en), c === k)).join('') + '</optgroup>' +
      '<optgroup label="' + T('غير موجودة؟', 'Not listed?') + '">' + opt('X', '✍️ ' + T('دولتي ليست في القائمة، أكتبها يدوياً', 'My country is not listed, enter it manually'), k === 'X') + '</optgroup></select>' +
      '<div id="' + id + '-man" class="cl-cty-x"' + (k === 'X' ? '' : ' hidden') + '>' +
        '<label>' + T('اسم الدولة', 'Country name') + '<input id="' + id + '-name" maxlength="40" value="' + cleanName(p[3]) + '"></label>' +
        '<label>' + T('مفتاح الاتصال', 'Dialing code') + '<input id="' + id + '-dial" inputmode="numeric" maxlength="5" dir="ltr" placeholder="+000" value="' + String(p[4] || '').replace(/\D/g, '') + '"></label></div>' +
      '<div id="' + id + '-tax" class="cl-cty-x"' + (own(WORLD, k) || k === 'X' ? '' : ' hidden') + '>' +
        '<label>' + T('العملة', 'Currency') + '<select id="' + id + '-cur" class="cl-sel">' + opt('', T('اختر العملة', 'Select currency'), !cur) + sorted(CUR).map((c) => opt(c, T(CUR[c].ar, CUR[c].en) + ' (' + c + ')', c === cur)).join('') + '</select></label>' +
        '<label>' + T('نسبة الضريبة %', 'Tax rate %') + '<input id="' + id + '-vat" inputmode="decimal" dir="ltr" placeholder="0" value="' + (p.length > 2 ? cleanVat(p[2]) : '') + '"></label>' +
        '<small>' + T('إذا كانت في دولتك ضريبة اكتب نسبتها، وإذا لم توجد اكتب 0', 'If your country has a sales tax, enter its rate. If not, enter 0') + '</small></div></div>';
  }
  const $ = (i) => document.getElementById(i);
  function change(id) {
    const k = $(id).value;
    $(id + '-man').hidden = k !== 'X';
    $(id + '-tax').hidden = own(READY, k);
    $(id + '-cur').value = own(WORLD, k) ? WORLD[k].cur : '';
    $(id + '-vat').value = '';
  }
  // يرجع { value } أو { error }
  function read(id) {
    const k = $(id).value;
    if (!k) return { error: T('اختر الدولة', 'Select your country') };
    if (own(READY, k)) return { value: k };
    const cur = $(id + '-cur').value;
    const raw = $(id + '-vat').value.trim().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.').replace(/[%٪\s]/g, '');
    let tail = '';
    if (k === 'X') {
      const name = cleanName($(id + '-name').value), dial = $(id + '-dial').value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '').replace(/^0+/, '').slice(0, 4);
      if (name.length < 2) return { error: T('اكتب اسم الدولة', 'Enter the country name') };
      if (!dial) return { error: T('اكتب مفتاح الاتصال للدولة', 'Enter the country dialing code') };
      tail = '|' + name + '|' + dial;
    }
    if (!own(CUR, cur)) return { error: T('اختر العملة', 'Select the currency') };
    if (!/^\d{1,2}(\.\d{1,2})?$/.test(raw)) return { error: T('اكتب نسبة الضريبة، أو 0 إذا لم توجد ضريبة', 'Enter the tax rate, or 0 if there is no tax') };
    return { value: k + '|' + cur + '|' + parseFloat(raw) + tail };
  }
  // رقم دولي لواتساب: + أو 00 يعني أن مفتاح الدولة مكتوب
  function phone(p, code) {
    const raw = String(p || '').trim(), dial = get(code).dial || '';
    let d = raw.replace(/\D/g, '');
    if (!d) return '';
    if (/^\+/.test(raw)) return d;
    if (d.startsWith('00')) return d.slice(2);
    if (dial && d.startsWith(dial) && d.length > Math.max(9, dial.length + 6) && !(dial.length === 1 && d.length < 11)) return d;
    return d.length > 11 ? d : dial + d.replace(/^0+/, '');
  }
  window.GEO = { READY, WORLD, CUR, get, label, fields, change, read, phone };
})();
