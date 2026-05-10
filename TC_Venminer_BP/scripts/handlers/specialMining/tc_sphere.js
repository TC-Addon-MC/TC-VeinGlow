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

export function TC_ProcessMiningStepSphereBurst(
  player,
  blockList,
  targetTypeId,
  magnetPos,
  initialCount,
  settings,
) {
  const CLUSTER_PAUSE = TC_CONFIG.BREAK_DELAY;
  const RADIUS = 5;

  const session = highlightManager.sessions.get(player.id);
  if (!session || session.isStopped) return;

  system.run(() => {
    if (!player.isValid) return;

    if (player.selectedSlotIndex !== session.startSlot) {
      return TC_StopMining(player, session);
    }

    if (session.currentIndex === undefined) session.currentIndex = 0;
    const startIndex = session.currentIndex;

    if (startIndex >= blockList.length) {
      TC_FinishMining(player, session, initialCount);
      return;
    }

    // --- BƯỚC 1: GOM CỤM (Dùng Partition để mảng ổn định, không dùng Splice) ---
    const firstBlockId = blockList[startIndex];
    const centerPos = TC_IdToPos(firstBlockId);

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
    const visualCenter = {
      x: centerPos.x + 0.5,
      y: centerPos.y + 0.5,
      z: centerPos.z + 0.5,
    };

    // --- BƯỚC 2: CHẠY HIỆU ỨNG ---
    TC_SpawnSphereBurst(player, visualCenter, () => {
      // KIỂM TRA AN TOÀN SAU KHI DELAY
      if (!player.isValid) return;

      const currentSession = highlightManager.sessions.get(player.id);
      if (!currentSession || currentSession.isStopped) return; // Ngăn lỗi "undefined" ở đây

      if (player.selectedSlotIndex !== currentSession.startSlot) {
        return TC_StopMining(player, currentSession);
      }

      const tool = player
        .getComponent("minecraft:equippable")
        ?.getEquipment(EquipmentSlot.Mainhand);

      // --- BƯỚC 3: PHÁ BLOCK ---
      for (let i = 0; i < clusterSize; i++) {
        if (currentSession.isStandard !== true) {
          const req = TC_CheckCanHarvest(targetTypeId, tool);
          if (
            req.requiredTier > 0 &&
            (!tool || !tool.hasComponent("minecraft:durability"))
          ) {
            return TC_StopMining(player, currentSession);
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

      TC_DisplayActionBar(player, {
        type: "mining",
        current: currentSession.currentIndex,
        max: initialCount,
      });

      // --- BƯỚC 4: TIẾP TỤC ĐỆ QUY ---
      if (currentSession.currentIndex < blockList.length) {
        system.runTimeout(() => {
          TC_RunChainBreak2(
            player,
            blockList,
            targetTypeId,
            magnetPos,
            initialCount,
          );
        }, CLUSTER_PAUSE);
      } else {
        TC_FinishMining(player, currentSession, initialCount);
      }
    });
  });
}

export function TC_SpawnSphereBurst(player, centerPos, onFinish) {
  const dimension = player.dimension;
  const MAX_RADIUS = 5;
  const STEP = 0.5;
  let radius = 0;
  let expanding = true;

  const task = system.runInterval(() => {
    if (!player.isValid) {
      system.clearRun(task);
      return;
    }

    // Hiệu ứng hạt
    const points = 12;
    for (let c = 0; c < 4; c++) {
      const tilt = (Math.PI / 4) * c;
      for (let i = 0; i < points; i++) {
        const angle = Math.PI * 2 * (i / points);
        dimension.spawnParticle("minecraft:blue_flame_particle", {
          x: centerPos.x + Math.cos(angle) * radius,
          y: centerPos.y + Math.sin(angle) * radius * Math.cos(tilt),
          z: centerPos.z + Math.sin(angle) * radius * Math.sin(tilt),
        });
      }
    }

    if (expanding) {
      radius += STEP;
      if (radius >= MAX_RADIUS) expanding = false;
    } else {
      radius -= STEP;
      if (radius <= 0) {
        system.clearRun(task);
        dimension.spawnParticle("minecraft:huge_explosion_emitter", centerPos);
        dimension.runCommand(
          `playsound random.explode @a ${centerPos.x} ${centerPos.y} ${centerPos.z} 1 1`,
        );
        if (onFinish) onFinish();
      }
    }
  }, 1);
}
