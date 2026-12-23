const INVITES = [
  'Bir yetimin elinden de sen tut',
  'Bir çocuğun yarınına umut ol',
  'Düzenli destek, kalıcı umut'
];
const SLOT_TEXTS = ['Bu yer senin', 'Seni bekliyoruz'];

/** Boş kutucukta yazan davet. */
export const slotText = index => SLOT_TEXTS[index % SLOT_TEXTS.length];

const randomIndex = length => Math.floor(Math.random() * length);

/**
 * Pano sakinken gösterilecek kartı seçer: gerçek bir başvuran ya da boş kutucuklardan birinin daveti.
 * Başvuru sayısı arttıkça isim çıkma olasılığı yükselir, davetler hiç bitmez.
 */
export function pickAmbient(members, slotCount) {
  if (Math.random() < Math.min(0.7, members.length / 20)) return { member: members[randomIndex(members.length)] };
  return { invite: INVITES[randomIndex(INVITES.length)], slot: randomIndex(slotCount) };
}
