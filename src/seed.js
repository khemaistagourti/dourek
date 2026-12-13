// Starter content created at signup so a new salon never lands on an empty screen.
// Prices are left empty on purpose: the owner knows their prices, we do not.

export const STARTER_SERVICES = {
  barber: {
    fr: [['Coupe homme', 30], ['Barbe', 15], ['Coupe + barbe', 45], ['Coupe enfant', 20]],
    ar: [['قص شعر رجالي', 30], ['حلاقة اللحية', 15], ['قص + لحية', 45], ['قص أطفال', 20]],
  },
  women: {
    fr: [['Brushing', 45], ['Coupe femme', 45], ['Coloration', 90], ['Mèches', 120], ['Soin cheveux', 45]],
    ar: [['بروشينغ', 45], ['قص نساء', 45], ['صبغة', 90], ['خصل', 120], ['عناية بالشعر', 45]],
  },
  beauty: {
    fr: [['Manucure', 45], ['Pédicure', 60], ['Épilation', 30], ['Soin du visage', 60], ['Maquillage', 45]],
    ar: [['مانيكير', 45], ['بيديكير', 60], ['إزالة الشعر', 30], ['عناية بالوجه', 60], ['ماكياج', 45]],
  },
};

export const DEFAULT_STAFF_NAME = { fr: 'Moi', ar: 'أنا' };

// Monday to Saturday 09:00-19:00, closed on Sunday (weekday 0).
export const DEFAULT_HOURS = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  open: weekday === 0 ? null : 9 * 60,
  close: weekday === 0 ? null : 19 * 60,
  break_start: null,
  break_end: null,
}));
