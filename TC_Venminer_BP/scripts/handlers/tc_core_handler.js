import { system, EquipmentSlot, GameMode, ItemStack } from "@minecraft/server";
import { TC_CONFIG } from "./../tc_config.js";
import { TC_GetLang } from "./../tc_lang.js";
import {
  TC_BreakBlockLogic,
  TC_TryPlaceTorch,
  TC_HandleSafeTunnel,
} from "./../tc_mining_logic.js";
import {
  TC_CheckCanHarvest,
  TC_ApplyExhaustion,
  TC_CheckHunger,
  TC_IsBlockAllowed,
  TC_GetBlockCategory,
} from "./../tc_requirements.js";
import { TC_IdToPos, TC_DisplayActionBar } from "./../tc_utils.js";
import { TC_GetPlayerSettings } from "./../tc_player_manager.js";
import { highlightManager } from "./../tc_highlight.js";
import { TC_LOG_SAPLING_MAP, TC_HOEBLOCK } from "./../tc_registry.js";
import {
  TC_CheckModeActive,
  TC_ValidateMining,
} from "./tc_validation_handler.js";
import {
  TC_HandleDurability,
  handleAutoSwap,
  TC_SwapReplacementTool,
} from "./tc_tool_handler.js";
import { TC_PlantSaplingSmart_v2 } from "./tc_special_handler.js";
import { TC_ProcessMiningStepCluster } from "./specialMining/tc_explosion.js";
import { TC_ProcessMiningStepLazer } from "./specialMining/tc_laze.js";
import { TC_ProcessMiningStepWarden } from "./specialMining/tc_warden.js";
import { TC_ProcessMiningStepSphereBurst } from "./specialMining/tc_sphere.js";

/**
 * 1. [Entry Point]
 */
export function TC_RunChainBreak2(
  player,
  blockList,
  targetTypeId,
  magnetPos,
  initialCount = null,
) {
  let session = highlightManager.sessions.get(player.id);
  const settings = TC_GetPlayerSettings(player);
  if (!session || session.isStopped) return;

  if (!session) {
    highlightManager.sessions.set(player.id, {
      isMining: true,
      startSlot: player.selectedSlotIndex,
      isStandard: true,
    });
    session = highlightManager.sessions.get(player.id);
  }
  if (
    !session.treeOrigin &&
    blockList.length > 0 &&
    settings.passiveVeinFlow.includes("tree")
  ) {
    const positions = blockList.map((id) => TC_IdToPos(id));
    const minY = Math.min(...positions.map((p) => p.y));
    const baseLogs = positions.filter((p) => p.y === minY);

    session.treeOrigin = baseLogs[0];
    session.treeLogId = targetTypeId;
    session.isBigTree = baseLogs.length >= 4;
    session.leavesBroken = 0;
    session.saplingPlanted = false;
  }

  if (initialCount === null) initialCount = blockList.length;
  session.isMining = true;

  if (!TC_CheckModeActive(player, settings, targetTypeId)) {
    return TC_StopMining(player, session);
  }

  if (!TC_ValidateMining(player, targetTypeId, settings)) {
    return TC_StopMining(player, session);
  }
  if (blockList.length === 0) {
    return TC_FinishMining(player, session, initialCount);
  }

  if (settings?.particleEffect === "sphere_burst") {
    TC_ProcessMiningStepSphereBurst(
      player,
      blockList,
      targetTypeId,
      magnetPos,
      initialCount,
      settings,
    );
  } else if (settings?.particleEffect === "warden") {
    TC_ProcessMiningStepWarden(
      player,
      blockList,
      targetTypeId,
      magnetPos,
      initialCount,
      settings,
    );
  } else if (settings?.particleEffect === "laser") {
    TC_ProcessMiningStepLazer(
      player,
      blockList,
      targetTypeId,
      magnetPos,
      initialCount,
      settings,
    );
  } else if (
    settings?.particleEffect === "minecraft:basic_explosion_particle"
  ) {
    TC_ProcessMiningStepCluster(
      player,
      blockList,
      targetTypeId,
      magnetPos,
      initialCount,
      settings,
    );
  } else {
    TC_ProcessMiningStep(
      player,
      blockList,
      targetTypeId,
      magnetPos,
      initialCount,
      settings,
    );
  }
}

