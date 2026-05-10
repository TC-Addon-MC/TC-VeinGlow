import { TC_DEFAULT_SETTINGS, TC_PRIORITY_LIBRARY } from "./tc_registry.js";
import { TC_CONFIG, TC_SaveSettings } from "./tc_config.js";
import { ItemStack, EquipmentSlot } from "@minecraft/server";
import { TC_GetLang } from "./tc_lang.js";
export const TC_PlayerSettings = new Map();
export const TC_MenuCooldowns = new Map();
/**
 * @copyright  (c) 2026 ToanCao. All rights reserved.
 * @author     ToanCao
 * @link       https://www.curseforge.com/members/toancao/projects
 * @contact    likavn1919@gmail.com
 * @license    Individual License
 */
/**
 * Lấy hoặc khởi tạo cài đặt cho người chơi
 */
export function TC_GetPlayerSettings(player) {
  if (!player.isValid) return TC_DEFAULT_SETTINGS;

  if (!TC_PlayerSettings.has(player.id)) {
    let settings;
    try {
      const savedData = player.getDynamicProperty("tc_vein_data");
      if (savedData) {
        // Nếu đã có dữ liệu, gộp với mặc định để tránh mất biến mới

        settings = { ...TC_DEFAULT_SETTINGS, ...JSON.parse(savedData) };
      } else {
        // NGƯỜI CHƠI MỚI: Khởi tạo sâu để không ảnh hưởng đến mẫu
        settings = JSON.parse(JSON.stringify(TC_DEFAULT_SETTINGS));

        // Tự động kích hoạt các block ưu tiên từ Registry vào Filter
        Object.keys(TC_PRIORITY_LIBRARY).forEach((toolKey) => {
          TC_PRIORITY_LIBRARY[toolKey].forEach((blockId) => {
            if (settings.filter[toolKey]) {
              settings.filter[toolKey][blockId] = true;
            }
          });
        });
      }
    } catch (e) {
      settings = JSON.parse(JSON.stringify(TC_DEFAULT_SETTINGS));
      settings.maxBlocks = TC_CONFIG.MAX_VEIN_SIZE;
    }

    // Tự động nhận diện ngôn ngữ
    if (!settings.isManualLanguage) {
      settings.language =
        typeof player.getLanguageCode === "function"
          ? player.getLanguageCode()
          : TC_DEFAULT_SETTINGS.language;
    }
    TC_PlayerSettings.set(player.id, settings);
  }
  const currentSettings = TC_PlayerSettings.get(player.id);
  currentSettings.maxBlocks = TC_CONFIG.MAX_VEIN_SIZE;
  return TC_PlayerSettings.get(player.id);
}

export function TC_ResetPlayerData(player) {
  if (!player.isValid) {
    return;
  }

  // 1. Tạo bản sao SẠCH từ mặc định (không dùng chung tham chiếu)
  const newStats = JSON.parse(JSON.stringify(TC_DEFAULT_SETTINGS));

  // 2. Giữ lại số lượng đã đào nếu bạn muốn (tùy chọn)
  const currentSettings = TC_PlayerSettings.get(player.id);
  if (currentSettings) {
    newStats.totalMined = currentSettings.totalMined;
  }
  newStats.maxBlocks = TC_CONFIG.MAX_VEIN_SIZE;
  // 3. Cập nhật lại ngôn ngữ tự động (để tránh bị reset về English mặc định)
  if (typeof player.getLanguageCode === "function") {
    newStats.language = player.getLanguageCode();
  }

  // 4. Ghi đè trực tiếp vào Map và lưu xuống Dynamic Property
  TC_PlayerSettings.set(player.id, newStats);
  TC_SaveSettings(player, newStats); // Hàm này sẽ ghi đè lên tc_vein_data

  return newStats;
}

export function giveVeinGlowItems(player, type = "both") {
  const settings = TC_GetPlayerSettings(player);
  const lang = TC_GetLang(settings.language);
  const container = player.getComponent("minecraft:inventory").container;

  if (!container) return;

  if (type === "book" || type === "both") {
    const book = new ItemStack("minecraft:book", 1);
    book.nameTag = lang.ui.book_name;
    book.setLore([
      lang.ui.book_lore_line1,
      lang.ui.book_lore_line2,
      "§8[TC-User]",
    ]);
    container.addItem(book);
  }

  if (type === "quick" || type === "both") {
    const quickItem = new ItemStack("minecraft:book", 1);
    quickItem.nameTag = "quick"; // Hoặc tên theo settings.quickMenuNames[0]
    container.addItem(quickItem);
  }
}
