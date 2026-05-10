import {
  TC_CONFIG,
  TC_InitializeConfig,
  TC_SaveSettings,
} from "./tc_config.js";
import { GameMode, EquipmentSlot } from "@minecraft/server";
import { BLOCK_REQUIREMENTS, foodsHunger, TC_UNLOCK_REQUIREMENTS } from "./tc_registry.js";
import { TC_HasItem } from "./tc_utils.js";


// --- HỆ THỐNG MỞ KHÓA (LEVEL UP) ---
export function TC_CheckAndUnlockModes(player, settings, lang) {
  // Chỉ chạy nếu Server đang bật tính năng Mở khóa dần
  if (TC_CONFIG.UNLOCK_MODE !== true) return;

  // Đảm bảo mảng unlockMode tồn tại
  if (!settings.unlockMode) settings.unlockMode = ["standard"];

  let hasNewUnlock = false;
  const total = settings.totalMined || 0;

  // Duyệt qua danh sách yêu cầu từ tc_registry.js
  for (const [mode, reqBlocks] of Object.entries(TC_UNLOCK_REQUIREMENTS)) {
    if (total >= reqBlocks && !settings.unlockMode.includes(mode)) {
      settings.unlockMode.push(mode);
      hasNewUnlock = true;

      // Hiệu ứng Level Up
      player.playSound("random.levelup", { pitch: 1.2, volume: 1.0 });

      // Thông báo cho người chơi 
      const modeName = lang.modes?.[mode] || mode;
      const msgTemplate = lang.msg?.unlock_new || "§l§6[VEINGLOW] §r§aYou mined §e{blocks}§a blocks! Unlocked: §d{mode}§a!";
      const finalMsg = msgTemplate.replace("{blocks}", reqBlocks).replace("{mode}", modeName);

      player.sendMessage(finalMsg);
    }
  }

  // Nếu có mở khóa mới thì lưu setting lại
  if (hasNewUnlock) {
    TC_SaveSettings(player, settings);
  }
}
function TC_ReduceFoodDirectly(player, amount) {
  const hunger = player.getComponent("minecraft:player.hunger");
  const saturation = player.getComponent("minecraft:player.saturation");

  if (!hunger || !saturation) return;

  // 1. Trừ Saturation trước
  if (saturation.currentValue >= amount) {
    saturation.setCurrentValue(Math.max(0, saturation.currentValue - amount));
  } else {
    // 2. Nếu Saturation không đủ, trừ phần dư vào Hunger
    const remaining = amount - saturation.currentValue;
    saturation.setCurrentValue(0);
    const newHunger = Math.max(0, hunger.currentValue - remaining);
    hunger.setCurrentValue(newHunger);
  }
}

export function TC_GetBlockCategory(blockTypeId) {
  if (
    blockTypeId.includes("_ore") ||
    blockTypeId.includes("ancient_debris") ||
    blockTypeId.includes("raw_")
  )
    return "ores";
  if (
    blockTypeId.includes("_log") ||
    blockTypeId.includes("wood") ||
    blockTypeId.includes("stem")
  )
    return "logs";
  if (
    blockTypeId.includes("stone") ||
    blockTypeId.includes("deepslate") ||
    blockTypeId.includes("tuff") ||
    blockTypeId.includes("granite")
  )
    return "stones";
  if (
    blockTypeId.includes("dirt") ||
    blockTypeId.includes("sand") ||
    blockTypeId.includes("gravel") ||
    blockTypeId.includes("clay")
  )
    return "shovel";
  if (blockTypeId.includes("leaves")) return "leaves";
  return "misc";
}

export function TC_CheckCanHarvest(blockTypeId, itemStack) {
  let req = BLOCK_REQUIREMENTS[blockTypeId];
  if (!req) {
    if (
      blockTypeId.includes("concrete") ||
      blockTypeId.includes("terracotta") ||
      blockTypeId.includes("shulker")
    ) {
      req = { type: "pickaxe", tier: 0 };
    } else {
      return { allowed: true };
    }
  }
  const toolInfo = getToolInfo(itemStack);
  if (!toolInfo || toolInfo.type !== req.type || toolInfo.tier < req.tier) {
    return { allowed: false, requiredTier: req.tier };
  }
  return { allowed: true };
}