export function TC_ProcessMiningStep(
  player,
  blockList,
  targetTypeId,
  magnetPos,
  initialCount,
  settings,
) {
  const session = highlightManager.sessions.get(player.id);
  if (!session || session.isStopped) return;

  // 1. Tính toán số lượng block còn lại trong danh sách
  const remainingInList = blockList.length - session.currentIndex;

  // 2. Xác định số block cần phá trong Tick này
  // Nếu delay = 0, phá toàn bộ số còn lại. Nếu có delay, phá theo giới hạn cấu hình.
  const blocksToBreak =
    TC_CONFIG.BREAK_DELAY === 0
      ? remainingInList
      : Math.min(remainingInList, Math.max(1, 12 - TC_CONFIG.BREAK_DELAY));

  system.run(() => {
    if (!player.isValid) return;

    // Kiểm tra nếu người chơi chuyển slot tay thì dừng đào
    if (player.selectedSlotIndex !== session.startSlot) {
      return TC_StopMining(player, session);
    }

    // 3. Cập nhật ActionBar: Dùng currentIndex để hiển thị tiến độ chính xác
    TC_DisplayActionBar(player, {
      type: "mining",
      current: session.currentIndex,
      max: initialCount,
    });

    // 4. Vòng lặp phá khối
    for (let i = 0; i < blocksToBreak; i++) {
      // Thêm kiểm tra an toàn session ở đầu mỗi lần lặp
      if (!session || session.isStopped) break;

      if (session.currentIndex >= blockList.length) break;

      const equipment = player.getComponent("minecraft:equippable");
      const tool = equipment?.getEquipment(EquipmentSlot.Mainhand);

      if (session.isStandard !== true) {
        const req = TC_CheckCanHarvest(targetTypeId, tool);
        if (
          req.requiredTier > 0 &&
          (!tool || !tool.hasComponent("minecraft:durability"))
        ) {
          return TC_StopMining(player, session);
        }
      }

      // Thực thi phá khối
      TC_ExecuteSingleBreak(
        player,
        blockList,
        targetTypeId,
        magnetPos,
        settings,
      );

      // QUAN TRỌNG: Kiểm tra lại nếu sau khi phá khối này, session bị Stop (do hỏng tool, hết máu...)
      if (session.isStopped) break;
    }
    // 5. Kiểm tra kết thúc hoặc tiếp tục đệ quy
    if (session.currentIndex < blockList.length) {
      system.runTimeout(
        () => {
          TC_RunChainBreak2(
            player,
            blockList,
            targetTypeId,
            magnetPos,
            initialCount,
          );
        },
        TC_CONFIG.BREAK_DELAY === 0 ? 0 : 1,
      );
    } else {
      // Hoàn thành đào mạch
      TC_FinishMining(player, session, initialCount);
    }
  });
}
/**
 * 3. [Single Logic]
 */
