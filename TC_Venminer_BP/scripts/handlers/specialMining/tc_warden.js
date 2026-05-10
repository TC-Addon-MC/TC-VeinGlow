import { system, EquipmentSlot } from "@minecraft/server";
import { highlightManager } from "../../tc_highlight.js";
import { TC_IdToPos, TC_DisplayActionBar } from "../../tc_utils.js";
import { TC_CheckCanHarvest } from "../../tc_requirements.js";
import { TC_CONFIG } from "../../tc_config.js";
import {
  TC_ExecuteSingleBreak,
  TC_StopMining,
  TC_FinishMining,
  TC_RunChainBreak2,
} from "../tc_core_handler.js";

/**
 * Hiệu ứng hình ảnh Sonic Boom (Chỉ visual, không can thiệp logic block)
 */
export function TC_SpawnWardenVisual(player, targetPos) {
  if (!player || !player.isValid) return;

  const dim = player.dimension;
  const head = player.getHeadLocation();
  const dir = player.getViewDirection();

  // Tính toán vị trí bắt đầu (tay phải/trước mặt)
  const right = { x: -dir.z, y: 0, z: dir.x };
  const startPos = {
    x: head.x + right.x * 0.35,
    y: head.y - 0.25,
    z: head.z + right.z * 0.35,
  };

  const endPos = {
    x: targetPos.x + 0.5,
    y: targetPos.y + 0.5,
    z: targetPos.z + 0.5,
  };
  const dx = endPos.x - startPos.x;
  const dy = endPos.y - startPos.y;
  const dz = endPos.z - startPos.z;

  const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const steps = Math.min(30, Math.floor(distance * 2));

  // Vẽ tia sóng âm
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    dim.spawnParticle("minecraft:sonic_explosion", {
      x: startPos.x + dx * t,
      y: startPos.y + dy * t,
      z: startPos.z + dz * t,
    });
  }
}

/**
 * Logic xử lý đào Warden: Tìm block cao nhất và phá cụm xung quanh
 */
export function TC_ProcessMiningStepWarden(
  player,
  blockList,
  targetTypeId,
  magnetPos,
  initialCount,
  settings,
) {
  const WARDEN_PAUSE = TC_CONFIG.BREAK_DELAY;
  const RADIUS = 3.5; // Bán kính phá của sóng âm

  const session = highlightManager.sessions.get(player.id);
  if (!session || session.isStopped) return;

  system.run(() => {
    if (!player.isValid) return;

    // Kiểm tra nếu người chơi đổi slot
    if (player.selectedSlotIndex !== session.startSlot) {
      return TC_StopMining(player, session);
    }

    if (session.currentIndex === undefined) session.currentIndex = 0;

    // Kết thúc nếu hết block
    if (session.currentIndex >= blockList.length) {
      TC_FinishMining(player, session, initialCount);
      return;
    }

    const startIndex = session.currentIndex;

    // --- 1. TÌM BLOCK CAO NHẤT LÀM TÂM ---
    let highestIndex = startIndex;
    let highestY = -Infinity;

    for (let i = startIndex; i < blockList.length; i++) {
      const pos = TC_IdToPos(blockList[i]);
      if (pos.y > highestY) {
        highestY = pos.y;
        highestIndex = i;
      }
    }

    // Đưa block cao nhất lên đầu vị trí hiện tại
    const tempCenter = blockList[startIndex];
    blockList[startIndex] = blockList[highestIndex];
    blockList[highestIndex] = tempCenter;

    const centerPos = TC_IdToPos(blockList[startIndex]);

    // --- 2. GOM CỤM BLOCK XUNG QUANH (PARTITIONING) ---
    let partitionIndex = startIndex + 1;
    for (let i = partitionIndex; i < blockList.length; i++) {
      const p = TC_IdToPos(blockList[i]);
      const dx = p.x - centerPos.x;
      const dy = p.y - centerPos.y;
      const dz = p.z - centerPos.z;

      if (dx * dx + dy * dy + dz * dz <= RADIUS * RADIUS) {
        const temp = blockList[partitionIndex];
        blockList[partitionIndex] = blockList[i];
        blockList[i] = temp;
        partitionIndex++;
      }
    }

    const clusterSize = partitionIndex - startIndex;

    // --- 3. HIỆU ỨNG ---
    TC_SpawnWardenVisual(player, centerPos);
    player.dimension.runCommand(
      `playsound mob.warden.sonic_boom @a ${centerPos.x} ${centerPos.y} ${centerPos.z} 0.5 1.2`,
    );

    // --- 4. PHÁ BLOCK QUA CORE HANDLER ---
    const tool = player
      .getComponent("minecraft:equippable")
      ?.getEquipment(EquipmentSlot.Mainhand);

    for (let i = 0; i < clusterSize; i++) {
      // Kiểm tra độ bền/yêu cầu trước khi phá
      if (session.isStandard !== true) {
        const req = TC_CheckCanHarvest(targetTypeId, tool);
        if (
          req.requiredTier > 0 &&
          (!tool || !tool.hasComponent("minecraft:durability"))
        ) {
          return TC_StopMining(player, session);
        }
      }

      TC_ExecuteSingleBreak(
        player,
        blockList,
        targetTypeId,
        magnetPos,
        settings,
      );
    }

    // Cập nhật thanh ActionBar
    TC_DisplayActionBar(player, {
      type: "mining",
      current: session.currentIndex,
      max: initialCount,
    });

    // --- 5. ĐỆ QUY BƯỚC TIẾP THEO ---
    if (session.currentIndex < blockList.length) {
      system.runTimeout(() => {
        const newSession = highlightManager.sessions.get(player.id);
        if (!newSession || newSession.isStopped || !player.isValid) return;

        if (player.selectedSlotIndex !== newSession.startSlot) {
          return TC_StopMining(player, newSession);
        }

        TC_RunChainBreak2(
          player,
          blockList,
          targetTypeId,
          magnetPos,
          initialCount,
        );
      }, WARDEN_PAUSE);
    } else {
      TC_FinishMining(player, session, initialCount);
    }
  });
}