export function TC_CheckHunger(player) {
  if (player.getGameMode() === GameMode.creative) return true;
  if (TC_CONFIG.EXHAUSTION_PER_BLOCK <= 0) return true;

  const hunger = player.getComponent("minecraft:player.hunger");

  return hunger ? hunger.currentValue > TC_CONFIG.MIN_HUNGER_VALUE : true;
}

export function TC_ApplyExhaustion(player, x = 1) {
  if (!player?.isValid || player.getGameMode() === GameMode.creative) return;

  const threshold = 10;
  if (TC_CONFIG.BREAK_DELAY >= threshold) return;

  // Tính toán lượng đói cần trừ dựa trên config
  const amount = TC_CONFIG.EXHAUSTION_PER_BLOCK * x;

  TC_ReduceFoodDirectly(player, amount);
}

function getToolInfo(itemStack) {
  if (!itemStack) return null;
  const id = itemStack.typeId;
  let type = id.includes("_pickaxe")
    ? "pickaxe"
    : id.includes("_axe")
      ? "axe"
      : id.includes("_shovel")
        ? "shovel"
        : id.includes("_hoe")
          ? "hoe"
          : null;
  if (!type) return null;
  let tier = id.includes("stone_")
    ? 1
    : id.includes("iron_")
      ? 2
      : id.includes("diamond_")
        ? 3
        : id.includes("netherite_")
          ? 4
          : 0;
  return { type, tier };
}

export function TC_IsActivated(player, settings) {
  if (!settings.enabled) return false;

  // --- KIỂM TRA ĐỘ BỀN (MỚI) ---
  const equipment = player.getComponent("minecraft:equippable");
  const heldItem = equipment?.getEquipment(EquipmentSlot.Mainhand);

  if (!TC_CheckDurability(heldItem)) {
    // Có thể gửi tin nhắn cảnh báo ở đây nếu cần
    return false;
  }

  // --- KIỂM TRA TAY TRÁI (Giữ nguyên cũ) ---
  if (settings.requireOffhandActivator) {
    const offhandItem = equipment?.getEquipment(EquipmentSlot.Offhand);
    if (!offhandItem) return false;
    if (
      (offhandItem.nameTag || "Khong co ten") !== settings.offhandActivatorName
    )
      return false;
  }

  // --- KIỂM TRA CHẾ ĐỘ KÍCH HOẠT (Giữ nguyên cũ) ---
  switch (settings.activationMode) {
    case "act_always":
      return true;
    case "act_sneak":
      return player.isSneaking;
    case "act_tool_only":
      return !!heldItem;
    case "act_tool_sneak":
      return player.isSneaking && !!heldItem;
    case "act_disabled":
      return false;
    default:
      return player.isSneaking;
  }
}
function TC_CheckHasTool(player) {
  const equipment = player.getComponent("minecraft:equippable");
  return !!equipment?.getEquipment(EquipmentSlot.Mainhand);
}

export function TC_IsBlockAllowed(player, blockTypeId, settings) {
  if (!settings.enabled) return false;

  const equipment = player.getComponent("minecraft:equippable");
  const heldItem = equipment?.getEquipment(EquipmentSlot.Mainhand);
  const toolInfo = getToolInfo(heldItem);
  const filters = settings.filter || {};
  const toolEnabled = settings.toolEnabled || {};

  // 1. Nếu dùng đúng Tool chuyên dụng và Tool đó được bật: Tách khỏi 'all'
  if (toolInfo && toolEnabled[toolInfo.type]) {
    const toolFilter = filters[toolInfo.type];
    return toolFilter?.__allBlock || toolFilter?.[blockTypeId] === true;
  }

  // 2. Nếu không cầm tool hoặc tool đó không bật: Dùng bộ lọc 'all'
  if (toolEnabled.all) {
    const allFilter = filters.all;

    // Phải đập được block bằng tay/item hiện tại mới cho phép
    if (!TC_CheckCanHarvest(blockTypeId, heldItem).allowed) return false;

    return allFilter?.__allBlock || allFilter?.[blockTypeId] === true;
  }

  return false;
}

