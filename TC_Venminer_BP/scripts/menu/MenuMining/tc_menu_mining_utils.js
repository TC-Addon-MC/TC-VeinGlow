import { TC_MODE_ORDER, TC_UNLOCK_REQUIREMENTS } from "../../tc_registry.js";
import { TC_CONFIG } from "../../tc_config.js";

export const cleanName = (id) => {
  if (!id) return "Unknown";
  const name = id.includes(":") ? id.split(":")[1] : id;

  return name
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */
export function TC_GetAvailableModes(stats) {
  return TC_MODE_ORDER.filter((modeId) => {
    // 1. Kiểm tra Admin
    if (TC_CONFIG.DISABLED_MODES && TC_CONFIG.DISABLED_MODES.includes(modeId)) return false;
    if (modeId === "disabled") return true;

    // 2. LOGIC MỚI: Kiểm tra cấp độ (Unlock Mode)
    if (TC_CONFIG.UNLOCK_MODE === true) {
      const requiredBlocks = TC_UNLOCK_REQUIREMENTS[modeId] || 0;
      const total = stats.totalMined || 0;
      // Nếu số block đã đào nhỏ hơn yêu cầu -> Loại khỏi danh sách khả dụng
      if (total < requiredBlocks) return false;
    }

    // 3. Kiểm tra cài đặt cá nhân (Người chơi tự tắt)
    return stats[`enable_${modeId}`] !== false;
  });
}