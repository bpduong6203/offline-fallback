export const zones = ['Hồ Sen', 'Suối Trúc', 'Rừng Đước', 'Vịnh San Hô', 'Biển Giông', 'Vực Ánh Trăng'];
export const ranks = ['Thường', 'Khá hiếm', 'Hiếm', 'Sử thi', 'Huyền thoại'];
export const requiredLevel = [1, 2, 4, 7, 10];
export const config = {
  version: 5,
  starter: 50,
  flight: 600,
  cooldown: 1500,
  wait: 7000,
  jitter: 3500,
  step: 50,
  lease: 2500,
  pause: 15000,
  seat: 60000,
  vote: 20000,
  challenge: 300000,
  heartbeat: 500,
  rewards: [8, 16, 32, 64, 160],
  reaction: [2400, 2100, 1900, 1700, 1500],
};
// Independent of species, rank and bait. Chance is in thousandths.
export const shines = [
  { name: 'Thường', chance: 815, multiplier: 1 },
  { name: 'Xanh lá', chance: 100, multiplier: 2, color: '#20ce74' },
  { name: 'Xanh dương', chance: 50, multiplier: 3, color: '#258aff' },
  { name: 'Tím', chance: 20, multiplier: 4, color: '#b45cff' },
  { name: 'Vàng', chance: 10, multiplier: 5, color: '#ffbf18' },
  { name: '7 màu', chance: 4, multiplier: 8, color: '#ff72ab' },
  { name: 'Ám quang', chance: 1, multiplier: 12, color: '#411664' },
];
export const baits = [
  ['Mồi Cơm', 1, [60, 25, 10, 4, 1]],
  ['Trùn Quế', 2, [39, 34, 18, 7, 2]],
  ['Tôm Tươi', 3, [22, 32, 29, 13, 4]],
  ['Mực Phát Sáng', 5, [10, 20, 35, 25, 10]],
].map(([name, price, odds]) => ({ name, price, odds }));

