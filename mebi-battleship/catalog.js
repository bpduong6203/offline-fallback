export const tiers = ['Mặc định', 'Thường', 'Không phổ biến', 'Hiếm', 'Sử thi', 'Huyền thoại', 'Thần thoại'];
export const colors = ['#326481', '#778699', '#168566', '#247bbe', '#8f50d1', '#dd8313', '#e23663'];
export const gearDefault = () => [0, 0, 0, 0, 0, 0];
export const catalog = [
  ['Hải đội Mebi', 'Tuần duyên', 'Rạn san hô', 'Hải quân Bắc Cực', 'Bóng đêm', 'Kim long', 'Tinh vân'],
  ['Sóng biển', 'Bọt sóng', 'Vệt ngọc', 'Băng vỡ', 'Sấm tím', 'Hỏa long', 'Siêu tân tinh'],
].flatMap((names, effect) =>
  names.map((name, tier) => ({
    name,
    tier,
    effect,
    sku: (effect ? 'fx' : 'skin') + tier,
    version: 1,
    sale: true,
    price: (effect ? [0, 150, 300, 600, 1200, 2500, 5000] : [0, 300, 600, 1200, 2500, 5000, 10000])[tier],
  })),
);
