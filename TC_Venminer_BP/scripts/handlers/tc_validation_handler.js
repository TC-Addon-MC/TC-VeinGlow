import { system, EquipmentSlot, GameMode, ItemStack } from "@minecraft/server";
import { TC_GetLang } from "./../tc_lang.js";
import {
  TC_CheckCanHarvest,
  TC_CheckHunger,
  TC_IsBlockAllowed,
  TC_GetBlockCategory,
  TC_HandleAutoFeedAction,
} from "./../tc_requirements.js";
import { handleAutoSwap } from "./tc_tool_handler.js";

export function TC_CheckModeActive(player, settings, targetTypeId) {
  const mode = settings.activationMode || "act_sneak";
  const tool = player
    .getComponent("minecraft:equippable")
    ?.getEquipment(EquipmentSlot.Mainhand);

  switch (mode) {
    case "act_always":
      return true;
    case "act_sneak":
      return player.isSneaking;
    case "act_tool_only":
      return TC_CheckCanHarvest(targetTypeId, tool).allowed;
    case "act_no_tool":
      return true;
    case "act_tool_sneak":
      return (
        player.isSneaking && TC_CheckCanHarvest(targetTypeId, tool).allowed
      );
    default:
      return mode === "sneak_on" ? player.isSneaking : false;
  }
}

export function TC_ValidateMining(player, targetTypeId, settings) {
  const TC_TEXT = TC_GetLang(settings.language);
  if (
    settings.passiveVeinFlow &&
    settings.passiveVeinFlow.includes("auto_feed")
  ) {
    TC_HandleAutoFeedAction(player);
  }
  if (!TC_CheckHunger(player)) {
    player.onScreenDisplay.setActionBar({ translate: TC_TEXT.msg.err_hunger });
    return false;
  }

  if (!TC_IsBlockAllowed(player, targetTypeId, settings)) return false;

  if (
    player.getGameMode() !== GameMode.creative &&
    settings.activationMode !== "act_no_tool"
  ) {
    const equipment = player.getComponent("minecraft:equippable");
    let tool = equipment?.getEquipment(EquipmentSlot.Mainhand);

    // CHECK BẢO VỆ VÀ ĐỔI ĐỒ NGAY TẠI ĐÂY
    if (
      tool &&
      tool.hasComponent("minecraft:durability") &&
      settings.passiveVeinFlow?.includes("tool_protection")
    ) {
      const dur = tool.getComponent("minecraft:durability");
      const remaining = dur.maxDurability - dur.damage;
      const hasAutoSwap = settings.passiveVeinFlow?.includes("auto_swap");

      if (remaining <= 5) {
        if (hasAutoSwap) {
          const isSwapped = handleAutoSwap(player);
          if (!isSwapped) return false;

          // Cập nhật lại tool để check tier bên dưới
          tool = equipment.getEquipment(EquipmentSlot.Mainhand);
        } else {
          return false;
        }
      }
    }
    const check = TC_CheckCanHarvest(targetTypeId, tool);

    if (
      tool &&
      tool.hasComponent("minecraft:durability") &&
      settings.passiveVeinFlow?.includes("tool_protection")
    ) {
      const dur = tool.getComponent("minecraft:durability");
      const remaining = dur.maxDurability - dur.damage;
      const hasProtection =
        settings.passiveVeinFlow?.includes("tool_protection");

      if (hasProtection && remaining <= 5) {
        return false;
      }
    }

    if (!check.allowed) {
      player.onScreenDisplay.setActionBar({
        rawtext: [
          { translate: TC_TEXT.msg.err_wrong_tool },
          { translate: `tc.vm.tier.${check.requiredTier}` },
        ],
      });
      return false;
    }
  }
  return true;
}