export const maxRank = (level) => requiredLevel.findLastIndex((min) => level >= min);
// Keep the bait's relative weights among unlocked ranks.
export function rankOdds(bait, level) {
  const weights = baits[bait].odds.slice(0, maxRank(level) + 1);
  const total = weights.reduce((sum, n) => sum + n, 0);
  return weights.map((n) => (100 * n) / total);
}
export const rods = [0, 50, 100, 200, 350, 550, 800, 1100, 1500, 2000].map((price, i) => ({
  level: i + 1,
  price,
  height: (240 + 15 * i) / 1000,
  extra: i * 50,
}));
// One bonus per rarity, in thousandths, capped at one percentage point.
const shineBonuses = [0, 1, 2, 4, 6, 8, 10];
export const baseShine = shines.slice(1).reduce((sum, s) => sum + s.chance, 0);
export const skins = [
  ['Tre Mộc', 0, '#bc803b', 'Mặc định'],
  ['Nắng Hạ', 150, '#ff9224'],
  ['Lá Non', 150, '#65b638'],
  ['Thủy Thủ', 350, '#2161a2'],
  ['Kẹo Dâu', 350, '#ff72a4'],
  ['Băng Lam', 750, '#72e7ff'],
  ['Đèn Hoa', 750, '#ef4159'],
  ['Hồ Ly', 1500, '#28ffd2'],
  ['Lôi Vũ', 1500, '#bb78ff'],
  ['Kim Long', 3000, '#ffcc32'],
  ['Phượng Hỏa', 3000, '#ff561b'],
  ['Dải Ngân Hà', 6000, '#8a69ff', 'Thần thoại'],
  ['Hải Thần', 6000, '#00ddfa', 'Thần thoại'],
].map(([name, price, color, rarity], i) => ({
  name,
  price,
  color,
  rarity: rarity || ranks[Math.floor((i - 1) / 2)],
  shineBonus: shineBonuses[Math.ceil(i / 2)],
}));
// Preserve the relative rarity of the six variants. Integer weights keep
// the client percentages and the server's single random draw in sync.
export const shinePool = 1000 * baseShine;
export const shineWeights = skins.map(({ shineBonus }) =>
  shines.map(({ chance }, i) => i ? chance * (baseShine + shineBonus) : (chance - shineBonus) * baseShine),
);
export const fish = [
  ['F01', 0, 'Rô đồng', 0, 50, 350],
  ['F02', 0, 'Diếc bạc', 0, 80, 450],
  ['F03', 0, 'Sặc bướm', 0, 20, 90],
  ['F04', 0, 'Chép đỏ', 1, 450, 2800],
  ['F05', 0, 'Trê vàng', 1, 500, 3200],
  ['F06', 0, 'Lóc bông', 2, 900, 6500],
  ['F07', 0, 'Koi gấm', 3, 1500, 8000],
  ['F08', 0, 'Long ngư sen ngọc', 4, 3000, 15000],
  ['F09', 1, 'Cá suối sọc', 0, 25, 150],
  ['F10', 1, 'Cá lòng tong', 0, 10, 60],
  ['F11', 1, 'Cá bống đá', 0, 30, 180],
  ['F12', 1, 'Cá chày', 1, 200, 1200],
  ['F13', 1, 'Cá niên', 1, 150, 900],
  ['F14', 1, 'Cá hồi vân', 2, 600, 4000],
  ['F15', 1, 'Cá tầm bạc', 3, 2000, 12000],
  ['F16', 1, 'Cá chép vượt thác', 4, 2500, 14000],
  ['F17', 2, 'Cá kèo', 0, 20, 100],
  ['F18', 2, 'Cá đối', 0, 120, 750],
  ['F19', 2, 'Cá thòi lòi', 0, 30, 220],
  ['F20', 2, 'Cá nâu', 1, 100, 650],
  ['F21', 2, 'Cá dìa', 1, 250, 1300],
  ['F22', 2, 'Cá chẽm', 2, 800, 6500],
  ['F23', 2, 'Cá mang rổ hoàng gia', 3, 250, 900],
  ['F24', 2, 'Cá sấu hỏa tiễn rêu phong', 4, 3500, 18000],
  ['F25', 3, 'Cá hề', 0, 15, 100],
  ['F26', 3, 'Cá thia xanh', 0, 20, 130],
  ['F27', 3, 'Cá bướm sọc', 0, 60, 280],
  ['F28', 3, 'Cá mó', 1, 350, 1900],
  ['F29', 3, 'Cá đuôi gai lam', 1, 150, 700],
  ['F30', 3, 'Cá mú sao', 2, 900, 7000],
  ['F31', 3, 'Cá mao tiên đỏ', 3, 350, 1500],
  ['F32', 3, 'Cá đuối cầu vồng', 4, 4000, 25000],
  ['F33', 4, 'Cá cơm', 0, 10, 45],
  ['F34', 4, 'Cá trích', 0, 80, 330],
  ['F35', 4, 'Cá nục', 0, 100, 600],
  ['F36', 4, 'Cá chuồn', 1, 180, 800],
  ['F37', 4, 'Cá thu', 1, 800, 5000],
  ['F38', 4, 'Cá ngừ vây vàng', 2, 5000, 40000],
  ['F39', 4, 'Cá kiếm', 3, 15000, 80000],
  ['F40', 4, 'Cá buồm lôi điện', 4, 20000, 110000],
  ['F41', 5, 'Cá đèn lồng', 0, 25, 170],
  ['F42', 5, 'Cá rìu bạc', 0, 20, 140],
  ['F43', 5, 'Cá mắt kính', 0, 80, 350],
  ['F44', 5, 'Cá chình dải lụa', 1, 400, 1800],
  ['F45', 5, 'Cá nóc sao', 1, 300, 1600],
  ['F46', 5, 'Cá cần câu biển sâu', 2, 650, 3800],
  ['F47', 5, 'Cá mái chèo ánh bạc', 3, 6000, 35000],
  ['F48', 5, 'Hải long nguyệt thực', 4, 25000, 150000],
  ['F49', 0, 'Cá mè trắng', 0, 300, 4500],
  ['F50', 0, 'Cá bảy màu', 0, 2, 12],
  ['F51', 0, 'Cá trắm cỏ', 1, 700, 5500],
  ['F52', 0, 'Cá tai tượng', 2, 650, 4900],
  ['F53', 0, 'Cá thác lác cườm', 2, 350, 3600],
  ['F54', 0, 'Cá vàng đuôi voan', 3, 80, 800],
  ['F55', 0, 'Bạch ngư liên hoa', 4, 2400, 12500],
  ['F56', 1, 'Cá mương', 0, 20, 140],
  ['F57', 1, 'Cá chạch suối', 0, 30, 230],
  ['F58', 1, 'Cá quất', 1, 300, 2100],
  ['F59', 1, 'Cá lăng đuôi đỏ', 2, 800, 7600],
  ['F60', 1, 'Cá anh vũ', 2, 300, 2600],
  ['F61', 1, 'Cá bỗng ngọc bích', 3, 1400, 8500],
  ['F62', 1, 'Thủy long trúc ảnh', 4, 3200, 16000],
  ['F63', 2, 'Cá bống dừa', 0, 15, 120],
  ['F64', 2, 'Cá sơn', 0, 25, 210],
  ['F65', 2, 'Cá ngát', 1, 250, 2600],
  ['F66', 2, 'Cá bống tượng', 2, 400, 3700],
  ['F67', 2, 'Cá hồng bạc', 2, 650, 5300],
  ['F68', 2, 'Cá đao rừng ngập mặn', 3, 2100, 11500],
  ['F69', 2, 'Hắc ngư đại thụ', 4, 5000, 23000],
  ['F70', 3, 'Cá thia vàng', 0, 15, 110],
  ['F71', 3, 'Cá bàng chài', 0, 45, 380],
  ['F72', 3, 'Cá bò Picasso', 1, 150, 900],
  ['F73', 3, 'Cá thiên thần hoàng đế', 2, 250, 1500],
  ['F74', 3, 'Cá ngựa lá', 2, 20, 180],
  ['F75', 3, 'Cá trạng nguyên', 3, 10, 85],
  ['F76', 3, 'Phượng ngư san hô', 4, 900, 7200],
  ['F77', 4, 'Cá bạc má', 0, 90, 490],
  ['F78', 4, 'Cá sòng', 0, 130, 850],
  ['F79', 4, 'Cá nhồng', 1, 600, 4500],
  ['F80', 4, 'Cá cam', 2, 1400, 9200],
  ['F81', 4, 'Cá thu ngàng', 2, 3000, 26000],
  ['F82', 4, 'Cá mập đầu búa', 3, 12000, 65000],
  ['F83', 4, 'Kình ngư bão tố', 4, 30000, 130000],
  ['F84', 5, 'Cá răng nanh', 0, 40, 320],
  ['F85', 5, 'Cá mắt thùng', 0, 60, 410],
  ['F86', 5, 'Cá rồng đen', 1, 150, 1200],
  ['F87', 5, 'Cá chình miệng rộng', 2, 850, 5700],
  ['F88', 5, 'Cá mập ma', 2, 950, 9800],
  ['F89', 5, 'Cá vây tay', 3, 14000, 78000],
  ['F90', 5, 'Tinh long vực thẳm', 4, 32000, 150000],
].map(([id, zone, name, rank, min, max], i) => ({
  id,
  zone,
  name,
  rank,
  min,
  max,
  i,
  reward: config.rewards[rank],
}));
export const species = Object.fromEntries(fish.map((f) => [f.id, f]));
export const exhibit = (book, id) => {
  const { grams, at, shine = 0 } = book[id].showcase ?? book[id];
  return { id, grams, at, shine };
};
export const weight = (g) =>
  g < 1000 ? g + ' g' : (g / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 3 }) + ' kg';
export const total = (p) => p.stock.reduce((sum, x) => sum + x, 0);
export const signals = ['👏', '🎉', '❤️', '👋', '🐟'];
export const fails = {
  lostTrack: 'Cá thoát rồi! Thử nhấp nhẹ để giữ mốc trong khung vàng.',
  early: 'Thu cần sớm. Chờ phao chìm rồi giật nhé!',
  late: 'Cá nhả mồi. Giật ngay khi thấy tín hiệu!',
  broken: 'Đứt dây! Thả nút kéo khi độ căng gần 80.',
  loose: 'Dây chùng, cá tuột mất! Giữ kéo trước khi dây hết căng.',
  timeout: 'Quá 45 giây. Giữ độ căng từ 15 đến 80 để kéo nhanh hơn.',
  lost: 'Mất kết nối quá 15 giây. Kiểm tra mạng trước khi thả lại.',
  cancel: 'Đã hủy trước khi phao chạm nước, giữ nguyên mồi.',
  fault: 'Lượt bị gián đoạn, mồi đã được khôi phục.',
};