export function TC_ApplyMassExhaustion(player, blockCount, weight = 0.5) {
  if (!player?.isValid || player.getGameMode() === GameMode.creative) return;

  const exhaustionPerBlock = TC_CONFIG.EXHAUSTION_PER_BLOCK || 0.01;

  // Tổng lượng thức ăn sẽ mất
  const totalCost = blockCount * weight * exhaustionPerBlock;

  if (totalCost > 0) {
    TC_ReduceFoodDirectly(player, totalCost);
  }
}

export function TC_CheckDurability(itemStack) {
  if (!itemStack) return true;

  // 2. Lấy component độ bền của vật phẩm
  const durability = itemStack.getComponent("minecraft:durability");
  if (!durability) return true; // Vật phẩm không có độ bền (ví dụ: tay không)

  // 3. So sánh độ bền còn lại với ngưỡng Admin thiết lập
  const remaining = durability.maxDurability - durability.damage;
  return remaining > (TC_CONFIG.MIN_DURABILITY || 5);
}

export function TC_HandleAutoFeedAction(player) {
  if (!player?.isValid || player.getGameMode() === "creative") return;

  const hungerComp = player.getComponent("minecraft:player.hunger");
  const saturationComp = player.getComponent("minecraft:player.saturation");
  if (!hungerComp) return;

  const currentHunger = hungerComp.currentValue;
  if (currentHunger >= 20) return;

  const inventory = player.getComponent("minecraft:inventory").container;

  for (let i = 0; i < 9; i++) {
    const item = inventory.getItem(i);
    if (!item) continue;

    const foodData = foodsHunger[item.typeId];
    if (!foodData) continue;

    const hungerNeeded = 20 - currentHunger;

    if (currentHunger <= 16 || foodData.hunger <= hungerNeeded) {
      // 1. Cập nhật chỉ số cơ bản
      hungerComp.setCurrentValue(Math.min(20, currentHunger + foodData.hunger));
      if (saturationComp) {
        // Lấy giá trị Hunger mới sau khi đã được cập nhật ở dòng trên
        const updatedHunger = hungerComp.currentValue;
        saturationComp.setCurrentValue(
          Math.min(updatedHunger, saturationComp.currentValue + foodData.sat),
        );
      }

      // 2. XỬ LÝ HIỆU ỨNG THỰC PHẨM
      if (foodData.effects && Array.isArray(foodData.effects)) {
        foodData.effects.forEach((eff) => {
          // Kiểm tra tỷ lệ xuất hiện của hiệu ứng (chance)
          if (Math.random() <= eff.chance) {
            // Xử lý đặc biệt: Mật ong giải độc tố
            if (eff.removes && eff.effect === "poison") {
              player.removeEffect("poison");
            }
            // Các hiệu ứng trạng thái bình thường
            else if (eff.effect !== "teleport") {
              // Thời gian trong Minecraft tính bằng tick (1s = 20 ticks)
              player.addEffect(eff.effect, eff.duration * 20, {
                amplifier: eff.amplifier,
                showParticles: true,
              });
            }
          }
        });
      }

      // 3. Khấu trừ vật phẩm
      if (item.amount > 1) {
        item.amount -= 1;
        inventory.setItem(i, item);
      } else {
        inventory.setItem(i, undefined);
      }

      // 4. Phản hồi hình ảnh/âm thanh
      player.playSound("random.eat");
      player.onScreenDisplay.setActionBar(
        `§aEAT: ${item.typeId.replace("minecraft:", "")}`,
      );

      break;
    }
  }
}
