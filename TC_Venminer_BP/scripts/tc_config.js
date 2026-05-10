import { world } from "@minecraft/server";
import subpackConfig from "./tc_sub_config.js";

// MAX_VEIN_SIZESố lượng khối tối đa có thể phá hủy trong một lần đào (Ví dụ: 150 khối).
// MAX_DISTANCE	Khoảng cách tối đa từ khối gốc mà hệ thống có thể tìm kiếm khối tiếp theo.
// SPREAD_SPEED	Tốc độ lan tỏa của việc phá khối (tính bằng ticks hoặc số khối xử lý mỗi lượt).
// BREAK_DELAY	Độ trễ giữa các lần phá khối. Nếu chỉ số này thấp (dưới 10), nó sẽ ảnh hưởng đến tính toán độ đói.
// MAGNET_TO_ORIGIN	Nếu là true, vật phẩm rơi ra sẽ tự động hút về vị trí khối đầu tiên bị phá.
// EXHAUSTION_PER_BLOCK	Mức độ tiêu hao thanh thức ăn (độ đói) cho mỗi khối bị phá hủy (Mặc định 0.01).
// MIN_HUNGER_VALUE	Cấp độ đói tối thiểu cần thiết để kích hoạt tính năng đào nhanh (Mặc định là 4).
// DEBUG_MODE	Chế độ gỡ lỗi dành cho nhà phát triển để kiểm tra lỗi trong console.
// Cấu hình mặc định (Hard-coded)
export const TC_CONFIG = {
  AUTHOR: "ToanCao",
  VERSION: "2.1.0",
  PROJECTS: "curseforge.com/members/toancao/projects",
  DEBUG_MODE: false,
  HIGHLIGHT_ENTITY: "tcven:tc_selected_block",
  SUBPACK_ID: "default_v1",

  // --- Gameplay ---
  MAX_DISTANCE: 10,
  MAX_VEIN_SIZE: 100,
  SPREAD_SPEED: 100,
  BREAK_DELAY: 5,
  MAGNET_TO_ORIGIN: true,
  DISABLED_MODES: [],
  DISABLED_PASSIVES: [],
  DURABILITY_PROTECTION: false,
  MIN_DURABILITY: 5,
  // --- Yêu cầu ---
  EXHAUSTION_PER_BLOCK: 0.05,
  MIN_HUNGER_VALUE: 4,
  DISABLED_PARTICLES: [],
  COLORS: {
    STANDARD: [1, 1, 1],
    WARNING: [1, 0, 0],
    ADMIN: [0, 1, 0],
  },
  UNLOCK_MODE: false,
};

/**
 * Lưu cấu hình chung và ghi nhớ SUBPACK_ID hiện tại
 */
export function TC_SaveGlobalConfig(newSettings = TC_CONFIG) {
  TC_CONFIG.MAX_DISTANCE = 10;
  const toSave = {
    ...newSettings,
    LAST_SUBPACK_ID: newSettings.SUBPACK_ID,
  };
  Object.assign(TC_CONFIG, newSettings);
  world.setDynamicProperty("tc_global_config_v2", JSON.stringify(toSave));
}

export async function TC_InitializeConfig() {
  let savedData = {};
  try {
    const raw = world.getDynamicProperty("tc_global_config_v2");
    if (raw) savedData = JSON.parse(raw);
  } catch { }

  const isSubpackChanged =
    subpackConfig &&
    subpackConfig.SUBPACK_ID &&
    subpackConfig.SUBPACK_ID !== savedData.LAST_SUBPACK_ID;

  if (isSubpackChanged) {
    Object.assign(TC_CONFIG, subpackConfig);
    TC_SaveGlobalConfig(TC_CONFIG);
  } else if (Object.keys(savedData).length > 0) {
    Object.assign(TC_CONFIG, savedData);
  } else {
    Object.assign(TC_CONFIG, subpackConfig || {});
  }
  TC_CONFIG.MAX_DISTANCE = 10;
  if (TC_CONFIG.DEBUG_MODE) {
  }
}
/**
 * Lưu cài đặt riêng cho từng người chơi
 */
export function TC_SaveSettings(player, settings) {
  if (!player?.isValid || !settings) return;
  try {
    player.setDynamicProperty("tc_vein_data", JSON.stringify(settings));
  } catch (e) { }
}
