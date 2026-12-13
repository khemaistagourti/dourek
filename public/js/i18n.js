// Every string exists in French and Arabic: [fr, ar]. A missing pair is caught by test/i18n.test.js.

const D = {
  // ---- shared ----
  'lang.other': ['العربية', 'Français'],
  'common.save': ['Enregistrer', 'حفظ'],
  'common.close': ['Fermer', 'إغلاق'],
  'common.delete': ['Supprimer', 'حذف'],
  'common.add': ['Ajouter', 'إضافة'],
  'common.copy': ['Copier', 'نسخ'],
  'common.copied': ['Lien copié', 'تم نسخ الرابط'],
  'common.saved': ['Enregistré', 'تم الحفظ'],
  'common.loading': ['Chargement…', 'جاري التحميل…'],
  'common.min': ['min', 'دقيقة'],
  'common.today': ["Aujourd'hui", 'اليوم'],
  'common.tomorrow': ['Demain', 'غدا'],
  'common.dt': ['DT', 'د.ت'],
  'common.retry': ['Réessayer', 'إعادة المحاولة'],
  'common.call': ['Appeler', 'اتصال'],
  'common.whatsapp': ['WhatsApp', 'واتساب'],

  // ---- errors ----
  'err.unauthorized': ['Votre session a expiré. Connectez-vous de nouveau.', 'انتهت الجلسة. سجّل الدخول من جديد.'],
  'err.email_invalid': ["Cette adresse e-mail n'est pas valide.", 'عنوان البريد الإلكتروني غير صالح.'],
  'err.password_short': ['Le mot de passe doit avoir au moins 8 caractères.', 'كلمة السر يجب أن تحتوي على 8 أحرف على الأقل.'],
  'err.name_required': ['Indiquez un nom.', 'أدخل الاسم.'],
  'err.phone_invalid': ["Ce numéro n'est pas valide. Exemple : 20 123 456.", 'رقم الهاتف غير صالح. مثال: 20 123 456.'],
  'err.email_taken': ['Un compte existe déjà avec cette adresse e-mail.', 'يوجد حساب بهذا البريد الإلكتروني.'],
  'err.login_failed': ['E-mail ou mot de passe incorrect.', 'البريد الإلكتروني أو كلمة السر غير صحيحة.'],
  'err.slug_invalid': ['Utilisez 3 à 30 lettres minuscules, chiffres ou tirets.', 'استعمل من 3 إلى 30 حرفا لاتينيا صغيرا أو رقما أو شرطة.'],
  'err.slug_taken': ['Cette adresse est déjà prise. Essayez-en une autre.', 'هذا العنوان مستعمل. جرّب عنوانا آخر.'],
  'err.service_invalid': ['Indiquez un nom et une durée (multiple de 5 minutes).', 'أدخل الاسم والمدة (من مضاعفات 5 دقائق).'],
  'err.hours_invalid': ["Vérifiez les horaires : l'ouverture doit précéder la fermeture et la pause doit tenir dans la journée.", 'تحقق من الأوقات: الفتح قبل الإغلاق، والاستراحة داخل ساعات العمل.'],
  'err.slot_taken': ["Ce créneau vient d'être pris. Choisissez une autre heure.", 'هذا الموعد أُخذ للتو. اختر وقتا آخر.'],
  'err.too_many_bookings': ['Vous avez déjà 3 rendez-vous à venir dans ce salon. Annulez-en un ou appelez le salon.', 'لديك 3 مواعيد قادمة في هذا الصالون. ألغِ أحدها أو اتصل بالصالون.'],
  'err.too_late': ['Ce rendez-vous ne peut plus être annulé en ligne. Appelez le salon.', 'لم يعد بالإمكان إلغاء هذا الموعد عبر الموقع. اتصل بالصالون.'],
  'err.rate_limited': ['Trop de tentatives. Réessayez dans quelques minutes.', 'محاولات كثيرة. أعد المحاولة بعد دقائق.'],
  'err.last_service': ['Gardez au moins un service.', 'يجب الاحتفاظ بخدمة واحدة على الأقل.'],
  'err.last_staff': ["Gardez au moins une personne dans l'équipe.", 'يجب الاحتفاظ بشخص واحد على الأقل في الفريق.'],
  'err.date_invalid': ["Cette date n'est pas valide.", 'هذا التاريخ غير صالح.'],
  'err.not_found': ['Introuvable.', 'غير موجود.'],
  'err.salon_not_found': ["Ce salon n'existe pas. Vérifiez le lien.", 'هذا الصالون غير موجود. تحقق من الرابط.'],
  'err.booking_not_found': ["Ce rendez-vous n'existe pas. Vérifiez le lien.", 'هذا الموعد غير موجود. تحقق من الرابط.'],
  'err.invalid': ['Valeur non valide.', 'قيمة غير صالحة.'],
  'err.server_error': ['Un problème est survenu de notre côté. Réessayez dans un instant.', 'حدثت مشكلة من جانبنا. أعد المحاولة بعد قليل.'],
  'err.network': ['Pas de connexion. Vérifiez votre internet et réessayez.', 'لا يوجد اتصال. تحقق من الإنترنت وأعد المحاولة.'],
  'err.service_not_found': ["Ce service n'existe plus.", 'هذه الخدمة لم تعد موجودة.'],
  'err.staff_not_found': ["Cette personne n'est plus disponible.", 'هذا الشخص لم يعد متاحا.'],
  'err.time_invalid': ["Cette heure n'est pas valide.", 'هذا الوقت غير صالح.'],
  'err.password_wrong': ['Mot de passe incorrect.', 'كلمة السر غير صحيحة.'],
  'err.forbidden': ['Action refusée.', 'تم رفض العملية.'],

  // ---- status ----
  'status.confirmed': ['Confirmé', 'مؤكد'],
  'status.done': ['Terminé', 'تم'],
  'status.no_show': ['Absent', 'لم يحضر'],
  'status.cancelled': ['Annulé', 'ملغى'],

  // ---- landing ----
  'ld.nav.login': ['Se connecter', 'دخول'],
  'ld.nav.start': ['Créer mon agenda', 'أنشئ أجندتك'],
  'ld.h1': ["Moins d'appels. Moins de rendez\u2060-\u2060vous manqués.", 'مكالمات أقل. مواعيد ضائعة أقل.'],
  'ld.sub': ["Dourek est l'agenda en ligne des salons de coiffure et des instituts de beauté. Un lien à mettre sur Instagram, un rappel WhatsApp en un geste.", 'دورك هو أجندة الحجز عبر الإنترنت لصالونات الحلاقة والتجميل. رابط واحد تضعه على إنستغرام، وتذكير واتساب بضغطة واحدة.'],
  'ld.cta': ['Créer mon agenda', 'أنشئ أجندتك'],
  'ld.note': ['Gratuit pendant le lancement. Sans carte bancaire.', 'مجاني خلال فترة الإطلاق. بدون بطاقة بنكية.'],
  'ld.ticket.label': ['Votre tour', 'دورك'],
  'ld.ticket.service': ['Coupe + barbe', 'قص + لحية'],
  'ld.ticket.with': ['Sami', 'سامي'],
  'ld.ticket.salon': ['Salon exemple, Tunis', 'صالون مثال، تونس'],
  'ld.how.title': ['Comment ça marche', 'كيف يعمل'],
  'ld.how.1.t': ['Créez votre salon', 'أنشئ صالونك'],
  'ld.how.1.p': ['Choisissez vos horaires. Les services de votre métier sont déjà prêts : il ne reste qu\'à mettre vos prix.', 'اختر أوقات العمل. خدمات مهنتك جاهزة: يبقى فقط أن تضع أسعارك.'],
  'ld.how.2.t': ['Partagez votre lien', 'شارك رابطك'],
  'ld.how.2.p': ['Dans votre bio Instagram, votre statut WhatsApp, ou sur une affiche avec code QR à coller en salon.', 'في سيرتك على إنستغرام، أو حالة واتساب، أو على ملصق برمز QR تعلّقه في الصالون.'],
  'ld.how.3.t': ['Vos clients réservent', 'حرفاؤك يحجزون'],
  'ld.how.3.p': ['Ils voient les créneaux libres, de jour comme de nuit. Le rendez-vous arrive dans votre agenda.', 'يرون الأوقات المتاحة ليلا ونهارا. ويصل الموعد إلى أجندتك.'],
  'ld.how.4.t': ['Rappelez en un geste', 'ذكّر بضغطة واحدة'],
  'ld.how.4.p': ['Chaque soir, un bouton ouvre WhatsApp avec le rappel déjà écrit. Vous appuyez sur envoyer.', 'كل مساء، زر يفتح واتساب والتذكير مكتوب مسبقا. تضغط على إرسال فقط.'],
  'ld.why.title': ["Pensé pour les salons d'ici", 'مصمم لصالونات بلادنا'],
  'ld.why.1.t': ['En arabe et en français', 'بالعربية والفرنسية'],
  'ld.why.1.p': ['Vos clients choisissent leur langue. Vos messages WhatsApp aussi.', 'يختار حرفاؤك لغتهم. ورسائل واتساب أيضا.'],
  'ld.why.2.t': ['Aucune application pour vos clients', 'لا تطبيق لحرفائك'],
  'ld.why.2.p': ['Un simple lien. Ils réservent depuis leur téléphone avec leur nom et leur numéro.', 'رابط بسيط. يحجزون من هواتفهم باسمهم ورقمهم.'],
  'ld.why.3.t': ['Les numéros de chez nous', 'أرقام هواتفنا'],
  'ld.why.3.p': ['Numéros tunisiens à 8 chiffres, algériens et marocains aussi.', 'أرقام تونسية من 8 أرقام، وجزائرية ومغربية أيضا.'],
  'ld.why.4.t': ['Jamais de double réservation', 'لا حجز مزدوج'],
  'ld.why.4.p': ['Un créneau pris disparaît pour tout le monde. Chaque coiffeur a son propre agenda.', 'الموعد المأخوذ يختفي للجميع. ولكل حلاق أجندته الخاصة.'],
  'ld.price.title': ['Gratuit pendant le lancement', 'مجاني خلال فترة الإطلاق'],
  'ld.price.p': ['Créez votre agenda maintenant. Les tarifs seront annoncés avant tout paiement : rien ne sera facturé sans votre accord.', 'أنشئ أجندتك الآن. سنعلن الأسعار قبل أي دفع، ولن يُخصم منك شيء دون موافقتك.'],
  'ld.faq.title': ['Questions fréquentes', 'أسئلة شائعة'],
  'ld.faq.1.q': ['Mes clients doivent-ils créer un compte ?', 'هل يحتاج حرفائي إلى إنشاء حساب؟'],
  'ld.faq.1.a': ['Non. Leur nom et leur numéro de téléphone suffisent.', 'لا. يكفي الاسم ورقم الهاتف.'],
  'ld.faq.2.q': ['Les rappels partent-ils tout seuls ?', 'هل تُرسل التذكيرات تلقائيا؟'],
  'ld.faq.2.a': ['Pas encore. Un bouton ouvre WhatsApp avec le message déjà écrit, et vous l\'envoyez en un appui.', 'ليس بعد. زر يفتح واتساب والرسالة مكتوبة مسبقا، وترسلها بضغطة واحدة.'],
  'ld.faq.3.q': ['Que se passe-t-il si un client annule ?', 'ماذا لو ألغى الحريف موعده؟'],
  'ld.faq.3.a': ['Il annule depuis son billet de réservation. Le créneau redevient libre aussitôt.', 'يلغيه من تذكرة الحجز الخاصة به. ويصبح الوقت متاحا فورا.'],
  'ld.foot.privacy': ['Confidentialité', 'الخصوصية'],
  'ld.foot.login': ['Espace salon', 'فضاء الصالون'],

  // ---- auth ----
  'auth.login.title': ['Connexion', 'تسجيل الدخول'],
  'auth.login.lead': ['Retrouvez votre agenda.', 'ادخل إلى أجندتك.'],
  'auth.signup.title': ['Créez votre agenda', 'أنشئ أجندتك'],
  'auth.signup.lead': ['Deux minutes, sans carte bancaire. Les services de votre métier sont préremplis.', 'دقيقتان، بدون بطاقة بنكية. خدمات مهنتك معبّأة مسبقا.'],
  'auth.email': ['Adresse e-mail', 'البريد الإلكتروني'],
  'auth.password': ['Mot de passe', 'كلمة السر'],
  'auth.password.hint': ['8 caractères minimum', '8 أحرف على الأقل'],
  'auth.salon': ['Nom du salon', 'اسم الصالون'],
  'auth.kind': ['Votre métier', 'مهنتك'],
  'auth.kind.barber': ['Barbier, coiffeur homme', 'حلاقة رجالية'],
  'auth.kind.women': ['Coiffure femme', 'تصفيف شعر نساء'],
  'auth.kind.beauty': ['Institut de beauté', 'مركز تجميل'],
  'auth.country': ['Pays', 'البلد'],
  'auth.city': ['Ville', 'المدينة'],
  'auth.phone': ['Téléphone du salon (WhatsApp)', 'هاتف الصالون (واتساب)'],
  'auth.login.btn': ['Se connecter', 'دخول'],
  'auth.signup.btn': ['Créer mon agenda', 'إنشاء أجندتي'],
  'auth.to.signup': ['Pas encore de compte ?', 'ليس لديك حساب؟'],
  'auth.to.signup.link': ['Créer mon agenda', 'أنشئ أجندتك'],
  'auth.to.login': ['Déjà un compte ?', 'لديك حساب؟'],
  'auth.to.login.link': ['Se connecter', 'تسجيل الدخول'],
  'country.TN': ['Tunisie', 'تونس'],
  'country.DZ': ['Algérie', 'الجزائر'],
  'country.MA': ['Maroc', 'المغرب'],

  // ---- navigation ----
  'nav.agenda': ['Agenda', 'الأجندة'],
  'nav.reminders': ['Rappels', 'التذكيرات'],
  'nav.clients': ['Clients', 'الحرفاء'],
  'nav.salon': ['Salon', 'الصالون'],
  'nav.share': ['Partager', 'مشاركة'],
  'nav.logout': ['Se déconnecter', 'تسجيل الخروج'],

  // ---- agenda ----
  'agenda.prev': ['Jour précédent', 'اليوم السابق'],
  'agenda.next': ['Jour suivant', 'اليوم التالي'],
  'agenda.pick': ['Choisir une date', 'اختيار تاريخ'],
  'agenda.add': ['Rendez-vous', 'موعد'],
  'agenda.block': ['Bloquer du temps', 'حجب وقت'],
  'agenda.count.zero': ['Aucun rendez-vous', 'لا مواعيد'],
  'agenda.count.one': ['1 rendez-vous', 'موعد واحد'],
  'agenda.count': ['{n} rendez-vous', '{n} مواعيد'],
  'agenda.empty.title': ['Aucun rendez-vous ce jour', 'لا توجد مواعيد في هذا اليوم'],
  'agenda.empty.text': ['Partagez votre lien de réservation pour recevoir vos premiers rendez-vous.', 'شارك رابط الحجز لتتلقى أولى المواعيد.'],
  'agenda.empty.cta': ['Partager mon lien', 'شارك رابطي'],
  'agenda.closed': ['Fermé ce jour', 'مغلق في هذا اليوم'],
  'agenda.blocked': ['Bloqué', 'محجوب'],
  'agenda.whole': ["Toute l'équipe", 'كل الفريق'],

  // ---- booking sheet (owner) ----
  'bk.client': ['Client', 'الحريف'],
  'bk.service': ['Service', 'الخدمة'],
  'bk.with': ['Avec', 'مع'],
  'bk.notes': ['Note', 'ملاحظة'],
  'bk.wa.confirm': ['Confirmer sur WhatsApp', 'تأكيد عبر واتساب'],
  'bk.wa.remind': ['Rappeler sur WhatsApp', 'تذكير عبر واتساب'],
  'bk.mark.done': ['Marquer terminé', 'تم الموعد'],
  'bk.mark.noshow': ['Marquer absent', 'لم يحضر'],
  'bk.mark.cancel': ['Annuler le rendez-vous', 'إلغاء الموعد'],
  'bk.mark.reopen': ['Rétablir le rendez-vous', 'استرجاع الموعد'],
  'bk.cancel.confirm': ['Annuler ce rendez-vous ? Le créneau redeviendra libre.', 'إلغاء هذا الموعد؟ سيصبح الوقت متاحا من جديد.'],
  'bk.source.online': ['Réservé en ligne', 'حجز عبر الإنترنت'],
  'bk.source.owner': ['Ajouté par vous', 'أضفته أنت'],
  'bk.reminded': ['Rappel envoyé', 'تم التذكير'],
  'bk.noshows': ['{n} absence(s) passée(s)', 'غاب {n} مرة سابقا'],
  'bk.updated': ['Rendez-vous mis à jour', 'تم تحديث الموعد'],

  // ---- new booking / block ----
  'new.title': ['Nouveau rendez-vous', 'موعد جديد'],
  'new.service': ['Service', 'الخدمة'],
  'new.staff': ['Avec', 'مع'],
  'new.any': ['Peu importe', 'لا يهم'],
  'new.date': ['Date', 'التاريخ'],
  'new.time': ['Heure', 'الوقت'],
  'new.noslots': ['Aucun créneau libre ce jour. Essayez une autre date.', 'لا توجد أوقات متاحة في هذا اليوم. جرّب تاريخا آخر.'],
  'new.name': ['Nom du client', 'اسم الحريف'],
  'new.phone': ['Téléphone du client', 'هاتف الحريف'],
  'new.submit': ['Ajouter le rendez-vous', 'إضافة الموعد'],
  'new.done': ['Rendez-vous ajouté', 'تمت إضافة الموعد'],
  'new.send': ['Envoyer la confirmation sur WhatsApp', 'إرسال التأكيد عبر واتساب'],
  'blk.title': ['Bloquer du temps', 'حجب وقت'],
  'blk.date': ['Date', 'التاريخ'],
  'blk.from': ['De', 'من'],
  'blk.to': ['À', 'إلى'],
  'blk.who': ['Pour', 'لـ'],
  'blk.reason': ['Motif (facultatif)', 'السبب (اختياري)'],
  'blk.submit': ['Bloquer ce créneau', 'حجب هذا الوقت'],
  'blk.added': ['Temps bloqué', 'تم حجب الوقت'],
  'blk.remove': ['Débloquer', 'إلغاء الحجب'],
  'blk.removed': ['Créneau débloqué', 'تم إلغاء الحجب'],

  // ---- reminders ----
  'rem.title': ['Rappels WhatsApp', 'تذكيرات واتساب'],
  'rem.lead': ["Un appui ouvre WhatsApp avec le message déjà écrit. Il ne reste qu'à l'envoyer.", 'ضغطة واحدة تفتح واتساب والرسالة جاهزة. عليك فقط إرسالها.'],
  'rem.todo': ['{n} à rappeler', '{n} للتذكير'],
  'rem.alldone': ['Tous les rappels sont envoyés', 'أُرسلت كل التذكيرات'],
  'rem.send': ['Rappeler', 'تذكير'],
  'rem.resend': ['Renvoyer', 'إعادة الإرسال'],
  'rem.empty.today': ["Aucun rendez-vous aujourd'hui.", 'لا مواعيد اليوم.'],
  'rem.empty.tomorrow': ['Aucun rendez-vous demain.', 'لا مواعيد غدا.'],

  // ---- clients ----
  'cli.title': ['Clients', 'الحرفاء'],
  'cli.search': ['Chercher un nom ou un numéro', 'ابحث عن اسم أو رقم'],
  'cli.visits': ['{n} rendez-vous', '{n} مواعيد'],
  'cli.noshow': ['{n} absence(s)', '{n} غياب'],
  'cli.empty.title': ['Pas encore de clients', 'لا يوجد حرفاء بعد'],
  'cli.empty.text': ['Vos clients apparaissent ici dès leur première réservation.', 'يظهر الحرفاء هنا منذ أول حجز.'],
  'cli.none': ['Aucun résultat', 'لا توجد نتائج'],

  // ---- salon settings ----
  'sal.services': ['Services', 'الخدمات'],
  'sal.team': ['Équipe', 'الفريق'],
  'sal.hours': ['Horaires', 'الأوقات'],
  'sal.info': ['Infos', 'المعلومات'],
  'sal.msgs': ['Messages', 'الرسائل'],
  'srv.add': ['Ajouter un service', 'إضافة خدمة'],
  'srv.edit': ['Modifier le service', 'تعديل الخدمة'],
  'srv.name': ['Nom du service', 'اسم الخدمة'],
  'srv.duration': ['Durée', 'المدة'],
  'srv.price': ['Prix en dinars (facultatif)', 'السعر بالدينار (اختياري)'],
  'srv.noprice': ['Ajoutez le prix', 'أضف السعر'],
  'srv.delete.confirm': ['Supprimer ce service ? Les rendez-vous passés sont conservés.', 'حذف هذه الخدمة؟ المواعيد السابقة تبقى محفوظة.'],
  'srv.hint': ['Ces services sont des exemples. Changez les noms, les durées et ajoutez vos prix.', 'هذه الخدمات أمثلة. غيّر الأسماء والمدد وأضف أسعارك.'],
  'stf.add': ['Ajouter une personne', 'إضافة شخص'],
  'stf.edit': ['Modifier la personne', 'تعديل الشخص'],
  'stf.name': ['Prénom', 'الاسم'],
  'stf.delete.confirm': ['Retirer cette personne ? Ses rendez-vous passés sont conservés.', 'إزالة هذا الشخص؟ مواعيده السابقة تبقى محفوظة.'],
  'stf.hint': ["Chaque personne a son agenda. Le client choisit, ou laisse Dourek répartir.", 'لكل شخص أجندته. يختار الحريف، أو يترك دورك يوزّع.'],
  'hrs.open': ['Ouvert', 'مفتوح'],
  'hrs.closed': ['Fermé', 'مغلق'],
  'hrs.break.add': ['Ajouter une pause', 'إضافة استراحة'],
  'hrs.break.remove': ['Retirer la pause', 'إزالة الاستراحة'],
  'hrs.break': ['Pause', 'استراحة'],
  'hrs.save': ['Enregistrer les horaires', 'حفظ الأوقات'],
  'inf.delete': ['Supprimer mon compte', 'حذف حسابي'],
  'inf.delete.title': ['Supprimer définitivement le compte ?', 'حذف الحساب نهائيا؟'],
  'inf.delete.text': ['Le salon, les services, les horaires et tous les rendez-vous seront effacés. Cette action ne peut pas être annulée.', 'سيتم مسح الصالون والخدمات والأوقات وكل المواعيد. لا يمكن التراجع عن هذا الإجراء.'],
  'inf.delete.confirm': ['Supprimer définitivement', 'حذف نهائيا'],
  'inf.name': ['Nom du salon', 'اسم الصالون'],
  'inf.phone': ['Téléphone (WhatsApp)', 'الهاتف (واتساب)'],
  'inf.city': ['Ville', 'المدينة'],
  'inf.address': ['Adresse', 'العنوان'],
  'inf.slug': ['Adresse de votre page de réservation', 'عنوان صفحة الحجز'],
  'inf.lang': ['Langue de la page client et des messages', 'لغة صفحة الحرفاء والرسائل'],
  'inf.notice': ['Délai minimum avant un rendez-vous', 'أقل مدة قبل الموعد'],
  'inf.horizon': ["Réservation possible jusqu'à", 'الحجز ممكن حتى'],
  'inf.step': ['Un créneau toutes les', 'موعد كل'],
  'inf.notice.0': ['Aucun délai', 'بدون مدة'],
  'inf.notice.30': ['30 minutes', '30 دقيقة'],
  'inf.notice.60': ['1 heure', 'ساعة'],
  'inf.notice.120': ['2 heures', 'ساعتان'],
  'inf.notice.240': ['4 heures', '4 ساعات'],
  'inf.notice.1440': ['1 jour', 'يوم'],
  'inf.days': ['{n} jours', '{n} يوما'],
  'inf.minutes': ['{n} minutes', '{n} دقيقة'],
  'msg.confirm': ['Message de confirmation', 'رسالة التأكيد'],
  'msg.remind': ['Message de rappel', 'رسالة التذكير'],
  'msg.vars': ['Mots à insérer : {client} {salon} {service} {date} {time} {link}', 'كلمات يمكن إدراجها: {client} {salon} {service} {date} {time} {link}'],
  'msg.reset': ['Revenir au message par défaut', 'العودة إلى الرسالة الافتراضية'],
  'wa.confirm.default': [
    'Bonjour {client}, votre rendez-vous chez {salon} est confirmé : {service}, {date} à {time}. Pour le voir ou l\'annuler : {link}',
    'مرحبا {client}، تأكيد موعدك في {salon}: {service}، {date} على الساعة {time}. للتفاصيل أو الإلغاء: {link}',
  ],
  'wa.remind.default': [
    'Bonjour {client}, petit rappel : votre rendez-vous chez {salon} est prévu le {date} à {time} ({service}). Pour l\'annuler : {link}. À bientôt !',
    'مرحبا {client}، تذكير بموعدك في {salon} يوم {date} على الساعة {time} ({service}). للإلغاء: {link}. نستناك!',
  ],

  // ---- share ----
  'shr.title': ['Votre page de réservation', 'صفحة الحجز الخاصة بك'],
  'shr.lead': ['Vos clients choisissent un créneau libre sans vous appeler. Mettez ce lien là où ils vous trouvent.', 'يختار حرفاؤك وقتا متاحا دون الاتصال بك. ضع هذا الرابط حيث يجدونك.'],
  'shr.copy': ['Copier le lien', 'نسخ الرابط'],
  'shr.wa': ['Partager sur WhatsApp', 'مشاركة عبر واتساب'],
  'shr.open': ['Voir la page', 'عرض الصفحة'],
  'shr.print': ["Imprimer l'affiche", 'طباعة الملصق'],
  'shr.qr.title': ['Code QR pour votre salon', 'رمز QR لصالونك'],
  'shr.qr.text': ["Imprimez l'affiche et collez-la près du miroir ou de la caisse. Vos clients scannent et réservent leur prochain rendez-vous.", 'اطبع الملصق وعلّقه قرب المرآة أو الصندوق. يمسح الحرفاء الرمز ويحجزون موعدهم القادم.'],
  'shr.wa.text': ['Réservez chez {salon} en ligne : {url}', 'احجز في {salon} عبر الإنترنت: {url}'],
  'poster.title': ['Réservez en ligne', 'احجز عبر الإنترنت'],
  'poster.sub': ['Scannez le code avec votre téléphone', 'امسح الرمز بهاتفك'],

  // ---- public booking page ----
  'bp.service': ['Choisissez un service', 'اختر الخدمة'],
  'bp.staff': ['Avec qui ?', 'مع من؟'],
  'bp.any': ['Peu importe', 'لا يهم'],
  'bp.date': ['Choisissez un jour', 'اختر اليوم'],
  'bp.time': ['Choisissez une heure', 'اختر الوقت'],
  'bp.you': ['Vos coordonnées', 'بياناتك'],
  'bp.name': ['Votre nom', 'اسمك'],
  'bp.phone': ['Votre téléphone', 'هاتفك'],
  'bp.phone.hint': ['Le salon vous écrit ici si le rendez-vous doit changer.', 'يراسلك الصالون على هذا الرقم إذا تغيّر الموعد.'],
  'bp.notes': ['Un mot pour le salon (facultatif)', 'كلمة للصالون (اختياري)'],
  'bp.submit': ['Confirmer le rendez-vous', 'تأكيد الموعد'],
  'bp.noday': ['Aucun jour libre pour le moment. Appelez le salon.', 'لا توجد أيام متاحة حاليا. اتصل بالصالون.'],
  'bp.noslot': ['Plus de créneau libre ce jour. Choisissez un autre jour.', 'لا توجد أوقات متاحة في هذا اليوم. اختر يوما آخر.'],
  'bp.free': ['Complet', 'ممتلئ'],
  'tk.title': ['Votre tour', 'دورك'],
  'tk.service': ['Service', 'الخدمة'],
  'tk.with': ['Avec', 'مع'],
  'tk.where': ['Où', 'أين'],
  'tk.price': ['Prix', 'السعر'],
  'tk.ics': ['Ajouter à mon calendrier', 'أضف إلى تقويمي'],
  'tk.map': ["Voir l'itinéraire", 'عرض الاتجاهات'],
  'tk.wa': ['Écrire au salon', 'راسل الصالون'],
  'tk.cancel': ['Annuler ce rendez-vous', 'إلغاء هذا الموعد'],
  'tk.cancel.confirm': ["Annuler ce rendez-vous ? Le créneau sera libéré pour quelqu'un d'autre.", 'إلغاء هذا الموعد؟ سيُتاح الوقت لشخص آخر.'],
  'tk.cancelled': ['Rendez-vous annulé', 'تم إلغاء الموعد'],
  'tk.cancelled.text': ['Le créneau est libéré. Vous pouvez reprendre rendez-vous quand vous voulez.', 'تم تحرير الوقت. يمكنك حجز موعد جديد متى شئت.'],
  'tk.again': ['Reprendre rendez-vous', 'حجز موعد جديد'],
  'tk.keep': ['Gardez cette page : elle permet de retrouver ou d\'annuler votre rendez-vous.', 'احتفظ بهذه الصفحة: تتيح لك إيجاد موعدك أو إلغاءه.'],
  'tk.past': ['Ce rendez-vous est passé.', 'هذا الموعد مضى.'],
  'tk.booked': ['Rendez-vous confirmé', 'تم تأكيد الموعد'],
  'tk.wa.text': ["Bonjour, j'ai rendez-vous le {date} à {time} ({service}).", 'مرحبا، لدي موعد يوم {date} على الساعة {time} ({service}).'],
};

export const KEYS = Object.keys(D);
const IDX = { fr: 0, ar: 1 };

export function getLang() {
  try {
    const saved = localStorage.getItem('dk_lang');
    if (saved === 'fr' || saved === 'ar') return saved;
  } catch { /* storage can be blocked */ }
  return typeof navigator !== 'undefined' && /^ar/i.test(navigator.language || '') ? 'ar' : 'fr';
}

let current = getLang();

export function setLang(lang, persist = true) {
  current = lang === 'ar' ? 'ar' : 'fr';
  if (persist) {
    try { localStorage.setItem('dk_lang', current); } catch { /* ignore */ }
  }
  applyLang();
}

export function hasSavedLang() {
  try {
    return localStorage.getItem('dk_lang') !== null;
  } catch {
    return false;
  }
}

export function applyLang() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = current;
  document.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr';
}

export const lang = () => current;
export const isRtl = () => current === 'ar';

/** Translate in an explicit language (used for WhatsApp messages in the salon's language). */
export function tIn(l, key, vars) {
  const pair = D[key];
  let s = pair ? pair[IDX[l] ?? 0] : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  return s;
}

export const t = (key, vars) => tIn(current, key, vars);