export function TC_ExecuteSingleBreak(
  player,
  blockList,
  targetTypeId,
  magnetPos,
  settings,
) {
  const session = highlightManager.sessions.get(player.id);
  const locId = blockList[session.currentIndex++];
  if (!locId) return;
  // --- THÊM VÀO ĐÂY ---
  highlightManager.removeBlockHighlight(player.id, locId);
  // --------------------
  const currentBlockPos = TC_IdToPos(locId);
  const block = player.dimension.getBlock(currentBlockPos);
  if (!block) return;

  const isLeaf = TC_GetBlockCategory(block.typeId) === "leaves";
  if (isLeaf && session.treeOrigin && !session.saplingPlanted) {
    session.leavesBroken = (session.leavesBroken || 0) + 1;
    if (session.leavesBroken >= 7) {
      const saplingId = TC_LOG_SAPLING_MAP[session.treeLogId];
      if (saplingId) {
        session.saplingPlanted = true;
        system.run(() =>
          TC_PlantSaplingSmart_v2(
            player,
            session.treeOrigin,
            saplingId,
            session.treeLogId,
          ),
        );
      }
    }
  }

  if (block.typeId !== targetTypeId && !isLeaf) return;

  const lightEnt = session.lightsMap?.get(locId);
  if (lightEnt?.isValid)
    try {
      lightEnt.remove();
    } catch (e) {}

  if (player.getGameMode() === GameMode.creative) {
    player.dimension.setBlockType(currentBlockPos, "minecraft:air");
  } else {
    const equipment = player.getComponent("minecraft:equippable");
    let currentTool = equipment?.getEquipment(EquipmentSlot.Mainhand);

    const check = TC_CheckCanHarvest(block.typeId, currentTool);

    if (!check.allowed) {
      return TC_StopMining(player, session);
    }
    if (currentTool && currentTool.hasComponent("minecraft:durability")) {
      const dur = currentTool.getComponent("minecraft:durability");
      const remainingDur = dur.maxDurability - dur.damage;
      const hasAutoSwap = settings.passiveVeinFlow?.includes("auto_swap");
      const hasProtection =
        settings.passiveVeinFlow?.includes("tool_protection");

      if (hasProtection && remainingDur <= 5) {
        if (hasAutoSwap) {
          const isSwapped = handleAutoSwap(player);
          if (isSwapped) {
            session.startSlot = player.selectedSlotIndex;

            // CẬP NHẬT LẠI TOOL MỚI VÀO BIẾN HIỆN TẠI
            currentTool = equipment.getEquipment(EquipmentSlot.Mainhand);

            // RE-CHECK: Nếu tool mới không đủ trình đào block này thì dừng
            const reCheck = TC_CheckCanHarvest(block.typeId, currentTool);
            if (!reCheck.allowed) {
              return TC_StopMining(player, session);
            }
            // KHÔNG return ở đây để chạy tiếp xuống TC_BreakBlockLogic
          } else {
            return TC_StopMining(player, session);
          }
        } else {
          return TC_StopMining(player, session);
        }
      }

      TC_BreakBlockLogic(
        player.dimension,
        currentBlockPos,
        block.typeId,
        currentTool,
        magnetPos,
        settings,
      );

      if (settings.passiveVeinFlow.includes("safe_tunnel")) {
        TC_HandleSafeTunnel(player, currentBlockPos, settings);
      }
      if (settings.passiveVeinFlow.includes("torch")) {
        TC_TryPlaceTorch(player, currentBlockPos, settings);
      }

      if (hasAutoSwap) {
        session.lastToolTypeId = currentTool.typeId;
      }

      // Trừ độ bền cuối cùng
      TC_HandleDurability(player, currentTool, equipment);

      // Kiểm tra nếu sau khi trừ mà tool vỡ (dành cho trường hợp không bật Protection)
      const toolAfterBreak = equipment.getEquipment(EquipmentSlot.Mainhand);
      if (!toolAfterBreak) {
        if (hasAutoSwap) {
          const isSwapped = TC_SwapReplacementTool(
            player,
            session.lastToolTypeId,
          );
          if (isSwapped) {
            session.startSlot = player.selectedSlotIndex;
            return;
          }
        }
        return TC_StopMining(player, session);
      }

      TC_ApplyExhaustion(player);
    } else {
      TC_BreakBlockLogic(
        player.dimension,
        currentBlockPos,
        block.typeId,
        currentTool,
        magnetPos,
        settings,
      );
    }
  }
  settings.totalMined = (settings.totalMined || 0) + 1;
}

export function TC_FinishMining(player, session, initialCount) {
  TC_DisplayActionBar(player, { type: "finish", max: initialCount });
  if (session) {
    session.isMining = false;
    session.treeOrigin = undefined;
    session.saplingPlanted = false;
  }
  highlightManager.clearHighlights(player);
  highlightManager.sessions.delete(player.id);
}

export function TC_StopMining(player, session) {
  if (!session || session.isStopped) return;

  session.isStopped = true;
  session.isMining = false;

  // Giải phóng các mảng/set lớn ngay lập tức
  if (session.queue) session.queue.length = 0;
  if (session.blockSet) session.blockSet.clear();

  highlightManager.clearHighlights(player);

  // Xóa session khỏi Map để GC (Garbage Collection) thu hồi bộ nhớ
  highlightManager.sessions.delete(player.id);

  TC_DisplayActionBar(player, { type: "stop" });
}
